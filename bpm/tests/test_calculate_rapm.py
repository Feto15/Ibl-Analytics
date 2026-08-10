from __future__ import annotations

import unittest

from bpm.src.calculate_rapm import (
    assign_scores_to_intervals,
    build_rotation_overlay,
    elapsed_game_seconds,
    group_reports_by_game,
    rotation_coverage_reason,
)


class RapmReportGroupingTest(unittest.TestCase):
    def test_labels_missing_overtime_rotation_as_incomplete_input(self) -> None:
        game = {"period_scores": [{"period_no": number} for number in range(1, 6)]}
        rotation_report = {
            "rotation_stints": [
                {"end_period": 4, "end_clock": "00:00"},
            ]
        }

        self.assertEqual(
            rotation_coverage_reason(game, rotation_report),
            "rotation_ot_missing",
        )

    def test_prefers_parsed_pbp_over_duplicate_filename_variant(self) -> None:
        game_key = "2026:w7:g50:BHB:DUB"
        parsed = {
            "report_type": "play_by_play",
            "parse_status": "parsed",
            "source_filename": "Play by Play BHB vs DUB 18 February (1).pdf",
            "source_sha256": "parsed-report",
            "game": {"source_game_key": game_key},
            "play_by_play_events": [{"event_index": index} for index in range(576)],
        }
        duplicate = {
            "report_type": "play_by_play",
            "parse_status": "duplicate",
            "source_filename": "Play by Play BHB vs DUB 18 February.pdf",
            "source_sha256": "duplicate-report",
            "game": {"source_game_key": game_key},
            "play_by_play_events": [],
        }

        grouped = group_reports_by_game([parsed, duplicate])

        self.assertIs(grouped[game_key]["play_by_play"], parsed)

    def test_structured_rotation_overlay_keeps_five_real_players_per_team(self) -> None:
        def players(prefix: str) -> list[dict[str, str]]:
            return [{"normalized_name": f"{prefix} Player {number}"} for number in range(1, 6)]

        report = {
            "rotation_stints": [
                {
                    "team_code": "HOM",
                    "start_period": 1,
                    "start_clock": "10:00",
                    "end_period": 1,
                    "end_clock": "05:00",
                    "players": players("Home"),
                },
                {
                    "team_code": "HOM",
                    "start_period": 1,
                    "start_clock": "05:00",
                    "end_period": 1,
                    "end_clock": "00:00",
                    "players": players("Home"),
                },
                {
                    "team_code": "AWY",
                    "start_period": 1,
                    "start_clock": "10:00",
                    "end_period": 1,
                    "end_clock": "00:00",
                    "players": players("Away"),
                },
            ]
        }
        roster = {
            **{f"home player {number}": "HOM" for number in range(1, 6)},
            **{f"away player {number}": "AWY" for number in range(1, 6)},
        }

        intervals, diagnostics = build_rotation_overlay(report, "HOM", "AWY", roster)
        score_assignment = assign_scores_to_intervals(
            intervals,
            [
                {
                    "elapsed": elapsed_game_seconds(1, "07:00"),
                    "event_index": 1,
                    "home_points": 2,
                    "away_points": 0,
                },
                {
                    "elapsed": elapsed_game_seconds(1, "02:00"),
                    "event_index": 2,
                    "home_points": 0,
                    "away_points": 3,
                },
            ],
        )

        self.assertEqual(diagnostics, {})
        self.assertEqual(len(intervals), 2)
        self.assertTrue(all(len(interval["home_on"]) == 5 for interval in intervals))
        self.assertTrue(all(len(interval["away_on"]) == 5 for interval in intervals))
        self.assertEqual(score_assignment["unassigned_home_points"], 0)
        self.assertEqual(score_assignment["unassigned_away_points"], 0)
        self.assertEqual(intervals[0]["home_pts"], 2)
        self.assertEqual(intervals[1]["away_pts"], 3)

    def test_score_after_same_clock_substitution_uses_new_lineup(self) -> None:
        intervals = [
            {
                "start": 0,
                "end": 300,
                "home_pts": 0,
                "away_pts": 0,
            },
            {
                "start": 300,
                "end": 600,
                "home_pts": 0,
                "away_pts": 0,
            },
        ]

        assignment = assign_scores_to_intervals(
            intervals,
            [
                {
                    "elapsed": 300,
                    "event_index": 9,
                    "home_points": 2,
                    "away_points": 0,
                },
                {
                    "elapsed": 300,
                    "event_index": 13,
                    "home_points": 0,
                    "away_points": 3,
                },
            ],
            {300: (10, 12)},
        )

        self.assertEqual(assignment["unassigned_home_points"], 0)
        self.assertEqual(intervals[0]["home_pts"], 2)
        self.assertEqual(intervals[0]["away_pts"], 0)
        self.assertEqual(intervals[1]["away_pts"], 3)


if __name__ == "__main__":
    unittest.main()
