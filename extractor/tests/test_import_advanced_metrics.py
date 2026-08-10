import json
import tempfile
import unittest
from pathlib import Path

from import_advanced_metrics import (
    build_run_id,
    parse_metric_input,
    validate_inputs,
)


class AdvancedMetricImportTest(unittest.TestCase):
    def write_payload(
        self,
        directory: Path,
        metric_type: str,
        players: list[dict],
    ) -> Path:
        version_key = (
            "formula_version"
            if metric_type == "individual_ratings"
            else "method_version"
        )
        payload = {
            "season_year": 2026,
            version_key: f"{metric_type}-v1",
            "players": players,
        }
        path = directory / f"{metric_type}.json"
        path.write_text(json.dumps(payload), encoding="utf-8")
        return path

    def test_run_id_is_deterministic_and_versioned(self):
        first = build_run_id(2026, "bpm", "bpm-v2", "a" * 64)
        second = build_run_id(2026, "bpm", "bpm-v2", "a" * 64)
        changed = build_run_id(2026, "bpm", "bpm-v3", "a" * 64)
        self.assertEqual(first, second)
        self.assertNotEqual(first, changed)
        self.assertTrue(first.startswith("2026:bpm:bpm-v2:"))

    def test_validate_requires_same_season_and_unique_players(self):
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary)
            bpm = parse_metric_input(
                "bpm",
                self.write_payload(
                    directory,
                    "bpm",
                    [{"player_name": "Player One"}],
                ),
            )
            rapm = parse_metric_input(
                "rapm",
                self.write_payload(
                    directory,
                    "rapm",
                    [{"player_name": "Player One"}],
                ),
            )
            ratings = parse_metric_input(
                "individual_ratings",
                self.write_payload(
                    directory,
                    "individual_ratings",
                    [{"normalized_name": "player one"}],
                ),
            )
            summary = validate_inputs([bpm, rapm, ratings])
            self.assertEqual(summary["status"], "passed")
            self.assertEqual(summary["season_year"], 2026)

            duplicate_path = self.write_payload(
                directory,
                "bpm",
                [
                    {"player_name": "Player One"},
                    {"player_name": "Player One"},
                ],
            )
            duplicate = parse_metric_input("bpm", duplicate_path)
            with self.assertRaisesRegex(ValueError, "duplicate player names"):
                validate_inputs([duplicate, rapm, ratings])

    def test_invalid_json_is_rejected(self):
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / "bad.json"
            path.write_text("not-json", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "not valid JSON"):
                parse_metric_input("bpm", path)


if __name__ == "__main__":
    unittest.main()
