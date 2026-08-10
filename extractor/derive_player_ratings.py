#!/usr/bin/env python3
from __future__ import annotations

import argparse
import csv
import json
import math
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Iterable

from ibl_extract.core import normalize_name as source_normalize_name
from ibl_extract.core import select_final_box_scores
from ibl_extract.player_identity import load_player_identity_config
from ibl_extract.ratings import FORMULA_VERSION, calculate_individual_ratings


PLAYER_IDENTITIES = load_player_identity_config()
COUNTING_STATS = (
    "points",
    "fg_made",
    "fg_attempted",
    "three_pt_made",
    "three_pt_attempted",
    "ft_made",
    "ft_attempted",
    "offensive_rebounds",
    "defensive_rebounds",
    "total_rebounds",
    "assists",
    "turnovers",
    "steals",
    "blocks",
    "personal_fouls",
)


def read_jsonl(path: Path) -> list[dict[str, Any]]:
    with path.open(encoding="utf-8") as stream:
        return [json.loads(line) for line in stream if line.strip()]


def write_jsonl(path: Path, records: Iterable[dict[str, Any]]) -> None:
    with path.open("w", encoding="utf-8") as stream:
        for record in records:
            stream.write(json.dumps(record, ensure_ascii=False) + "\n")


def report_priority(report: dict[str, Any]) -> tuple[int, int, str]:
    status_rank = {"parsed": 2, "partial": 1}.get(
        str(report.get("parse_status") or ""), 0
    )
    return (
        status_rank,
        len(report.get("player_stats") or []),
        str(report.get("source_sha256") or report.get("source_path") or ""),
    )


def select_player_evaluations(
    records: Iterable[dict[str, Any]],
) -> dict[str, dict[str, Any]]:
    selected: dict[str, dict[str, Any]] = {}
    for record in records:
        if record.get("report_type") != "player_evaluation":
            continue
        game_key = str((record.get("game") or {}).get("source_game_key") or "")
        if not game_key:
            continue
        current = selected.get(game_key)
        if current is None or report_priority(record) > report_priority(current):
            selected[game_key] = record
    return selected


def player_team_code(
    player: dict[str, Any], game: dict[str, Any]
) -> str | None:
    explicit = str(player.get("team_code") or "").upper()
    home_code = str(game.get("home_team_code") or "").upper()
    away_code = str(game.get("away_team_code") or "").upper()
    if explicit in {home_code, away_code}:
        return explicit

    player_team = source_normalize_name(str(player.get("team_name") or ""))
    home_name = source_normalize_name(str(game.get("home_team_name") or ""))
    away_name = source_normalize_name(str(game.get("away_team_name") or ""))
    if player_team and (
        player_team == home_name
        or player_team in home_name
        or home_name in player_team
    ):
        return home_code or None
    if player_team and (
        player_team == away_name
        or player_team in away_name
        or away_name in player_team
    ):
        return away_code or None
    return None


def empty_stats() -> dict[str, Any]:
    return {
        "games": set(),
        "minutes": 0.0,
        **{stat: 0.0 for stat in COUNTING_STATS},
    }


def add_stats(
    aggregate: dict[str, Any], source: dict[str, Any]
) -> None:
    aggregate["minutes"] += float(source.get("minutes_seconds") or 0) / 60.0
    for stat in COUNTING_STATS:
        aggregate[stat] += float(source.get(stat) or 0)


def aggregate_inputs(
    records: list[dict[str, Any]], season: int | None
) -> tuple[
    dict[tuple[int, str], dict[str, Any]],
    dict[tuple[int, str, str], dict[str, Any]],
    dict[str, int],
]:
    final_boxes = select_final_box_scores(records)
    evaluations = select_player_evaluations(records)
    team_contexts: dict[tuple[int, str], dict[str, Any]] = {}
    players: dict[tuple[int, str, str], dict[str, Any]] = {}
    diagnostics: Counter[str] = Counter()

    for game_key in sorted(set(final_boxes).intersection(evaluations)):
        box = final_boxes[game_key]
        evaluation = evaluations[game_key]
        game = box.get("game") or evaluation.get("game") or {}
        season_year = int(game.get("season_year") or 0)
        if not season_year or (season is not None and season_year != season):
            continue

        team_rows = {
            str(row.get("team_code") or "").upper(): row
            for row in box.get("team_stats") or []
            if row.get("team_code")
        }
        home_code = str(game.get("home_team_code") or "").upper()
        away_code = str(game.get("away_team_code") or "").upper()
        if home_code not in team_rows or away_code not in team_rows:
            diagnostics["invalid_team_rows"] += 1
            continue

        for team_code, opponent_code in (
            (home_code, away_code),
            (away_code, home_code),
        ):
            context_key = (season_year, team_code)
            context = team_contexts.setdefault(
                context_key,
                {"team": empty_stats(), "opponent": empty_stats()},
            )
            add_stats(context["team"], team_rows[team_code])
            add_stats(context["opponent"], team_rows[opponent_code])
            context["team"]["games"].add(game_key)
            context["opponent"]["games"].add(game_key)

        for source in evaluation.get("player_stats") or []:
            minutes = float(source.get("minutes_seconds") or 0) / 60.0
            if minutes <= 0 or not source.get("did_play", True):
                continue
            team_code = player_team_code(source, game)
            if team_code not in team_rows:
                diagnostics["unresolved_player_team"] += 1
                continue
            canonical_name = PLAYER_IDENTITIES.canonical_name(
                str(
                    source.get("normalized_name")
                    or source.get("display_name")
                    or ""
                )
            )
            if not canonical_name:
                diagnostics["unresolved_player_name"] += 1
                continue

            key = (season_year, canonical_name, team_code)
            player = players.setdefault(
                key,
                {
                    **empty_stats(),
                    "normalized_name": canonical_name,
                    "display_name": PLAYER_IDENTITIES.display_name_for(
                        canonical_name,
                        str(source.get("display_name") or canonical_name.title()),
                    ),
                    "team_code": team_code,
                    "latest_game_date": "",
                },
            )
            add_stats(player, source)
            player["games"].add(game_key)
            player["latest_game_date"] = max(
                player["latest_game_date"], str(game.get("game_date") or "")
            )

        diagnostics["games_processed"] += 1

    return team_contexts, players, dict(diagnostics)


def rounded(value: Any, digits: int = 4) -> float | None:
    if value is None:
        return None
    result = float(value)
    return round(result, digits) if math.isfinite(result) else None


def validation_issues(row: dict[str, Any]) -> list[str]:
    issues = []
    if row["offensive_rating"] is None:
        issues.append("individual_possessions_zero")
    elif not 0 <= row["offensive_rating"] <= 250:
        issues.append("offensive_rating_outlier")
    if row["defensive_rating"] is None:
        issues.append("defensive_rating_unavailable")
    elif not 0 <= row["defensive_rating"] <= 250:
        issues.append("defensive_rating_outlier")
    if row["floor_percent"] is not None and not 0 <= row["floor_percent"] <= 100:
        issues.append("floor_percent_out_of_range")
    if row["stop_percent"] is not None and not 0 <= row["stop_percent"] <= 100:
        issues.append("stop_percent_out_of_range")
    if row["qast"] is not None and not -0.25 <= row["qast"] <= 1.5:
        issues.append("qast_outlier")
    return issues


def calculate_splits(
    team_contexts: dict[tuple[int, str], dict[str, Any]],
    players: dict[tuple[int, str, str], dict[str, Any]],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    rows = []
    validations = []
    for (season_year, canonical_name, team_code), player in sorted(
        players.items()
    ):
        context = team_contexts.get((season_year, team_code))
        if context is None:
            validations.append(
                {
                    "season_year": season_year,
                    "normalized_name": canonical_name,
                    "team_code": team_code,
                    "status": "failed",
                    "issues": ["team_context_missing"],
                }
            )
            continue
        try:
            result = calculate_individual_ratings(
                player, context["team"], context["opponent"]
            )
        except (ValueError, ZeroDivisionError) as error:
            validations.append(
                {
                    "season_year": season_year,
                    "normalized_name": canonical_name,
                    "team_code": team_code,
                    "status": "failed",
                    "issues": ["calculation_failed"],
                    "error": str(error),
                }
            )
            continue

        row = {
            "season_year": season_year,
            "normalized_name": canonical_name,
            "display_name": player["display_name"],
            "team_code": team_code,
            "games_played": len(player["games"]),
            "minutes": round(player["minutes"], 2),
            "latest_game_date": player["latest_game_date"],
            "offensive_rating": rounded(result["offensive_rating"]),
            "defensive_rating": rounded(result["defensive_rating"]),
            "floor_percent": rounded(result["floor_percent"]),
            "stop_percent": rounded(result["stop_percent"]),
            "individual_possessions": rounded(result["individual_possessions"]),
            "defensive_possessions": rounded(result["defensive_possessions"]),
            "scoring_possessions": rounded(result["scoring_possessions"]),
            "points_produced": rounded(result["points_produced"]),
            "stops": rounded(result["stops"]),
            "qast": rounded(result["qast"], 6),
            "team_defensive_rating": rounded(
                result["team_defensive_rating"]
            ),
            "formula_version": result["formula_version"],
        }
        issues = validation_issues(row)
        row["status"] = "needs_review" if issues else "passed"
        row["issues"] = issues
        rows.append(row)
        validations.append(
            {
                "season_year": season_year,
                "normalized_name": canonical_name,
                "team_code": team_code,
                "status": row["status"],
                "issues": issues,
            }
        )
    return rows, validations


def combine_player_splits(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    grouped: dict[tuple[int, str], list[dict[str, Any]]] = defaultdict(list)
    for row in rows:
        grouped[(row["season_year"], row["normalized_name"])].append(row)

    combined = []
    for (season_year, normalized_name), splits in sorted(grouped.items()):
        latest = max(splits, key=lambda row: row["latest_game_date"])
        individual_possessions = sum(
            row["individual_possessions"] or 0 for row in splits
        )
        defensive_possessions = sum(
            row["defensive_possessions"] or 0 for row in splits
        )
        points_produced = sum(row["points_produced"] or 0 for row in splits)
        scoring_possessions = sum(
            row["scoring_possessions"] or 0 for row in splits
        )
        estimated_points_allowed = sum(
            (row["defensive_rating"] or 0)
            * (row["defensive_possessions"] or 0)
            / 100.0
            for row in splits
            if row["defensive_rating"] is not None
        )
        stops = sum(row["stops"] or 0 for row in splits)
        issues = sorted(
            {
                issue
                for row in splits
                for issue in validation_issues(row)
            }
        )
        combined.append(
            {
                "season_year": season_year,
                "normalized_name": normalized_name,
                "display_name": latest["display_name"],
                "team_code": latest["team_code"],
                "team_codes": sorted({row["team_code"] for row in splits}),
                "games_played": sum(row["games_played"] for row in splits),
                "minutes": round(sum(row["minutes"] for row in splits), 2),
                "offensive_rating": rounded(
                    100.0 * points_produced / individual_possessions
                    if individual_possessions > 0
                    else None
                ),
                "defensive_rating": rounded(
                    100.0 * estimated_points_allowed / defensive_possessions
                    if defensive_possessions > 0
                    else None
                ),
                "floor_percent": rounded(
                    100.0 * scoring_possessions / individual_possessions
                    if individual_possessions > 0
                    else None
                ),
                "stop_percent": rounded(
                    100.0 * stops / defensive_possessions
                    if defensive_possessions > 0
                    else None
                ),
                "individual_possessions": rounded(individual_possessions),
                "defensive_possessions": rounded(defensive_possessions),
                "points_produced": rounded(points_produced),
                "stops": rounded(stops),
                "split_count": len(splits),
                "combination_method": "possession_weighted_team_splits",
                "formula_version": latest["formula_version"],
                "status": "needs_review" if issues else "passed",
                "issues": issues,
            }
        )
    return combined


def write_csv(path: Path, rows: list[dict[str, Any]]) -> None:
    columns = (
        "season_year",
        "display_name",
        "team_code",
        "games_played",
        "minutes",
        "offensive_rating",
        "defensive_rating",
        "floor_percent",
        "stop_percent",
        "status",
    )
    with path.open("w", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=columns, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)


def main() -> int:
    parser = argparse.ArgumentParser(
        description=(
            "Calculate Dean Oliver individual offensive and defensive ratings "
            "from extracted IBL box scores."
        )
    )
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--season", type=int)
    args = parser.parse_args()

    if not args.manifest.exists():
        parser.error(f"manifest not found: {args.manifest}")
    args.output.mkdir(parents=True, exist_ok=True)

    records = read_jsonl(args.manifest)
    team_contexts, players, diagnostics = aggregate_inputs(
        records, args.season
    )
    splits, validations = calculate_splits(team_contexts, players)
    combined = combine_player_splits(splits)

    split_status_counts = Counter(row["status"] for row in validations)
    player_status_counts = Counter(row["status"] for row in combined)
    summary = {
        "season": args.season,
        "games_processed": diagnostics.get("games_processed", 0),
        "team_contexts": len(team_contexts),
        "player_team_splits": len(splits),
        "players": len(combined),
        "split_validation_statuses": dict(sorted(split_status_counts.items())),
        "player_validation_statuses": dict(sorted(player_status_counts.items())),
        "diagnostics": diagnostics,
        "outputs": {
            "players": "player_ratings.jsonl",
            "snapshot": "player_ratings.json",
            "splits": "player_rating_splits.jsonl",
            "validations": "player_rating_validations.jsonl",
            "csv": "player_ratings.csv",
        },
    }

    write_jsonl(args.output / "player_rating_splits.jsonl", splits)
    write_jsonl(args.output / "player_ratings.jsonl", combined)
    write_jsonl(args.output / "player_rating_validations.jsonl", validations)
    write_csv(args.output / "player_ratings.csv", combined)
    (args.output / "player_ratings.json").write_text(
        json.dumps(
            {
                "season_year": args.season,
                "formula_version": FORMULA_VERSION,
                "summary": summary,
                "players": combined,
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    (args.output / "summary.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
