#!/usr/bin/env python3
from __future__ import annotations

import argparse
import hashlib
import json
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from ibl_extract.player_identity import (
    DEFAULT_CONFIG_PATH,
    PlayerIdentityConfig,
    load_player_identity_config,
)


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_BPM_PATH = (
    PROJECT_ROOT / "bpm" / "outputs" / "2026" / "bpm_season_2026_data.json"
)
DEFAULT_RAPM_PATH = (
    PROJECT_ROOT / "bpm" / "outputs" / "2026" / "rapm_season_2026_data.json"
)
METRIC_TYPES = ("bpm", "rapm", "individual_ratings")


@dataclass(frozen=True)
class MetricInput:
    metric_type: str
    path: Path
    payload: dict[str, Any]
    season_year: int
    method_version: str
    source_sha256: str
    run_id: str

    @property
    def players(self) -> list[dict[str, Any]]:
        return self.payload["players"]


def read_payload(path: Path) -> dict[str, Any]:
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError as error:
        raise ValueError(f"Input file does not exist: {path}") from error
    except json.JSONDecodeError as error:
        raise ValueError(f"Input file is not valid JSON: {path}") from error
    if not isinstance(payload, dict):
        raise ValueError(f"Input payload must be a JSON object: {path}")
    return payload


def source_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def build_run_id(
    season_year: int,
    metric_type: str,
    method_version: str,
    digest: str,
) -> str:
    version_key = "".join(
        character if character.isalnum() else "-"
        for character in method_version.lower()
    ).strip("-")
    return f"{season_year}:{metric_type}:{version_key}:{digest[:16]}"


def parse_metric_input(metric_type: str, path: Path) -> MetricInput:
    if metric_type not in METRIC_TYPES:
        raise ValueError(f"Unsupported metric type: {metric_type}")
    payload = read_payload(path)
    season_year = payload.get("season_year")
    version_key = (
        "formula_version"
        if metric_type == "individual_ratings"
        else "method_version"
    )
    method_version = payload.get(version_key)
    players = payload.get("players")
    if not isinstance(season_year, int) or season_year < 2000:
        raise ValueError(f"Invalid season_year in {path}")
    if not isinstance(method_version, str) or not method_version.strip():
        raise ValueError(f"Missing {version_key} in {path}")
    if not isinstance(players, list) or not players:
        raise ValueError(f"Missing player rows in {path}")
    if not all(isinstance(player, dict) for player in players):
        raise ValueError(f"Player rows must be JSON objects in {path}")
    digest = source_sha256(path)
    return MetricInput(
        metric_type=metric_type,
        path=path,
        payload=payload,
        season_year=season_year,
        method_version=method_version,
        source_sha256=digest,
        run_id=build_run_id(
            season_year,
            metric_type,
            method_version,
            digest,
        ),
    )


def validate_inputs(inputs: list[MetricInput]) -> dict[str, Any]:
    if {item.metric_type for item in inputs} != set(METRIC_TYPES):
        raise ValueError("BPM, RAPM, and Individual Ratings inputs are required")
    seasons = {item.season_year for item in inputs}
    if len(seasons) != 1:
        raise ValueError(f"Metric inputs use different seasons: {sorted(seasons)}")

    summaries: dict[str, Any] = {}
    for item in inputs:
        name_field = (
            "normalized_name"
            if item.metric_type == "individual_ratings"
            else "player_name"
        )
        names = [row.get(name_field) for row in item.players]
        invalid_names = [
            name
            for name in names
            if not isinstance(name, str) or not name.strip()
        ]
        if invalid_names:
            raise ValueError(f"{item.metric_type} contains blank player names")
        if len(names) != len(set(names)):
            raise ValueError(f"{item.metric_type} contains duplicate player names")
        summaries[item.metric_type] = {
            "run_id": item.run_id,
            "method_version": item.method_version,
            "players": len(item.players),
            "source_sha256": item.source_sha256,
        }
    return {
        "status": "passed",
        "season_year": next(iter(seasons)),
        "metrics": summaries,
    }


def fetch_database_maps(
    cursor: Any,
) -> tuple[dict[str, int], dict[str, int]]:
    cursor.execute(
        """
        select canonical_normalized_name, canonical_player_id
        from player_identities
        """
    )
    player_ids = {str(name): int(player_id) for name, player_id in cursor.fetchall()}
    cursor.execute("select code, team_id from teams")
    team_ids = {str(code): int(team_id) for code, team_id in cursor.fetchall()}
    return player_ids, team_ids


def resolve_player_and_team(
    row: dict[str, Any],
    metric_type: str,
    player_ids: dict[str, int],
    team_ids: dict[str, int],
    identities: PlayerIdentityConfig,
) -> tuple[int, int | None]:
    source_name = (
        row.get("normalized_name")
        if metric_type == "individual_ratings"
        else row.get("player_name")
    )
    canonical_name = identities.canonical_name(str(source_name or ""))
    player_id = player_ids.get(canonical_name)
    if player_id is None:
        raise ValueError(
            f"Unresolved canonical player for {metric_type}: {source_name}"
        )

    team_code = row.get("team_code")
    team_id = team_ids.get(str(team_code)) if team_code else None
    if team_code and team_id is None:
        raise ValueError(f"Unresolved team code for {metric_type}: {team_code}")
    return player_id, team_id


def run_quality_payload(item: MetricInput) -> dict[str, Any]:
    excluded = {
        "players",
        "season_year",
        "method_version",
        "formula_version",
    }
    return {key: value for key, value in item.payload.items() if key not in excluded}


def upsert_run(cursor: Any, item: MetricInput) -> None:
    cursor.execute(
        """
        update analytics_runs
        set is_active = false
        where season_year = %s and metric_type = %s and is_active
        """,
        (item.season_year, item.metric_type),
    )
    cursor.execute(
        """
        insert into analytics_runs (
          run_id, season_year, metric_type, method_version,
          source_sha256, record_count, parameters, quality, is_active
        ) values (%s, %s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, false)
        on conflict (run_id) do update set
          record_count = excluded.record_count,
          parameters = excluded.parameters,
          quality = excluded.quality,
          imported_at = now(),
          is_active = false
        """,
        (
            item.run_id,
            item.season_year,
            item.metric_type,
            item.method_version,
            item.source_sha256,
            len(item.players),
            json.dumps({"schema_version": 1}, separators=(",", ":")),
            json.dumps(run_quality_payload(item), separators=(",", ":")),
        ),
    )


def import_bpm(
    cursor: Any,
    item: MetricInput,
    player_ids: dict[str, int],
    team_ids: dict[str, int],
    identities: PlayerIdentityConfig,
) -> int:
    rows = []
    for player in item.players:
        player_id, team_id = resolve_player_and_team(
            player, "bpm", player_ids, team_ids, identities
        )
        rows.append(
            (
                item.run_id,
                player_id,
                team_id,
                player["games_played"],
                player["total_minutes"],
                player.get("mpg"),
                player.get("ppg"),
                player.get("rpg"),
                player.get("apg"),
                player.get("estimated_pos"),
                player.get("estimated_role"),
                player["bpm"],
                player["obpm"],
                player["dbpm"],
                player["vorp"],
                player["raw_bpm"],
                player["raw_obpm"],
                player["raw_dbpm"],
                "passed",
                "[]",
            )
        )
    cursor.execute("delete from player_bpm_metrics where run_id = %s", (item.run_id,))
    cursor.executemany(
        """
        insert into player_bpm_metrics (
          run_id, player_id, team_id, games_played, total_minutes,
          mpg, ppg, rpg, apg, estimated_position, estimated_role,
          bpm, obpm, dbpm, vorp, raw_bpm, raw_obpm, raw_dbpm,
          validation_status, validation_issues
        ) values (
          %s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
          %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb
        )
        """,
        rows,
    )
    return len(rows)


def import_rapm(
    cursor: Any,
    item: MetricInput,
    player_ids: dict[str, int],
    team_ids: dict[str, int],
    identities: PlayerIdentityConfig,
) -> int:
    rows = []
    for player in item.players:
        player_id, team_id = resolve_player_and_team(
            player, "rapm", player_ids, team_ids, identities
        )
        rows.append(
            (
                item.run_id,
                player_id,
                team_id,
                player["games_played"],
                player["stint_minutes"],
                player["stint_possessions"],
                player["orapm"],
                player["drapm"],
                player["rapm"],
                "passed",
                "[]",
            )
        )
    cursor.execute("delete from player_rapm_metrics where run_id = %s", (item.run_id,))
    cursor.executemany(
        """
        insert into player_rapm_metrics (
          run_id, player_id, team_id, games_played, stint_minutes,
          stint_possessions, orapm, drapm, rapm,
          validation_status, validation_issues
        ) values (
          %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb
        )
        """,
        rows,
    )
    return len(rows)


def import_individual_ratings(
    cursor: Any,
    item: MetricInput,
    player_ids: dict[str, int],
    team_ids: dict[str, int],
    identities: PlayerIdentityConfig,
) -> int:
    rows = []
    for player in item.players:
        player_id, team_id = resolve_player_and_team(
            player,
            "individual_ratings",
            player_ids,
            team_ids,
            identities,
        )
        status = (
            "needs_review"
            if player.get("status") == "needs_review"
            else "passed"
        )
        rows.append(
            (
                item.run_id,
                player_id,
                team_id,
                player.get("team_codes") or [],
                player["games_played"],
                player["minutes"],
                player.get("offensive_rating"),
                player.get("defensive_rating"),
                player.get("floor_percent"),
                player.get("stop_percent"),
                player["individual_possessions"],
                player["defensive_possessions"],
                player["points_produced"],
                player["stops"],
                player["split_count"],
                player["combination_method"],
                status,
                json.dumps(player.get("issues") or [], separators=(",", ":")),
            )
        )
    cursor.execute(
        "delete from player_individual_ratings where run_id = %s",
        (item.run_id,),
    )
    cursor.executemany(
        """
        insert into player_individual_ratings (
          run_id, player_id, team_id, team_codes, games_played, minutes,
          offensive_rating, defensive_rating, floor_percent, stop_percent,
          individual_possessions, defensive_possessions, points_produced,
          stops, split_count, combination_method,
          validation_status, validation_issues
        ) values (
          %s, %s, %s, %s, %s, %s, %s, %s, %s,
          %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb
        )
        """,
        rows,
    )
    return len(rows)


def import_metrics(
    connection: Any,
    inputs: list[MetricInput],
    identities: PlayerIdentityConfig,
) -> dict[str, Any]:
    cursor = connection.cursor()
    season_year = inputs[0].season_year
    cursor.execute(
        """
        insert into seasons (season_year)
        values (%s)
        on conflict (season_year) do nothing
        """,
        (season_year,),
    )
    player_ids, team_ids = fetch_database_maps(cursor)
    if not player_ids:
        raise ValueError("Neon player identities are empty; import base data first")

    imported: dict[str, int] = {}
    for item in inputs:
        upsert_run(cursor, item)
        if item.metric_type == "bpm":
            count = import_bpm(cursor, item, player_ids, team_ids, identities)
        elif item.metric_type == "rapm":
            count = import_rapm(cursor, item, player_ids, team_ids, identities)
        else:
            count = import_individual_ratings(
                cursor, item, player_ids, team_ids, identities
            )
        if count != len(item.players):
            raise RuntimeError(
                f"Imported {count} {item.metric_type} rows; "
                f"expected {len(item.players)}"
            )
        cursor.execute(
            "update analytics_runs set is_active = true where run_id = %s",
            (item.run_id,),
        )
        imported[item.metric_type] = count

    connection.commit()
    cursor.execute(
        """
        select metric_type, record_count
        from analytics_runs
        where season_year = %s and is_active
        order by metric_type
        """,
        (season_year,),
    )
    active_runs = {metric: int(count) for metric, count in cursor.fetchall()}
    return {
        "status": "imported",
        "season_year": season_year,
        "rows": imported,
        "active_runs": active_runs,
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Idempotently import BPM, RAPM, and player ratings into Neon."
    )
    parser.add_argument("--bpm", type=Path, default=DEFAULT_BPM_PATH)
    parser.add_argument("--rapm", type=Path, default=DEFAULT_RAPM_PATH)
    parser.add_argument("--ratings", type=Path, required=True)
    parser.add_argument(
        "--player-identities",
        type=Path,
        default=DEFAULT_CONFIG_PATH,
    )
    parser.add_argument("--database-url-env", default="DATABASE_URL")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    try:
        inputs = [
            parse_metric_input("bpm", args.bpm),
            parse_metric_input("rapm", args.rapm),
            parse_metric_input("individual_ratings", args.ratings),
        ]
        validation = validate_inputs(inputs)
        identities = load_player_identity_config(args.player_identities)
    except ValueError as error:
        print(json.dumps({"status": "failed", "error": str(error)}, indent=2))
        return 1

    if args.dry_run:
        print(json.dumps(validation, ensure_ascii=False, indent=2))
        return 0

    database_url = os.environ.get(args.database_url_env)
    if not database_url:
        raise SystemExit(f"Environment variable {args.database_url_env} is not set.")
    try:
        import psycopg
    except ImportError as error:
        raise SystemExit(
            "Install requirements.txt before importing to Neon."
        ) from error

    try:
        with psycopg.connect(database_url) as connection:
            summary = import_metrics(connection, inputs, identities)
    except (RuntimeError, ValueError) as error:
        print(json.dumps({"status": "failed", "error": str(error)}, indent=2))
        return 1
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
