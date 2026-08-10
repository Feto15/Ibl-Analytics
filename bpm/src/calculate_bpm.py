#!/usr/bin/env python3
"""IBL adaptation of season-level Box Plus/Minus 2.0.

The implementation follows the published BPM 2.0 calculation order while
adapting the schedule and regulation duration to IBL/FIBA. It intentionally
does not claim schedule or average-lead adjustment because those inputs are not
available in the extracted dataset.
"""

from __future__ import annotations

import argparse
import csv
import json
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any, Iterable

BPM_ROOT = Path(__file__).resolve().parents[1]
PROJECT_ROOT = BPM_ROOT.parent
EXTRACTOR_ROOT = PROJECT_ROOT / "extractor"
if str(EXTRACTOR_ROOT) not in sys.path:
    sys.path.insert(0, str(EXTRACTOR_ROOT))

from ibl_extract.core import normalize_name as extractor_normalize_name
from ibl_extract.core import select_final_box_scores
from ibl_extract.player_identity import load_player_identity_config


PLAYER_IDENTITIES = load_player_identity_config()
PLAYER_ALIAS_MAP: dict[str, str] = PLAYER_IDENTITIES.aliases
REGULATION_MINUTES = 40.0
POSITION_PRIOR_MINUTES = 50.0
ROLE_PRIOR_MINUTES = 50.0
FORMULA_VERSION = "bpm-2.0-ibl-season-v2"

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


def normalize_name(value: str) -> str:
    return PLAYER_IDENTITIES.canonical_name(value)


def interpolate(position_one: float, position_five: float, value: float) -> float:
    clamped = max(1.0, min(5.0, value))
    return position_one + (clamped - 1.0) * (position_five - position_one) / 4.0


def estimate_team_possessions(team: dict[str, Any]) -> float:
    return (
        float(team.get("fg_attempted") or 0)
        + 0.44 * float(team.get("ft_attempted") or 0)
        - float(team.get("offensive_rebounds") or 0)
        + float(team.get("turnovers") or 0)
    )


def calculate_vorp(bpm: float, minutes: float, season_games: int) -> float:
    """Convert BPM rate to value over replacement for a FIBA season."""
    if season_games <= 0:
        return 0.0
    return (bpm + 2.0) * minutes / (season_games * REGULATION_MINUTES)


def player_team_code(player: dict[str, Any], game: dict[str, Any]) -> str | None:
    explicit = str(player.get("team_code") or "").upper()
    home_code = str(game.get("home_team_code") or "").upper()
    away_code = str(game.get("away_team_code") or "").upper()
    if explicit in {home_code, away_code}:
        return explicit

    player_team = extractor_normalize_name(str(player.get("team_name") or ""))
    home_name = extractor_normalize_name(str(game.get("home_team_name") or ""))
    away_name = extractor_normalize_name(str(game.get("away_team_name") or ""))
    if player_team and (
        player_team == home_name or player_team in home_name or home_name in player_team
    ):
        return home_code or None
    if player_team and (
        player_team == away_name or player_team in away_name or away_name in player_team
    ):
        return away_code or None
    return None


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


def listed_position_value(position: str | None) -> float:
    labels = [label.strip().upper() for label in str(position or "").split("/")]
    values = {
        "PG": 1.0,
        "G": 1.5,
        "SG": 2.0,
        "SF": 3.0,
        "F": 3.5,
        "PF": 4.0,
        "FC": 4.5,
        "C": 5.0,
    }
    matched = [values[label] for label in labels if label in values]
    return sum(matched) / len(matched) if matched else 3.0


def load_listed_positions(path: Path | None) -> dict[str, float]:
    if path is None or not path.exists():
        return {}
    positions: dict[str, list[float]] = defaultdict(list)
    with path.open(encoding="utf-8") as file:
        for line in file:
            if not line.strip():
                continue
            report = json.loads(line)
            if report.get("report_type") != "start_list":
                continue
            for player in report.get("start_list_players") or []:
                name = normalize_name(
                    str(player.get("normalized_name") or player.get("display_name") or "")
                )
                if name:
                    positions[name].append(listed_position_value(player.get("position")))
    return {
        name: sum(values) / len(values) for name, values in positions.items() if values
    }


def empty_team() -> dict[str, Any]:
    return {
        "games": set(),
        "points": 0.0,
        "opp_points": 0.0,
        "possessions": 0.0,
        "player_minutes": 0.0,
        **{stat: 0.0 for stat in COUNTING_STATS},
    }


def empty_player_team() -> dict[str, Any]:
    return {
        "player_name": "",
        "team_code": "",
        "games": set(),
        "minutes": 0.0,
        "estimated_possessions": 0.0,
        "latest_game_date": "",
        **{stat: 0.0 for stat in COUNTING_STATS},
    }


def aggregate_season(
    records: list[dict[str, Any]],
) -> tuple[dict[str, dict[str, Any]], dict[tuple[str, str], dict[str, Any]], dict[str, int]]:
    final_boxes = select_final_box_scores(records)
    player_evaluations = select_player_evaluations(records)
    teams: dict[str, dict[str, Any]] = defaultdict(empty_team)
    players: dict[tuple[str, str], dict[str, Any]] = defaultdict(empty_player_team)
    diagnostics = defaultdict(int)

    for game_key in sorted(set(final_boxes).intersection(player_evaluations)):
        box = final_boxes[game_key]
        evaluation = player_evaluations[game_key]
        game = box.get("game") or evaluation.get("game") or {}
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

        home_possessions = estimate_team_possessions(team_rows[home_code])
        away_possessions = estimate_team_possessions(team_rows[away_code])
        game_possessions = (home_possessions + away_possessions) / 2.0
        if game_possessions <= 0:
            diagnostics["invalid_possessions"] += 1
            continue

        for team_code, opponent_code in ((home_code, away_code), (away_code, home_code)):
            row = team_rows[team_code]
            team = teams[team_code]
            team["games"].add(game_key)
            team["points"] += float(row.get("points") or 0)
            team["opp_points"] += float(team_rows[opponent_code].get("points") or 0)
            team["possessions"] += game_possessions
            team["player_minutes"] += float(row.get("minutes_seconds") or 0) / 60.0
            for stat in COUNTING_STATS:
                if stat != "points":
                    team[stat] += float(row.get(stat) or 0)

        game_minutes = max(
            float(team_rows[home_code].get("minutes_seconds") or 0),
            float(team_rows[away_code].get("minutes_seconds") or 0),
        ) / 300.0
        if game_minutes <= 0:
            diagnostics["invalid_game_minutes"] += 1
            continue

        for row in evaluation.get("player_stats") or []:
            minutes = float(row.get("minutes_seconds") or 0) / 60.0
            if minutes <= 0 or not row.get("did_play", True):
                continue
            team_code = player_team_code(row, game)
            if team_code not in team_rows:
                diagnostics["unresolved_player_team"] += 1
                continue
            canonical_name = normalize_name(
                str(row.get("normalized_name") or row.get("display_name") or "")
            )
            if not canonical_name:
                diagnostics["unresolved_player_name"] += 1
                continue

            player = players[(canonical_name, team_code)]
            player["player_name"] = PLAYER_IDENTITIES.display_name_for(
                canonical_name, str(row.get("display_name") or canonical_name.title())
            )
            player["team_code"] = team_code
            player["games"].add(game_key)
            player["minutes"] += minutes
            player["estimated_possessions"] += game_possessions * minutes / game_minutes
            player["latest_game_date"] = max(
                player["latest_game_date"], str(game.get("game_date") or "")
            )
            for stat in COUNTING_STATS:
                player[stat] += float(row.get(stat) or 0)

        diagnostics["games_processed"] += 1

    return dict(teams), dict(players), dict(diagnostics)


def share_while_on_court(
    player_value: float, team_value: float, player_minutes: float, team_player_minutes: float
) -> float:
    if team_value <= 0 or player_minutes <= 0 or team_player_minutes <= 0:
        return 0.0
    expected_team_value = team_value * (5.0 * player_minutes / team_player_minutes)
    return player_value / expected_team_value if expected_team_value > 0 else 0.0


def normalize_team_spectrum(
    values: dict[tuple[str, str], float],
    players: dict[tuple[str, str], dict[str, Any]],
) -> dict[tuple[str, str], float]:
    result = dict(values)
    team_keys: dict[str, list[tuple[str, str]]] = defaultdict(list)
    for key in values:
        team_keys[key[1]].append(key)
    for keys in team_keys.values():
        total_minutes = sum(players[key]["minutes"] for key in keys)
        if total_minutes <= 0:
            continue
        low, high = -5.0, 5.0
        for _ in range(60):
            shift = (low + high) / 2.0
            average = sum(
                max(1.0, min(5.0, values[key] + shift)) * players[key]["minutes"]
                for key in keys
            ) / total_minutes
            if average < 3.0:
                low = shift
            else:
                high = shift
        shift = (low + high) / 2.0
        for key in keys:
            result[key] = max(1.0, min(5.0, values[key] + shift))
    return result


def estimate_positions_and_roles(
    teams: dict[str, dict[str, Any]],
    players: dict[tuple[str, str], dict[str, Any]],
    listed_positions: dict[str, float],
) -> tuple[dict[tuple[str, str], float], dict[tuple[str, str], float]]:
    raw_positions: dict[tuple[str, str], float] = {}
    raw_roles: dict[tuple[str, str], float] = {}
    for key, player in players.items():
        canonical_name, team_code = key
        team = teams[team_code]
        minutes = player["minutes"]
        position = (
            2.130
            + 8.668
            * share_while_on_court(
                player["total_rebounds"], team["total_rebounds"], minutes, team["player_minutes"]
            )
            - 2.486
            * share_while_on_court(player["steals"], team["steals"], minutes, team["player_minutes"])
            + 0.992
            * share_while_on_court(
                player["personal_fouls"], team["personal_fouls"], minutes, team["player_minutes"]
            )
            - 3.536
            * share_while_on_court(player["assists"], team["assists"], minutes, team["player_minutes"])
            + 1.667
            * share_while_on_court(player["blocks"], team["blocks"], minutes, team["player_minutes"])
        )
        prior_position = listed_positions.get(canonical_name, 3.0)
        raw_positions[key] = (
            position * minutes + prior_position * POSITION_PRIOR_MINUTES
        ) / (minutes + POSITION_PRIOR_MINUTES)

        team_tsa = team["fg_attempted"] + 0.44 * team["ft_attempted"]
        team_efficiency = team["points"] / team_tsa if team_tsa > 0 else 0.0
        threshold = team_efficiency - 0.33
        player_tsa = player["fg_attempted"] + 0.44 * player["ft_attempted"]
        player_threshold_points = max(0.0, player["points"] - threshold * player_tsa)
        team_threshold_points = max(0.0, team["points"] - threshold * team_tsa)
        threshold_share = share_while_on_court(
            player_threshold_points,
            team_threshold_points,
            minutes,
            team["player_minutes"],
        )
        assist_share = share_while_on_court(
            player["assists"], team["assists"], minutes, team["player_minutes"]
        )
        role = 6.0 - 6.642 * assist_share - 8.544 * threshold_share
        raw_roles[key] = (
            role * minutes + 4.0 * ROLE_PRIOR_MINUTES
        ) / (minutes + ROLE_PRIOR_MINUTES)

    return (
        normalize_team_spectrum(raw_positions, players),
        normalize_team_spectrum(raw_roles, players),
    )


def calculate_bpm_components(
    per_100: dict[str, float], position: float, role: float, adjusted_points: float
) -> dict[str, float]:
    """Return published BPM 2.0 raw total and offensive components."""
    raw_bpm = (
        0.860 * adjusted_points
        + 0.389 * per_100["three_pt_made"]
        + interpolate(0.580, 1.034, position) * per_100["assists"]
        - 0.964 * per_100["turnovers"]
        + interpolate(0.613, 0.181, position) * per_100["offensive_rebounds"]
        + interpolate(0.116, 0.181, position) * per_100["defensive_rebounds"]
        + interpolate(1.369, 1.008, position) * per_100["steals"]
        + interpolate(1.327, 0.703, position) * per_100["blocks"]
        - 0.367 * per_100["personal_fouls"]
        + interpolate(-0.560, -0.780, role) * per_100["fg_attempted"]
        + interpolate(-0.246, -0.343, role) * per_100["ft_attempted"]
    )
    if position < 3.0:
        raw_bpm += (3.0 - position) * (-0.818 / 2.0)
    raw_bpm += (3.0 - role) * (-2.774 / 2.0)

    raw_obpm = (
        0.605 * adjusted_points
        + 0.477 * per_100["three_pt_made"]
        + 0.476 * per_100["assists"]
        + interpolate(-0.579, -0.882, position) * per_100["turnovers"]
        + interpolate(0.606, 0.422, position) * per_100["offensive_rebounds"]
        + interpolate(-0.112, 0.103, position) * per_100["defensive_rebounds"]
        + interpolate(0.177, 0.294, position) * per_100["steals"]
        + interpolate(0.725, 0.097, position) * per_100["blocks"]
        - 0.439 * per_100["personal_fouls"]
        + interpolate(-0.330, -0.472, role) * per_100["fg_attempted"]
        + interpolate(-0.145, -0.208, role) * per_100["ft_attempted"]
    )
    if position < 3.0:
        raw_obpm += (3.0 - position) * (-1.698 / 2.0)
    raw_obpm += (3.0 - role) * (-0.860 / 2.0)
    return {
        "raw_bpm": raw_bpm,
        "raw_obpm": raw_obpm,
        "raw_dbpm": raw_bpm - raw_obpm,
    }


def calculate_leaderboard(
    teams: dict[str, dict[str, Any]],
    players: dict[tuple[str, str], dict[str, Any]],
    listed_positions: dict[str, float],
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    positions, roles = estimate_positions_and_roles(teams, players, listed_positions)
    total_points = sum(team["points"] for team in teams.values())
    total_possessions = sum(team["possessions"] for team in teams.values())
    total_tsa = sum(
        team["fg_attempted"] + 0.44 * team["ft_attempted"] for team in teams.values()
    )
    league_offense = 100.0 * total_points / total_possessions
    league_points_per_tsa = total_points / total_tsa

    split_results: dict[tuple[str, str], dict[str, Any]] = {}
    by_team: dict[str, list[tuple[str, str]]] = defaultdict(list)
    for key, player in players.items():
        team = teams[key[1]]
        possessions = player["estimated_possessions"]
        per_100 = {
            stat: 100.0 * player[stat] / possessions for stat in COUNTING_STATS
        }
        team_tsa = team["fg_attempted"] + 0.44 * team["ft_attempted"]
        team_points_per_tsa = team["points"] / team_tsa if team_tsa > 0 else league_points_per_tsa
        player_tsa = player["fg_attempted"] + 0.44 * player["ft_attempted"]
        adjusted_points_total = player["points"] + (
            league_points_per_tsa - team_points_per_tsa
        ) * player_tsa
        adjusted_points = 100.0 * adjusted_points_total / possessions
        components = calculate_bpm_components(
            per_100, positions[key], roles[key], adjusted_points
        )
        split_results[key] = {
            **player,
            **components,
            "position": positions[key],
            "role": roles[key],
            "adjusted_points_per_100": adjusted_points,
        }
        by_team[key[1]].append(key)

    team_adjustments: dict[str, dict[str, float]] = {}
    for team_code, keys in by_team.items():
        team = teams[team_code]
        total_minutes = sum(split_results[key]["minutes"] for key in keys)
        weighted_raw_bpm = sum(
            split_results[key]["raw_bpm"] * split_results[key]["minutes"]
            for key in keys
        ) / total_minutes
        weighted_raw_obpm = sum(
            split_results[key]["raw_obpm"] * split_results[key]["minutes"]
            for key in keys
        ) / total_minutes
        offensive_rating = 100.0 * team["points"] / team["possessions"]
        defensive_rating = 100.0 * team["opp_points"] / team["possessions"]
        total_target = offensive_rating - defensive_rating
        offense_target = offensive_rating - league_offense
        team_adjustments[team_code] = {
            "bpm": total_target - weighted_raw_bpm,
            "obpm": offense_target - weighted_raw_obpm,
            "offensive_rating": offensive_rating,
            "defensive_rating": defensive_rating,
        }
        for key in keys:
            split = split_results[key]
            split["bpm"] = split["raw_bpm"] + team_adjustments[team_code]["bpm"]
            split["obpm"] = split["raw_obpm"] + team_adjustments[team_code]["obpm"]
            split["dbpm"] = split["bpm"] - split["obpm"]

    season_games = max((len(team["games"]) for team in teams.values()), default=1)
    combined: dict[str, dict[str, Any]] = defaultdict(
        lambda: {
            "player_name": "",
            "team_code": "",
            "latest_game_date": "",
            "games": set(),
            "total_minutes": 0.0,
            "weighted_bpm": 0.0,
            "weighted_obpm": 0.0,
            "weighted_raw_bpm": 0.0,
            "weighted_raw_obpm": 0.0,
            "weighted_position": 0.0,
            "weighted_role": 0.0,
            **{stat: 0.0 for stat in COUNTING_STATS},
        }
    )
    for (canonical_name, team_code), split in split_results.items():
        player = combined[canonical_name]
        minutes = split["minutes"]
        player["player_name"] = split["player_name"]
        if player["latest_game_date"] <= split["latest_game_date"]:
            player["latest_game_date"] = split["latest_game_date"]
            player["team_code"] = team_code
        player["games"].update(split["games"])
        player["total_minutes"] += minutes
        player["weighted_bpm"] += split["bpm"] * minutes
        player["weighted_obpm"] += split["obpm"] * minutes
        player["weighted_raw_bpm"] += split["raw_bpm"] * minutes
        player["weighted_raw_obpm"] += split["raw_obpm"] * minutes
        player["weighted_position"] += split["position"] * minutes
        player["weighted_role"] += split["role"] * minutes
        for stat in COUNTING_STATS:
            player[stat] += split[stat]

    leaderboard: list[dict[str, Any]] = []
    for player in combined.values():
        minutes = player["total_minutes"]
        games_played = len(player["games"])
        bpm = player["weighted_bpm"] / minutes
        obpm = player["weighted_obpm"] / minutes
        raw_bpm = player["weighted_raw_bpm"] / minutes
        raw_obpm = player["weighted_raw_obpm"] / minutes
        vorp = calculate_vorp(bpm, minutes, season_games)
        leaderboard.append(
            {
                "player_name": player["player_name"],
                "team_code": player["team_code"],
                "games_played": games_played,
                "total_minutes": round(minutes, 1),
                "mpg": round(minutes / games_played, 1),
                "ppg": round(player["points"] / games_played, 1),
                "rpg": round(player["total_rebounds"] / games_played, 1),
                "apg": round(player["assists"] / games_played, 1),
                "estimated_pos": round(player["weighted_position"] / minutes, 2),
                "estimated_role": round(player["weighted_role"] / minutes, 2),
                "bpm": round(bpm, 2),
                "obpm": round(obpm, 2),
                "dbpm": round(bpm - obpm, 2),
                "vorp": round(vorp, 2),
                "raw_bpm": round(raw_bpm, 2),
                "raw_obpm": round(raw_obpm, 2),
                "raw_dbpm": round(raw_bpm - raw_obpm, 2),
            }
        )
    leaderboard.sort(key=lambda row: row["vorp"], reverse=True)
    quality = {
        "formula_version": FORMULA_VERSION,
        "season_games_denominator": season_games,
        "regulation_minutes": REGULATION_MINUTES,
        "league_offensive_rating": round(league_offense, 4),
        "league_points_per_true_shot_attempt": round(league_points_per_tsa, 6),
        "team_adjustments": {
            code: {key: round(value, 4) for key, value in adjustment.items()}
            for code, adjustment in sorted(team_adjustments.items())
        },
        "schedule_strength_adjusted": False,
        "average_lead_adjusted": False,
        "sample_size_shrinkage_applied_to_bpm": False,
    }
    return leaderboard, quality


def write_outputs(
    output_dir: Path,
    season_year: int,
    leaderboard: list[dict[str, Any]],
    quality: dict[str, Any],
    diagnostics: dict[str, int],
) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)
    csv_path = output_dir / f"bpm_season_{season_year}_leaderboard.csv"
    json_path = output_dir / f"bpm_season_{season_year}_data.json"
    fields = list(leaderboard[0]) if leaderboard else []
    with csv_path.open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=fields)
        writer.writeheader()
        writer.writerows(leaderboard)
    json_path.write_text(
        json.dumps(
            {
                "season_year": season_year,
                "method_version": FORMULA_VERSION,
                "total_games_processed": diagnostics.get("games_processed", 0),
                "total_qualified_players": len(leaderboard),
                "quality": quality,
                "diagnostics": diagnostics,
                "players": leaderboard,
            },
            indent=2,
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    print(f"[SUCCESS] Generated CSV leaderboard: {csv_path}")
    print(f"[SUCCESS] Generated JSON data: {json_path}")


def process_manifest(
    manifest_path: Path, output_dir: Path, advanced_path: Path | None = None
) -> None:
    with manifest_path.open(encoding="utf-8") as file:
        records = [json.loads(line) for line in file if line.strip()]
    teams, players, diagnostics = aggregate_season(records)
    listed_positions = load_listed_positions(advanced_path)
    leaderboard, quality = calculate_leaderboard(teams, players, listed_positions)
    season_year = int(
        next(
            (
                (record.get("game") or {}).get("season_year")
                for record in records
                if (record.get("game") or {}).get("season_year")
            ),
            2026,
        )
    )
    print(
        f"Processed {diagnostics.get('games_processed', 0)} games, "
        f"{len(teams)} teams, and {len(leaderboard)} players."
    )
    for rank, row in enumerate(leaderboard[:25], 1):
        print(
            f"{rank:>2}. {row['player_name']:<30} {row['team_code']:<4} "
            f"BPM {row['bpm']:+6.2f}  VORP {row['vorp']:+5.2f}"
        )
    write_outputs(output_dir, season_year, leaderboard, quality, diagnostics)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Calculate season-level BPM 2.0 adapted for IBL/FIBA."
    )
    parser.add_argument(
        "--manifest",
        type=Path,
        default=PROJECT_ROOT / "data/processed/2026/base/manifest.jsonl",
    )
    parser.add_argument(
        "--advanced",
        type=Path,
        default=PROJECT_ROOT / "data/processed/2026/advanced/advanced_reports.jsonl",
        help="Optional advanced report JSONL used for listed-position priors",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=BPM_ROOT / "outputs/2026",
    )
    args = parser.parse_args()
    if not args.manifest.exists():
        print(f"Manifest path {args.manifest} not found.")
        return 1
    process_manifest(
        args.manifest,
        args.output,
        args.advanced if args.advanced.exists() else None,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
