from __future__ import annotations

import unittest

from bpm.src.calculate_bpm import (
    calculate_bpm_components,
    calculate_vorp,
    estimate_team_possessions,
    share_while_on_court,
)


class BpmCalculationTest(unittest.TestCase):
    def test_possession_estimate_uses_standard_box_formula(self) -> None:
        possessions = estimate_team_possessions(
            {
                "fg_attempted": 70,
                "ft_attempted": 20,
                "offensive_rebounds": 10,
                "turnovers": 12,
            }
        )
        self.assertAlmostEqual(possessions, 80.8)

    def test_on_court_share_accounts_for_player_minutes(self) -> None:
        self.assertAlmostEqual(
            share_while_on_court(
                player_value=10,
                team_value=50,
                player_minutes=20,
                team_player_minutes=200,
            ),
            0.4,
        )

    def test_vorp_uses_fiba_season_denominator(self) -> None:
        self.assertAlmostEqual(calculate_vorp(6.0, 800.0, 20), 8.0)

    def test_offensive_coefficients_match_published_bpm_two(self) -> None:
        per_100 = {
            "three_pt_made": 0.0,
            "assists": 0.0,
            "turnovers": 1.0,
            "offensive_rebounds": 0.0,
            "defensive_rebounds": 0.0,
            "steals": 0.0,
            "blocks": 0.0,
            "personal_fouls": 0.0,
            "fg_attempted": 0.0,
            "ft_attempted": 0.0,
        }

        point_guard = calculate_bpm_components(per_100, 1.0, 3.0, 0.0)
        center = calculate_bpm_components(per_100, 5.0, 3.0, 0.0)

        self.assertAlmostEqual(point_guard["raw_obpm"], -0.579 - 1.698)
        self.assertAlmostEqual(center["raw_obpm"], -0.882)


if __name__ == "__main__":
    unittest.main()
