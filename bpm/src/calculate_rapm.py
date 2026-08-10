#!/usr/bin/env python3
"""
IBL Season 2026 - Structured Rotation RAPM Calculator
======================================================

Builds five-player lineup stints from parsed Rotations Summary reports. Scores
come from the cumulative home/away scoreboard in Play-by-Play, while game-level
possessions come from the selected final box score. A game is excluded rather
than guessed when its structured rotation timeline is incomplete.

Outputs:
  - bpm/outputs/2026/rapm_season_2026_data.json
  - bpm/outputs/2026/rapm_season_2026_leaderboard.csv
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Iterable, List

BPM_ROOT = Path(__file__).resolve().parents[1]
PROJECT_ROOT = BPM_ROOT.parent
EXTRACTOR_ROOT = PROJECT_ROOT / "extractor"
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))
if str(EXTRACTOR_ROOT) not in sys.path:
    sys.path.insert(0, str(EXTRACTOR_ROOT))

from bpm.src.calculate_bpm import PLAYER_IDENTITIES, normalize_name
from ibl_extract.core import select_final_box_scores


ROTATION_COVERAGE_THRESHOLD = 0.98
MIN_OUTPUT_MINUTES = 15.0
CV_FOLDS = 3
LAMBDA_CANDIDATES = (30.0, 100.0, 300.0, 1000.0, 3000.0, 10000.0)


def clock_to_seconds(clock_str: str) -> int:
    """Convert a valid mm:ss game clock to seconds remaining in its period."""
    if not re.fullmatch(r"\d{1,2}:\d{2}", clock_str or ""):
        raise ValueError(f"Invalid game clock: {clock_str!r}")
    minutes, seconds = (int(value) for value in clock_str.split(":"))
    if seconds >= 60:
        raise ValueError(f"Invalid game clock: {clock_str!r}")
    return minutes * 60 + seconds


def period_duration_seconds(period_no: int) -> int:
    return 600 if period_no <= 4 else 300


def elapsed_game_seconds(period_no: int, clock_str: str) -> int:
    """Convert a period clock to elapsed seconds since tip-off."""
    if period_no < 1:
        raise ValueError(f"Invalid period number: {period_no!r}")
    remaining = clock_to_seconds(clock_str)
    period_length = period_duration_seconds(period_no)
    if remaining > period_length:
        raise ValueError(
            f"Clock {clock_str!r} exceeds the duration of period {period_no}."
        )
    regulation_before = min(period_no - 1, 4) * 600
    overtime_before = max(period_no - 5, 0) * 300
    return regulation_before + overtime_before + period_length - remaining


def game_duration_seconds(game: dict[str, Any]) -> int:
    """Return 40 regulation minutes plus any documented overtime periods."""
    periods = game.get("period_scores") or []
    max_period = max(
        (int(period.get("period_no") or 0) for period in periods),
        default=4,
    )
    return 2400 + max(0, max_period - 4) * 300


def rotation_coverage_reason(
    game: dict[str, Any], rotation_report: dict[str, Any]
) -> str:
    """Distinguish a missing OT timeline from other rotation truncation."""
    game_max_period = max(
        (
            int(period.get("period_no") or 0)
            for period in game.get("period_scores") or []
        ),
        default=4,
    )
    rotation_max_period = max(
        (
            int(stint.get("end_period") or 0)
            for stint in rotation_report.get("rotation_stints") or []
        ),
        default=0,
    )
    if game_max_period > 4 and rotation_max_period < game_max_period:
        return "rotation_ot_missing"
    return "rotation_coverage_incomplete"


def solve_ridge_cg(
    A: List[List[float]], b: List[float], max_iter: int = 500, tol: float = 1e-6
) -> List[float]:
    """Pure Python conjugate-gradient solver for a positive-definite system."""
    dim = len(b)
    x = [0.0] * dim
    r = list(b)
    p = list(r)
    rsold = sum(ri * ri for ri in r)
    if rsold < 1e-12:
        return x

    for _ in range(max_iter):
        Ap = [sum(A[i][j] * p[j] for j in range(dim)) for i in range(dim)]
        pAp = sum(p[i] * Ap[i] for i in range(dim))
        if abs(pAp) < 1e-12:
            break
        alpha = rsold / pAp
        x = [x[i] + alpha * p[i] for i in range(dim)]
        r = [r[i] - alpha * Ap[i] for i in range(dim)]
        rsnew = sum(ri * ri for ri in r)
        if rsnew < tol:
            break
        p = [r[i] + (rsnew / rsold) * p[i] for i in range(dim)]
        rsold = rsnew

    return x


def extract_game_key(fname: str) -> str:
    """Standardize a legacy filename when no stable source game key exists."""
    clean = re.sub(
        r"^(FIBA Box Score|Line Up Analysis|Play by Play|Player Evaluation|Player PlusMinus Summary|Rotations Summary|Shot Areas|Shot Chart)\s+",
        "",
        fname,
        flags=re.IGNORECASE,
    )
    clean = re.sub(r"\s+(Q1|Q2|Q3|Q4|OT|FULL|HALF)\.pdf$", ".pdf", clean, flags=re.IGNORECASE)
    clean = re.sub(r"\s*\(\d+\)\.pdf$", ".pdf", clean)
    return re.sub(r"\.pdf$", "", clean).strip()


def manifest_game_key(entry: dict[str, Any]) -> str:
    """Use the extractor's stable game key, falling back to the filename."""
    game_key = (entry.get("game") or {}).get("source_game_key")
    if game_key:
        return str(game_key)
    return extract_game_key(str(entry.get("source_filename") or ""))


def play_by_play_priority(entry: dict[str, Any]) -> tuple[int, int, int, str]:
    """Prefer parsed PBP reports with the most usable events over duplicates."""
    parse_status = str(entry.get("parse_status") or "")
    status_rank = {"parsed": 3, "partial": 2, "raw_only": 1}.get(
        parse_status, 0
    )
    event_count = len(entry.get("play_by_play_events") or [])
    report_period = int(entry.get("report_period") or 0)
    return (
        status_rank,
        event_count,
        report_period,
        str(entry.get("source_sha256") or entry.get("source_path") or ""),
    )


def group_reports_by_game(
    manifest_entries: Iterable[dict[str, Any]],
) -> dict[str, dict[str, dict[str, Any]]]:
    """Group reports without allowing a duplicate PBP to replace parsed data."""
    games: dict[str, dict[str, dict[str, Any]]] = defaultdict(dict)
    for entry in manifest_entries:
        game_key = manifest_game_key(entry)
        report_type = str(entry.get("report_type") or "")
        if not game_key or not report_type:
            continue

        existing = games[game_key].get(report_type)
        if report_type != "play_by_play" or existing is None:
            games[game_key][report_type] = entry
        elif play_by_play_priority(entry) > play_by_play_priority(existing):
            games[game_key][report_type] = entry
    return games


def advanced_game_key(entry: dict[str, Any]) -> str:
    return str(
        entry.get("source_game_key")
        or (entry.get("game") or {}).get("source_game_key")
        or ""
    )


def rotation_report_priority(entry: dict[str, Any]) -> tuple[int, int, str]:
    status_rank = {"parsed": 2, "partial": 1}.get(str(entry.get("parse_status") or ""), 0)
    return (
        status_rank,
        len(entry.get("rotation_stints") or []),
        str(entry.get("source_sha256") or entry.get("source_path") or ""),
    )


def select_rotation_reports(
    advanced_entries: Iterable[dict[str, Any]],
) -> dict[str, dict[str, Any]]:
    """Select the most complete parsed rotation report for every game."""
    selected: dict[str, dict[str, Any]] = {}
    for entry in advanced_entries:
        if (
            entry.get("report_type") != "rotations"
            or entry.get("parse_status") != "parsed"
        ):
            continue
        game_key = advanced_game_key(entry)
        if not game_key:
            continue
        current = selected.get(game_key)
        if current is None or rotation_report_priority(entry) > rotation_report_priority(current):
            selected[game_key] = entry
    return selected


def player_team_code(player: dict[str, Any], game: dict[str, Any]) -> str | None:
    """Resolve a Player Evaluation row to the game's home or away team code."""
    explicit_code = str(player.get("team_code") or "").upper()
    home_code = str(game.get("home_team_code") or "").upper()
    away_code = str(game.get("away_team_code") or "").upper()
    if explicit_code in {home_code, away_code}:
        return explicit_code

    team_name = normalize_name(str(player.get("team_name") or ""))
    home_name = normalize_name(str(game.get("home_team_name") or ""))
    away_name = normalize_name(str(game.get("away_team_name") or ""))
    if team_name and (team_name == home_name or team_name in home_name or home_name in team_name):
        return home_code or None
    if team_name and (team_name == away_name or team_name in away_name or away_name in team_name):
        return away_code or None
    return None


def build_player_metadata(
    games: dict[str, dict[str, dict[str, Any]]],
) -> tuple[dict[str, dict[str, str]], dict[str, str]]:
    """Build game rosters and canonical display names from Player Evaluation."""
    game_rosters: dict[str, dict[str, str]] = {}
    display_names: dict[str, str] = {}

    for game_key, reports in games.items():
        player_evaluation = reports.get("player_evaluation")
        reference = player_evaluation or reports.get("play_by_play")
        game = (reference or {}).get("game") or {}
        roster: dict[str, str] = {}

        for player in (player_evaluation or {}).get("player_stats") or []:
            raw_name = str(
                player.get("normalized_name") or player.get("display_name") or ""
            )
            canonical_name = normalize_name(raw_name)
            if not canonical_name:
                continue
            team_code = player_team_code(player, game)
            if team_code:
                roster[canonical_name] = team_code

            display_name = str(player.get("display_name") or raw_name).strip()
            preferred = PLAYER_IDENTITIES.display_name_for(canonical_name, display_name)
            if (
                canonical_name not in display_names
                or len(preferred) > len(display_names[canonical_name])
            ):
                display_names[canonical_name] = preferred

        game_rosters[game_key] = roster

    return game_rosters, display_names


def rotation_players(stint: dict[str, Any]) -> tuple[str, ...] | None:
    players: list[str] = []
    for player in stint.get("players") or []:
        raw_name = str(player.get("normalized_name") or player.get("player_label") or "")
        canonical_name = normalize_name(raw_name)
        if not canonical_name:
            return None
        players.append(canonical_name)
    if len(players) != 5 or len(set(players)) != 5:
        return None
    return tuple(sorted(players))


def build_rotation_overlay(
    rotation_report: dict[str, Any],
    home_code: str,
    away_code: str,
    roster: dict[str, str],
) -> tuple[list[dict[str, Any]], dict[str, int]]:
    """Overlay two team rotation timelines into validated five-vs-five intervals."""
    expected_codes = {home_code, away_code}
    team_stints: dict[str, list[dict[str, Any]]] = defaultdict(list)
    diagnostics: dict[str, int] = defaultdict(int)

    for stint in rotation_report.get("rotation_stints") or []:
        team_code = str(stint.get("team_code") or "").upper()
        if team_code not in expected_codes:
            diagnostics["unexpected_team_stints"] += 1
            continue

        try:
            start = elapsed_game_seconds(
                int(stint.get("start_period") or 0), str(stint.get("start_clock") or "")
            )
            end = elapsed_game_seconds(
                int(stint.get("end_period") or 0), str(stint.get("end_clock") or "")
            )
        except (TypeError, ValueError):
            diagnostics["invalid_clock_stints"] += 1
            continue
        if end <= start:
            diagnostics["zero_duration_stints"] += 1
            continue

        players = rotation_players(stint)
        if players is None:
            diagnostics["invalid_lineup_stints"] += 1
            continue

        invalid_player = False
        for player_name in players:
            roster_team = roster.get(player_name)
            if roster_team is None:
                diagnostics["unknown_rotation_players"] += 1
                invalid_player = True
            elif roster_team != team_code:
                diagnostics["wrong_team_rotation_players"] += 1
                invalid_player = True
        if invalid_player:
            continue

        team_stints[team_code].append(
            {"start": start, "end": end, "players": players}
        )

    if set(team_stints) != expected_codes:
        diagnostics["missing_team_timelines"] += 1
        return [], dict(diagnostics)

    boundaries = sorted(
        {
            second
            for stints in team_stints.values()
            for stint in stints
            for second in (stint["start"], stint["end"])
        }
    )
    intervals: list[dict[str, Any]] = []
    for start, end in zip(boundaries, boundaries[1:]):
        if end <= start:
            continue
        home_active = [
            stint
            for stint in team_stints[home_code]
            if stint["start"] <= start and stint["end"] >= end
        ]
        away_active = [
            stint
            for stint in team_stints[away_code]
            if stint["start"] <= start and stint["end"] >= end
        ]
        if len(home_active) != 1 or len(away_active) != 1:
            diagnostics["ambiguous_or_missing_segments"] += 1
            continue
        intervals.append(
            {
                "start": start,
                "end": end,
                "duration": end - start,
                "home_on": home_active[0]["players"],
                "away_on": away_active[0]["players"],
                "home_pts": 0,
                "away_pts": 0,
            }
        )

    return intervals, dict(diagnostics)


def extract_score_events(
    events: Iterable[dict[str, Any]],
) -> tuple[list[dict[str, int]], tuple[int, int], int]:
    """Convert cumulative PBP scores to per-event home and away point deltas."""
    home_score = 0
    away_score = 0
    score_events: list[dict[str, int]] = []
    invalid_events = 0

    for event in events:
        next_home = event.get("home_score")
        next_away = event.get("away_score")
        if next_home is None or next_away is None:
            continue
        try:
            next_home = int(next_home)
            next_away = int(next_away)
            elapsed = elapsed_game_seconds(
                int(event.get("period_no") or 0), str(event.get("clock") or "")
            )
        except (TypeError, ValueError):
            invalid_events += 1
            continue

        delta_home = next_home - home_score
        delta_away = next_away - away_score
        if delta_home < 0 or delta_away < 0 or delta_home + delta_away > 4:
            invalid_events += 1
            continue
        if delta_home or delta_away:
            score_events.append(
                {
                    "elapsed": elapsed,
                    "event_index": int(event.get("event_index") or 0),
                    "home_points": delta_home,
                    "away_points": delta_away,
                }
            )
        home_score = next_home
        away_score = next_away

    score_events.sort(key=lambda event: (event["elapsed"], event["event_index"]))
    return score_events, (home_score, away_score), invalid_events


def assign_scores_to_intervals(
    intervals: list[dict[str, Any]],
    score_events: Iterable[dict[str, int]],
    substitution_windows: dict[int, tuple[int, int]] | None = None,
) -> dict[str, int]:
    """Assign PBP scores using event order at rotation boundaries.

    Rotation reports only retain the clock of a substitution. When a score and
    substitution share that clock, the PBP event order determines whether the
    old or new lineup receives the points.
    """
    substitution_windows = substitution_windows or {}
    interval_index = 0
    assigned_home = assigned_away = 0
    unassigned_home = unassigned_away = 0

    for score_event in score_events:
        elapsed = score_event["elapsed"]
        while (
            interval_index < len(intervals)
            and intervals[interval_index]["end"] < elapsed
        ):
            interval_index += 1

        target_index = interval_index
        if target_index < len(intervals) and elapsed == intervals[target_index]["end"]:
            substitution_window = substitution_windows.get(elapsed)
            next_index = target_index + 1
            if (
                substitution_window
                and score_event["event_index"] > substitution_window[1]
                and next_index < len(intervals)
                and intervals[next_index]["start"] == elapsed
            ):
                target_index = next_index

        if (
            target_index < len(intervals)
            and intervals[target_index]["start"] <= elapsed <= intervals[target_index]["end"]
        ):
            intervals[target_index]["home_pts"] += score_event["home_points"]
            intervals[target_index]["away_pts"] += score_event["away_points"]
            assigned_home += score_event["home_points"]
            assigned_away += score_event["away_points"]
        else:
            unassigned_home += score_event["home_points"]
            unassigned_away += score_event["away_points"]

    return {
        "assigned_home_points": assigned_home,
        "assigned_away_points": assigned_away,
        "unassigned_home_points": unassigned_home,
        "unassigned_away_points": unassigned_away,
    }


def extract_substitution_windows(
    events: Iterable[dict[str, Any]],
) -> dict[int, tuple[int, int]]:
    """Return first/last substitution event indexes at each game second."""
    indexes: dict[int, list[int]] = defaultdict(list)
    for event in events:
        if event.get("event_type") != "substitution":
            continue
        try:
            elapsed = elapsed_game_seconds(
                int(event.get("period_no") or 0), str(event.get("clock") or "")
            )
            indexes[elapsed].append(int(event.get("event_index") or 0))
        except (TypeError, ValueError):
            continue
    return {
        elapsed: (min(event_indexes), max(event_indexes))
        for elapsed, event_indexes in indexes.items()
        if event_indexes
    }


def build_regression_observations(
    stints: Iterable[dict[str, Any]],
    player_index: dict[str, int],
    league_average_offense: float,
) -> list[dict[str, Any]]:
    """Build weighted offensive observations for both teams in every stint."""
    player_count = len(player_index)
    observations: list[dict[str, Any]] = []
    for stint in stints:
        possessions = float(stint.get("possessions") or 0)
        if possessions <= 0:
            continue

        home_row: dict[int, float] = {}
        for player in stint["home_on"]:
            home_row[player_index[player]] = 1.0
        for player in stint["away_on"]:
            home_row[player_count + player_index[player]] = -1.0
        observations.append(
            {
                "game_key": stint["game_key"],
                "weight": possessions,
                "target": 100.0 * stint["home_pts"] / possessions
                - league_average_offense,
                "row": home_row,
            }
        )

        away_row: dict[int, float] = {}
        for player in stint["away_on"]:
            away_row[player_index[player]] = 1.0
        for player in stint["home_on"]:
            away_row[player_count + player_index[player]] = -1.0
        observations.append(
            {
                "game_key": stint["game_key"],
                "weight": possessions,
                "target": 100.0 * stint["away_pts"] / possessions
                - league_average_offense,
                "row": away_row,
            }
        )
    return observations


def fit_ridge(
    observations: Iterable[dict[str, Any]], dimension: int, regularization: float
) -> list[float]:
    matrix = [[0.0] * dimension for _ in range(dimension)]
    vector = [0.0] * dimension
    for observation in observations:
        weight = float(observation["weight"])
        target = float(observation["target"])
        row = observation["row"]
        for row_index, row_value in row.items():
            vector[row_index] += weight * row_value * target
            for column_index, column_value in row.items():
                matrix[row_index][column_index] += weight * row_value * column_value
    for index in range(dimension):
        matrix[index][index] += regularization
    return solve_ridge_cg(matrix, vector, max_iter=750, tol=1e-7)


def select_regularization(
    observations: list[dict[str, Any]], dimension: int
) -> tuple[float, dict[str, float]]:
    """Choose ridge strength using deterministic held-out-game folds."""
    game_keys = sorted({str(observation["game_key"]) for observation in observations})
    if len(game_keys) < CV_FOLDS:
        return 300.0, {"300": 0.0}
    fold_by_game = {
        game_key: index % CV_FOLDS for index, game_key in enumerate(game_keys)
    }
    scores: dict[str, float] = {}
    for regularization in LAMBDA_CANDIDATES:
        squared_error = total_weight = 0.0
        for fold in range(CV_FOLDS):
            training = [
                observation
                for observation in observations
                if fold_by_game[str(observation["game_key"])] != fold
            ]
            validation = [
                observation
                for observation in observations
                if fold_by_game[str(observation["game_key"])] == fold
            ]
            coefficients = fit_ridge(training, dimension, regularization)
            for observation in validation:
                prediction = sum(
                    coefficients[index] * value
                    for index, value in observation["row"].items()
                )
                weight = float(observation["weight"])
                squared_error += weight * (float(observation["target"]) - prediction) ** 2
                total_weight += weight
        scores[f"{regularization:g}"] = squared_error / total_weight
    selected = min(LAMBDA_CANDIDATES, key=lambda value: scores[f"{value:g}"])
    return selected, scores


def final_box_scores(
    box_score: dict[str, Any], home_code: str, away_code: str
) -> tuple[int, int] | None:
    by_team = {
        str(team.get("team_code") or "").upper(): team
        for team in box_score.get("team_stats") or []
    }
    if home_code not in by_team or away_code not in by_team:
        return None
    return int(by_team[home_code].get("points") or 0), int(
        by_team[away_code].get("points") or 0
    )


def estimate_game_possessions(
    box_score: dict[str, Any], home_code: str, away_code: str
) -> float | None:
    """Use the final box-score possession estimate, averaged across both teams."""
    by_team = {
        str(team.get("team_code") or "").upper(): team
        for team in box_score.get("team_stats") or []
    }
    if home_code not in by_team or away_code not in by_team:
        return None

    def possessions(team: dict[str, Any]) -> float:
        return (
            float(team.get("fg_attempted") or 0)
            + 0.44 * float(team.get("ft_attempted") or 0)
            - float(team.get("offensive_rebounds") or 0)
            + float(team.get("turnovers") or 0)
        )

    home_possessions = possessions(by_team[home_code])
    away_possessions = possessions(by_team[away_code])
    estimate = (home_possessions + away_possessions) / 2.0
    return estimate if estimate > 0 else None


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Calculate validated structured-rotation RAPM for IBL players."
    )
    parser.add_argument("--manifest", type=Path, help="Path to base manifest.jsonl")
    parser.add_argument(
        "--advanced",
        type=Path,
        default=PROJECT_ROOT / "data/processed/2026/advanced/advanced_reports.jsonl",
        help="Path to parsed advanced reports containing rotation stints",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=BPM_ROOT / "outputs/2026",
        help="Output directory",
    )
    args = parser.parse_args()

    print("=" * 80)
    print("  IBL 2026 STRUCTURED ROTATION RAPM (RIDGE REGRESSION L2)")
    print("=" * 80)

    manifest_path = (
        args.manifest
        or PROJECT_ROOT / "data/processed/2026/base/manifest.jsonl"
    )
    if not manifest_path.exists():
        print(f"Error: {manifest_path} not found.")
        return
    if not args.advanced.exists():
        print(f"Error: {args.advanced} not found.")
        return

    with manifest_path.open(encoding="utf-8") as file:
        manifest_entries = [json.loads(line) for line in file if line.strip()]
    with args.advanced.open(encoding="utf-8") as file:
        advanced_entries = [json.loads(line) for line in file if line.strip()]

    games = group_reports_by_game(manifest_entries)
    rotation_reports = select_rotation_reports(advanced_entries)
    final_box_by_game = select_final_box_scores(manifest_entries)
    game_rosters, player_display_names = build_player_metadata(games)

    print(f"Grouped dataset into {len(games)} unique games from {manifest_path}.")
    print(f"Selected {len(rotation_reports)} parsed rotation reports from {args.advanced}.")

    all_stints: list[dict[str, Any]] = []
    player_stint_minutes: dict[str, float] = defaultdict(float)
    player_stint_possessions: dict[str, float] = defaultdict(float)
    player_game_keys: dict[str, set[str]] = defaultdict(set)
    player_latest_teams: dict[str, tuple[str, str]] = {}
    excluded_games: list[dict[str, Any]] = []
    accepted_games = 0

    for game_key, reports in sorted(games.items()):
        pbp = reports.get("play_by_play")
        rotation_report = rotation_reports.get(game_key)
        box_score = final_box_by_game.get(game_key)
        reasons: list[str] = []
        if pbp is None:
            reasons.append("missing_play_by_play")
        if rotation_report is None:
            reasons.append("missing_rotation_report")
        if box_score is None:
            reasons.append("missing_final_box_score")
        if reasons:
            excluded_games.append(
                {
                    "game_key": game_key,
                    "status": "rapm_input_missing",
                    "reasons": reasons,
                }
            )
            continue

        game = pbp.get("game") or {}
        home_code = str(game.get("home_team_code") or "").upper()
        away_code = str(game.get("away_team_code") or "").upper()
        if not home_code or not away_code or home_code == away_code:
            excluded_games.append(
                {
                    "game_key": game_key,
                    "status": "rapm_input_invalid",
                    "reasons": ["invalid_home_away_team_codes"],
                }
            )
            continue

        intervals, rotation_diagnostics = build_rotation_overlay(
            rotation_report,
            home_code,
            away_code,
            game_rosters.get(game_key, {}),
        )
        game_seconds = game_duration_seconds(game)
        covered_seconds = sum(interval["duration"] for interval in intervals)
        coverage_ratio = covered_seconds / game_seconds if game_seconds else 0.0

        pbp_events = pbp.get("play_by_play_events") or []
        score_events, pbp_final_scores, invalid_score_events = extract_score_events(
            pbp_events
        )
        score_assignment = assign_scores_to_intervals(
            intervals,
            score_events,
            extract_substitution_windows(pbp_events),
        )
        box_final_scores = final_box_scores(box_score, home_code, away_code)
        game_possessions = estimate_game_possessions(box_score, home_code, away_code)

        if coverage_ratio < ROTATION_COVERAGE_THRESHOLD:
            reasons.append(rotation_coverage_reason(game, rotation_report))
        if rotation_diagnostics.get("unknown_rotation_players"):
            reasons.append("rotation_players_unresolved")
        if rotation_diagnostics.get("wrong_team_rotation_players"):
            reasons.append("rotation_player_team_mismatch")
        if rotation_diagnostics.get("missing_team_timelines"):
            reasons.append("missing_rotation_team_timeline")
        if invalid_score_events:
            reasons.append("invalid_score_events")
        # A truncated rotation timeline necessarily leaves PBP points unassigned.
        # Treat that as one coverage issue; only test score reconciliation when the
        # full timeline is available to be reconciled.
        if coverage_ratio >= ROTATION_COVERAGE_THRESHOLD:
            if box_final_scores is None or pbp_final_scores != box_final_scores:
                reasons.append("pbp_box_score_mismatch")
            if (
                score_assignment["unassigned_home_points"]
                or score_assignment["unassigned_away_points"]
                or (
                    box_final_scores is not None
                    and (
                        score_assignment["assigned_home_points"],
                        score_assignment["assigned_away_points"],
                    )
                    != box_final_scores
                )
            ):
                reasons.append("lineup_score_reconciliation_failed")
        if game_possessions is None:
            reasons.append("invalid_box_score_possessions")

        if reasons:
            excluded_games.append(
                {
                    "game_key": game_key,
                    "status": "rapm_input_incomplete",
                    "reasons": reasons,
                    "rotation_coverage_pct": round(coverage_ratio * 100, 2),
                    "covered_seconds": covered_seconds,
                    "game_seconds": game_seconds,
                    "rotation_diagnostics": rotation_diagnostics,
                    "score_assignment": score_assignment,
                }
            )
            continue

        accepted_games += 1
        game_date = str(game.get("game_date") or "")
        for interval in intervals:
            # Duration allocation preserves the final box-score possession total.
            interval["possessions"] = game_possessions * interval["duration"] / game_seconds
            interval["game_key"] = game_key
            all_stints.append(interval)

            for player_name in interval["home_on"]:
                player_stint_minutes[player_name] += interval["duration"] / 60.0
                player_stint_possessions[player_name] += interval["possessions"]
                player_game_keys[player_name].add(game_key)
                if player_latest_teams.get(player_name, ("", ""))[0] <= game_date:
                    player_latest_teams[player_name] = (game_date, home_code)
            for player_name in interval["away_on"]:
                player_stint_minutes[player_name] += interval["duration"] / 60.0
                player_stint_possessions[player_name] += interval["possessions"]
                player_game_keys[player_name].add(game_key)
                if player_latest_teams.get(player_name, ("", ""))[0] <= game_date:
                    player_latest_teams[player_name] = (game_date, away_code)

    exclusion_reasons = Counter(
        reason for game in excluded_games for reason in game["reasons"]
    )
    print(
        f"Accepted {accepted_games} games and excluded {len(excluded_games)} games "
        f"with incomplete or unreconciled inputs."
    )
    if exclusion_reasons:
        print(
            "Exclusion reasons: "
            + ", ".join(
                f"{reason}={count}" for reason, count in sorted(exclusion_reasons.items())
            )
        )
    print(f"Constructed {len(all_stints)} validated 5v5 lineup intervals.")

    fitted_players = sorted(player_stint_minutes)
    player_index = {player: index for index, player in enumerate(fitted_players)}
    player_count = len(fitted_players)
    print(f"Players included in RAPM regression: {player_count}.")

    if not fitted_players:
        print("Error: No players found.")
        return

    total_points = sum(
        interval["home_pts"] + interval["away_pts"] for interval in all_stints
    )
    total_team_possessions = 2 * sum(
        interval["possessions"] for interval in all_stints
    )
    league_average_offense = 100.0 * total_points / total_team_possessions
    print(f"League-average offense baseline: {league_average_offense:.2f} per 100 possessions.")

    dimension = 2 * player_count
    observations = build_regression_observations(
        all_stints, player_index, league_average_offense
    )
    print(
        f"Selecting ridge regularization with {CV_FOLDS}-fold held-out-game validation..."
    )
    lambda_regularization, cv_scores = select_regularization(
        observations, dimension
    )
    print(
        f"Selected lambda={lambda_regularization:g}; "
        + ", ".join(f"{key}={value:.2f}" for key, value in cv_scores.items())
    )
    coefficients = fit_ridge(observations, dimension, lambda_regularization)

    rapm_results = []
    for index, canonical_name in enumerate(fitted_players):
        if player_stint_minutes[canonical_name] < MIN_OUTPUT_MINUTES:
            continue
        orapm = round(coefficients[index], 2)
        drapm = round(-coefficients[player_count + index], 2)
        rapm = round(orapm + drapm, 2)
        display_name = PLAYER_IDENTITIES.display_name_for(
            canonical_name, player_display_names.get(canonical_name, canonical_name.title())
        )
        team_code = player_latest_teams.get(canonical_name, ("", "IBL"))[1]
        rapm_results.append(
            {
                "player_name": display_name,
                "team_code": team_code,
                "games_played": len(player_game_keys[canonical_name]),
                "stint_minutes": round(player_stint_minutes[canonical_name], 1),
                "stint_possessions": round(player_stint_possessions[canonical_name], 1),
                "orapm": orapm,
                "drapm": drapm,
                "rapm": rapm,
            }
        )
    rapm_results.sort(key=lambda result: result["rapm"], reverse=True)

    print("\n" + "=" * 85)
    print("  IBL 2026 RAPM LEADERBOARD (VALIDATED STRUCTURED ROTATIONS)")
    print("=" * 85)
    print(f"{'RANK':<6}{'PLAYER':<32}{'TEAM':<8}{'GP':<5}{'MINS':<8}{'ORAPM':<10}{'DRAPM':<10}{'RAPM':<10}")
    print("-" * 85)
    for index, result in enumerate(rapm_results[:25], 1):
        print(
            f"{index:<6}{result['player_name']:<32}{result['team_code']:<8}"
            f"{result['games_played']:<5}{result['stint_minutes']:<8}"
            f"{result['orapm']:<+10.2f}{result['drapm']:<+10.2f}{result['rapm']:<+10.2f}"
        )
    print("-" * 85)

    args.output.mkdir(parents=True, exist_ok=True)
    json_path = args.output / "rapm_season_2026_data.json"
    csv_path = args.output / "rapm_season_2026_leaderboard.csv"
    quality = {
        "lineup_source": "parsed_rotation_stints",
        "score_source": "play_by_play_cumulative_scoreboard",
        "possession_method": "final_box_score_estimate_prorated_by_lineup_duration",
        "possession_exact": False,
        "score_boundary_method": "pbp_event_order_around_substitutions",
        "rotation_coverage_threshold_pct": ROTATION_COVERAGE_THRESHOLD * 100,
        "minimum_output_minutes": MIN_OUTPUT_MINUTES,
        "players_in_regression": player_count,
        "selected_ridge_lambda": lambda_regularization,
        "ridge_cv_folds": CV_FOLDS,
        "ridge_cv_weighted_mse": cv_scores,
        "games_available": len(games),
        "games_with_selected_rotation_report": len(rotation_reports),
        "games_accepted": accepted_games,
        "games_excluded": len(excluded_games),
        "excluded_games": excluded_games,
        "exclusion_reason_counts": dict(sorted(exclusion_reasons.items())),
        "unresolved_rotation_player_rows_in_accepted_games": 0,
        "lineup_score_reconciliation": "exact_for_every_accepted_game",
    }
    out_json = {
        "season_year": 2026,
        "method_version": "structured-rotations-v2",
        "total_games_processed": accepted_games,
        "total_stints_constructed": len(all_stints),
        "total_qualified_players": len(rapm_results),
        "league_average_offense": round(league_average_offense, 2),
        "quality": quality,
        "players": rapm_results,
    }
    with json_path.open("w", encoding="utf-8") as file:
        json.dump(out_json, file, indent=2, ensure_ascii=False)
    print(f"[SUCCESS] Exported RAPM JSON data: {json_path}")

    with csv_path.open("w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        writer.writerow(
            [
                "Rank",
                "Player",
                "Team",
                "GP",
                "Stint Mins",
                "Stint Possessions",
                "ORAPM",
                "DRAPM",
                "RAPM",
            ]
        )
        for index, result in enumerate(rapm_results, 1):
            writer.writerow(
                [
                    index,
                    result["player_name"],
                    result["team_code"],
                    result["games_played"],
                    result["stint_minutes"],
                    result["stint_possessions"],
                    result["orapm"],
                    result["drapm"],
                    result["rapm"],
                ]
            )
    print(f"[SUCCESS] Exported RAPM CSV leaderboard: {csv_path}")

    bpm_data_path = args.output / "bpm_season_2026_data.json"
    if bpm_data_path.exists():
        with bpm_data_path.open(encoding="utf-8") as file:
            bpm_json = json.load(file)
        rapm_by_player = {
            normalize_name(result["player_name"]): result for result in rapm_results
        }
        for player in bpm_json.get("players", []):
            rapm = rapm_by_player.get(normalize_name(str(player.get("player_name") or "")))
            if rapm is None:
                player.update(
                    {"rapm": 0.0, "orapm": 0.0, "drapm": 0.0, "stint_minutes": 0.0}
                )
                continue
            player.update(
                {
                    "rapm": rapm["rapm"],
                    "orapm": rapm["orapm"],
                    "drapm": rapm["drapm"],
                    "stint_minutes": rapm["stint_minutes"],
                }
            )
        with bpm_data_path.open("w", encoding="utf-8") as file:
            json.dump(bpm_json, file, indent=2, ensure_ascii=False)
        print(f"[SUCCESS] Merged RAPM metrics into: {bpm_data_path}")


if __name__ == "__main__":
    main()
