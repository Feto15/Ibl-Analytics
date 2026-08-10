from __future__ import annotations

import math
from typing import Any


FREE_THROW_POSSESSION_WEIGHT = 0.4
OFFENSIVE_REBOUND_MISS_WEIGHT = 1.07
FORMULA_VERSION = "dean-oliver-individual-ratings-v1"


def value(stats: dict[str, Any], key: str) -> float:
    raw = stats.get(key)
    if raw is None:
        return 0.0
    return float(raw)


def safe_divide(numerator: float, denominator: float) -> float:
    if math.isclose(denominator, 0.0, abs_tol=1e-12):
        return 0.0
    return numerator / denominator


def free_throw_scoring_possessions(stats: dict[str, Any]) -> float:
    attempts = value(stats, "ft_attempted")
    if attempts <= 0:
        return 0.0
    miss_rate = 1.0 - safe_divide(value(stats, "ft_made"), attempts)
    return (1.0 - miss_rate**2) * FREE_THROW_POSSESSION_WEIGHT * attempts


def offensive_rebound_percentage(
    team: dict[str, Any], opponent: dict[str, Any]
) -> float:
    offensive_rebounds = value(team, "offensive_rebounds")
    return safe_divide(
        offensive_rebounds,
        offensive_rebounds + value(opponent, "defensive_rebounds"),
    )


def team_possessions(
    team: dict[str, Any], opponent: dict[str, Any]
) -> float:
    """Basketball Reference's stable two-team possession estimate."""

    def possession_component(
        offense: dict[str, Any], defense: dict[str, Any]
    ) -> float:
        field_goal_attempts = value(offense, "fg_attempted")
        missed_field_goals = field_goal_attempts - value(
            offense, "fg_made"
        )
        rebound_rate = offensive_rebound_percentage(offense, defense)
        return (
            field_goal_attempts
            + FREE_THROW_POSSESSION_WEIGHT
            * value(offense, "ft_attempted")
            - OFFENSIVE_REBOUND_MISS_WEIGHT
            * rebound_rate
            * missed_field_goals
            + value(offense, "turnovers")
        )

    return (
        possession_component(team, opponent)
        + possession_component(opponent, team)
    ) / 2.0


def calculate_offensive_rating(
    player: dict[str, Any],
    team: dict[str, Any],
    opponent: dict[str, Any],
) -> dict[str, float | None]:
    player_minutes = value(player, "minutes")
    team_minutes = value(team, "minutes")
    if player_minutes <= 0 or team_minutes <= 0:
        raise ValueError("player and team minutes must be positive")

    player_fgm = value(player, "fg_made")
    player_fga = value(player, "fg_attempted")
    player_ftm = value(player, "ft_made")
    player_fta = value(player, "ft_attempted")
    player_points = value(player, "points")
    player_assists = value(player, "assists")
    player_orb = value(player, "offensive_rebounds")

    team_fgm = value(team, "fg_made")
    team_fga = value(team, "fg_attempted")
    team_ftm = value(team, "ft_made")
    team_fta = value(team, "ft_attempted")
    team_points = value(team, "points")
    team_assists = value(team, "assists")
    team_orb = value(team, "offensive_rebounds")
    team_turnovers = value(team, "turnovers")

    player_share = safe_divide(player_minutes, team_minutes / 5.0)
    assisted_field_goal_share = safe_divide(
        player_points - player_ftm, 2.0 * player_fga
    )
    qast_first = player_share * 1.14 * safe_divide(
        team_assists - player_assists, team_fgm
    )
    qast_second = safe_divide(
        safe_divide(team_assists, team_minutes) * player_minutes * 5.0
        - player_assists,
        safe_divide(team_fgm, team_minutes) * player_minutes * 5.0
        - player_fgm,
    ) * (1.0 - player_share)
    qast = qast_first + qast_second

    field_goal_part = player_fgm * (
        1.0 - 0.5 * assisted_field_goal_share * qast
    )
    assist_part = (
        0.5
        * safe_divide(
            (team_points - team_ftm) - (player_points - player_ftm),
            2.0 * (team_fga - player_fga),
        )
        * player_assists
    )
    free_throw_part = free_throw_scoring_possessions(player)

    team_scoring_possessions = (
        team_fgm + free_throw_scoring_possessions(team)
    )
    team_orb_percent = offensive_rebound_percentage(team, opponent)
    team_play_percent = safe_divide(
        team_scoring_possessions,
        team_fga
        + FREE_THROW_POSSESSION_WEIGHT * team_fta
        + team_turnovers,
    )
    team_orb_weight = safe_divide(
        (1.0 - team_orb_percent) * team_play_percent,
        (1.0 - team_orb_percent) * team_play_percent
        + team_orb_percent * (1.0 - team_play_percent),
    )
    orb_part = player_orb * team_orb_weight * team_play_percent
    orb_adjustment = (
        1.0
        - safe_divide(team_orb, team_scoring_possessions)
        * team_orb_weight
        * team_play_percent
    )
    scoring_possessions = (
        field_goal_part + assist_part + free_throw_part
    ) * orb_adjustment + orb_part

    missed_field_goal_possessions = (player_fga - player_fgm) * (
        1.0 - OFFENSIVE_REBOUND_MISS_WEIGHT * team_orb_percent
    )
    missed_free_throw_possessions = (
        (1.0 - safe_divide(player_ftm, player_fta)) ** 2
        * FREE_THROW_POSSESSION_WEIGHT
        * player_fta
        if player_fta > 0
        else 0.0
    )
    total_possessions = (
        scoring_possessions
        + missed_field_goal_possessions
        + missed_free_throw_possessions
        + value(player, "turnovers")
    )

    points_produced_fg_part = (
        2.0
        * (player_fgm + 0.5 * value(player, "three_pt_made"))
        * (1.0 - 0.5 * assisted_field_goal_share * qast)
    )
    points_produced_ast_part = (
        2.0
        * safe_divide(
            team_fgm
            - player_fgm
            + 0.5
            * (value(team, "three_pt_made") - value(player, "three_pt_made")),
            team_fgm - player_fgm,
        )
        * 0.5
        * safe_divide(
            (team_points - team_ftm) - (player_points - player_ftm),
            2.0 * (team_fga - player_fga),
        )
        * player_assists
    )
    points_produced_orb_part = (
        player_orb
        * team_orb_weight
        * team_play_percent
        * safe_divide(team_points, team_scoring_possessions)
    )
    points_produced = (
        points_produced_fg_part + points_produced_ast_part + player_ftm
    ) * orb_adjustment + points_produced_orb_part

    return {
        "offensive_rating": (
            100.0 * points_produced / total_possessions
            if total_possessions > 0
            else None
        ),
        "floor_percent": (
            100.0 * scoring_possessions / total_possessions
            if total_possessions > 0
            else None
        ),
        "individual_possessions": total_possessions,
        "scoring_possessions": scoring_possessions,
        "points_produced": points_produced,
        "qast": qast,
    }


def calculate_defensive_rating(
    player: dict[str, Any],
    team: dict[str, Any],
    opponent: dict[str, Any],
) -> dict[str, float | None]:
    player_minutes = value(player, "minutes")
    team_minutes = value(team, "minutes")
    opponent_minutes = value(opponent, "minutes")
    if player_minutes <= 0 or team_minutes <= 0 or opponent_minutes <= 0:
        raise ValueError("player, team, and opponent minutes must be positive")

    opponent_orb_percent = offensive_rebound_percentage(opponent, team)
    defensive_field_goal_percent = safe_divide(
        value(opponent, "fg_made"), value(opponent, "fg_attempted")
    )
    forced_miss_weight = safe_divide(
        defensive_field_goal_percent * (1.0 - opponent_orb_percent),
        defensive_field_goal_percent * (1.0 - opponent_orb_percent)
        + (1.0 - defensive_field_goal_percent) * opponent_orb_percent,
    )

    stops_one = (
        value(player, "steals")
        + value(player, "blocks")
        * forced_miss_weight
        * (
            1.0
            - OFFENSIVE_REBOUND_MISS_WEIGHT * opponent_orb_percent
        )
        + value(player, "defensive_rebounds")
        * (1.0 - forced_miss_weight)
    )
    opponent_ft_attempts = value(opponent, "ft_attempted")
    opponent_ft_miss_rate = (
        1.0
        - safe_divide(value(opponent, "ft_made"), opponent_ft_attempts)
        if opponent_ft_attempts > 0
        else 0.0
    )
    stops_two = (
        (
            safe_divide(
                value(opponent, "fg_attempted")
                - value(opponent, "fg_made")
                - value(team, "blocks"),
                team_minutes,
            )
            * forced_miss_weight
            * (
                1.0
                - OFFENSIVE_REBOUND_MISS_WEIGHT * opponent_orb_percent
            )
            + safe_divide(
                value(opponent, "turnovers") - value(team, "steals"),
                team_minutes,
            )
        )
        * player_minutes
        + safe_divide(
            value(player, "personal_fouls"),
            value(team, "personal_fouls"),
        )
        * FREE_THROW_POSSESSION_WEIGHT
        * opponent_ft_attempts
        * opponent_ft_miss_rate**2
    )
    stops = stops_one + stops_two

    possessions = team_possessions(team, opponent)
    defensive_possessions = safe_divide(
        possessions * player_minutes, opponent_minutes
    )
    stop_percent = safe_divide(stops, defensive_possessions)
    team_defensive_rating = (
        100.0 * safe_divide(value(opponent, "points"), possessions)
        if possessions > 0
        else None
    )
    defensive_points_per_scoring_possession = safe_divide(
        value(opponent, "points"),
        value(opponent, "fg_made")
        + free_throw_scoring_possessions(opponent),
    )
    defensive_rating = (
        team_defensive_rating
        + 0.2
        * (
            100.0
            * defensive_points_per_scoring_possession
            * (1.0 - stop_percent)
            - team_defensive_rating
        )
        if team_defensive_rating is not None
        else None
    )

    return {
        "defensive_rating": defensive_rating,
        "team_defensive_rating": team_defensive_rating,
        "defensive_possessions": defensive_possessions,
        "stops": stops,
        "stop_percent": 100.0 * stop_percent,
        "forced_miss_weight": forced_miss_weight,
    }


def calculate_individual_ratings(
    player: dict[str, Any],
    team: dict[str, Any],
    opponent: dict[str, Any],
) -> dict[str, float | str | None]:
    offense = calculate_offensive_rating(player, team, opponent)
    defense = calculate_defensive_rating(player, team, opponent)
    return {
        "formula_version": FORMULA_VERSION,
        **offense,
        **defense,
    }
