import unittest

from ibl_extract.ratings import (
    calculate_defensive_rating,
    calculate_individual_ratings,
    calculate_offensive_rating,
    team_possessions,
)


def box_stats(**overrides):
    stats = {
        "minutes": 200.0,
        "points": 20.0,
        "fg_made": 10.0,
        "fg_attempted": 20.0,
        "three_pt_made": 0.0,
        "ft_made": 0.0,
        "ft_attempted": 0.0,
        "offensive_rebounds": 0.0,
        "defensive_rebounds": 10.0,
        "assists": 0.0,
        "turnovers": 0.0,
        "steals": 0.0,
        "blocks": 0.0,
        "personal_fouls": 0.0,
    }
    stats.update(overrides)
    return stats


def player_stats(**overrides):
    stats = {
        "minutes": 40.0,
        "points": 20.0,
        "fg_made": 10.0,
        "fg_attempted": 20.0,
        "three_pt_made": 0.0,
        "ft_made": 0.0,
        "ft_attempted": 0.0,
        "offensive_rebounds": 0.0,
        "defensive_rebounds": 0.0,
        "assists": 0.0,
        "turnovers": 0.0,
        "steals": 0.0,
        "blocks": 0.0,
        "personal_fouls": 0.0,
    }
    stats.update(overrides)
    return stats


class IndividualRatingsTest(unittest.TestCase):
    def test_team_possessions_uses_two_team_oliver_estimate(self):
        team = box_stats(
            fg_made=30,
            fg_attempted=70,
            ft_attempted=20,
            offensive_rebounds=10,
            defensive_rebounds=25,
            turnovers=12,
        )
        opponent = box_stats(
            fg_made=28,
            fg_attempted=68,
            ft_attempted=15,
            offensive_rebounds=8,
            defensive_rebounds=30,
            turnovers=14,
        )

        team_component = 70 + 0.4 * 20 - 1.07 * (10 / 40) * 40 + 12
        opponent_component = 68 + 0.4 * 15 - 1.07 * (8 / 33) * 40 + 14
        expected = (team_component + opponent_component) / 2

        self.assertAlmostEqual(team_possessions(team, opponent), expected)

    def test_simple_unassisted_offense_has_expected_rating(self):
        team = box_stats()
        opponent = box_stats()
        player = player_stats()

        result = calculate_offensive_rating(player, team, opponent)

        self.assertAlmostEqual(result["individual_possessions"], 20.0)
        self.assertAlmostEqual(result["scoring_possessions"], 10.0)
        self.assertAlmostEqual(result["points_produced"], 20.0)
        self.assertAlmostEqual(result["offensive_rating"], 100.0)
        self.assertAlmostEqual(result["floor_percent"], 50.0)

    def test_zero_usage_player_has_no_offensive_rating(self):
        result = calculate_offensive_rating(
            player_stats(
                points=0,
                fg_made=0,
                fg_attempted=0,
                ft_made=0,
                ft_attempted=0,
                turnovers=0,
            ),
            box_stats(),
            box_stats(),
        )

        self.assertIsNone(result["offensive_rating"])
        self.assertEqual(result["individual_possessions"], 0.0)

    def test_uncredited_stops_anchor_player_to_team_defense(self):
        result = calculate_defensive_rating(
            player_stats(points=0, fg_made=0, fg_attempted=0),
            box_stats(),
            box_stats(),
        )

        self.assertAlmostEqual(result["team_defensive_rating"], 100.0)
        self.assertAlmostEqual(result["stop_percent"], 50.0)
        self.assertAlmostEqual(result["defensive_rating"], 100.0)

    def test_recorded_steal_improves_defensive_rating(self):
        team = box_stats(steals=1)
        opponent = box_stats(turnovers=1)
        baseline = calculate_defensive_rating(
            player_stats(points=0, fg_made=0, fg_attempted=0),
            team,
            opponent,
        )
        with_steal = calculate_defensive_rating(
            player_stats(
                points=0,
                fg_made=0,
                fg_attempted=0,
                steals=1,
            ),
            team,
            opponent,
        )

        self.assertLess(
            with_steal["defensive_rating"], baseline["defensive_rating"]
        )
        self.assertGreater(with_steal["stop_percent"], baseline["stop_percent"])

    def test_combined_result_exposes_formula_version(self):
        result = calculate_individual_ratings(
            player_stats(), box_stats(), box_stats()
        )

        self.assertEqual(
            result["formula_version"], "dean-oliver-individual-ratings-v1"
        )


if __name__ == "__main__":
    unittest.main()
