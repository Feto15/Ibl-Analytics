import "server-only";

import { sql } from "drizzle-orm";
import bpmDataRaw from "@/lib/impact-snapshots/bpm-season-2026.json";
import rapmDataRaw from "@/lib/impact-snapshots/rapm-season-2026.json";
import ratingsDataRaw from "@/lib/impact-snapshots/player-ratings-2026.json";
import identityDataRaw from "@/lib/impact-snapshots/player-identities-v1.json";
import { run } from "../client";
import { canonicalTeamIdExpression } from "../team-identity";
import { int, num, str } from "./helpers";

export type ImpactReliability = "low" | "medium" | "high";

export interface BpmPlayerData {
  playerName: string;
  teamCode: string;
  category: "local" | "import";
  gamesPlayed: number;
  totalMinutes: number;
  mpg: number;
  ppg: number;
  rpg: number;
  apg: number;
  estimatedPos: number;
  estimatedRole: number;
  bpm: number;
  obpm: number;
  dbpm: number;
  vorp: number;
  rawBpm: number;
  rawObpm: number;
  rawDbpm: number;
  rapm: number;
  orapm: number;
  drapm: number;
  stintMinutes: number;
  bpmPercentile: number;
  rapmPercentile: number | null;
  bpmReliability: ImpactReliability;
  rapmReliability: ImpactReliability | null;
}

export interface IndividualRatingData {
  playerName: string;
  normalizedName: string;
  teamCode: string;
  teamCodes: string[];
  category: "local" | "import";
  gamesPlayed: number;
  minutes: number;
  offensiveRating: number | null;
  defensiveRating: number | null;
  floorPercent: number | null;
  stopPercent: number | null;
  individualPossessions: number;
  defensivePossessions: number;
  reliability: ImpactReliability;
  status: "passed" | "needs_review";
  issues: string[];
}

export interface TeamFourFactors {
  teamId: number;
  teamCode: string;
  teamName: string;
  games: number;
  gamesIncluded: number;
  offense: {
    efgPercent: number;
    turnoverPercent: number;
    offensiveReboundPercent: number;
    freeThrowRate: number;
  };
  defense: {
    opponentEfgPercent: number;
    opponentTurnoverPercent: number;
    defensiveReboundPercent: number;
    opponentFreeThrowRate: number;
  };
}

export interface AdvancedBpmDataset {
  seasonYear: number;
  totalGamesProcessed: number;
  totalQualifiedPlayers: number;
  bpmMethodVersion: string;
  leagueOffensiveRating: number;
  rapmMethodVersion: string;
  rapmGamesAccepted: number;
  rapmGamesExcluded: number;
  rapmStints: number;
  rapmPlayersInRegression: number;
  rapmLeaderboardPlayers: number;
  rapmLambda: number;
  rapmPossessionExact: boolean;
  rapmExclusionReasons: Record<string, number>;
  players: BpmPlayerData[];
  teams: string[];
  fourFactors: TeamFourFactors[];
  ratingMethodVersion: string;
  ratingPlayers: number;
  ratingReviewPlayers: number;
  individualRatings: IndividualRatingData[];
}

function reliability(minutes: number): ImpactReliability {
  if (minutes < 200) return "low";
  if (minutes < 500) return "medium";
  return "high";
}

function normalizePlayerName(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\(c\)/gi, " ")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function percentile(values: number[], value: number): number {
  if (values.length <= 1) return 100;
  const below = values.filter((candidate) => candidate < value).length;
  const equal = values.filter((candidate) => candidate === value).length;
  return Math.round(((below + 0.5 * equal) / values.length) * 100);
}

export async function getAdvancedImpactData(): Promise<AdvancedBpmDataset> {
  const aliases = identityDataRaw.aliases as Record<string, string>;
  const foreignPlayerNames = new Set(identityDataRaw.foreign_player_names);
  const rapmByPlayer = new Map(
    rapmDataRaw.players.map((player) => [
      aliases[normalizePlayerName(player.player_name)]
        ?? normalizePlayerName(player.player_name),
      player,
    ]),
  );
  const bpmValues = bpmDataRaw.players.map((player) => player.bpm);
  const rapmValues = rapmDataRaw.players.map((player) => player.rapm);

  const players: BpmPlayerData[] = bpmDataRaw.players.map((player) => {
    const normalizedName = normalizePlayerName(player.player_name);
    const canonicalName = aliases[normalizedName] ?? normalizedName;
    const rapm = rapmByPlayer.get(canonicalName);
    return {
      playerName: player.player_name,
      teamCode: player.team_code,
      category: foreignPlayerNames.has(canonicalName) ? "import" : "local",
      gamesPlayed: player.games_played,
      totalMinutes: player.total_minutes,
      mpg: player.mpg,
      ppg: player.ppg,
      rpg: player.rpg,
      apg: player.apg,
      estimatedPos: player.estimated_pos,
      estimatedRole: player.estimated_role,
      bpm: player.bpm,
      obpm: player.obpm,
      dbpm: player.dbpm,
      vorp: player.vorp,
      rawBpm: player.raw_bpm,
      rawObpm: player.raw_obpm,
      rawDbpm: player.raw_dbpm,
      rapm: rapm?.rapm ?? 0,
      orapm: rapm?.orapm ?? 0,
      drapm: rapm?.drapm ?? 0,
      stintMinutes: rapm?.stint_minutes ?? 0,
      bpmPercentile: percentile(bpmValues, player.bpm),
      rapmPercentile: rapm ? percentile(rapmValues, rapm.rapm) : null,
      bpmReliability: reliability(player.total_minutes),
      rapmReliability: rapm ? reliability(rapm.stint_minutes) : null,
    };
  });

  const teams = Array.from(
    new Set(players.map((player) => player.teamCode).filter(Boolean)),
  ).sort();

  const individualRatings: IndividualRatingData[] = ratingsDataRaw.players.map(
    (player) => ({
      playerName: player.display_name,
      normalizedName: player.normalized_name,
      teamCode: player.team_code,
      teamCodes: player.team_codes,
      category: foreignPlayerNames.has(player.normalized_name) ? "import" : "local",
      gamesPlayed: player.games_played,
      minutes: player.minutes,
      offensiveRating: player.offensive_rating,
      defensiveRating: player.defensive_rating,
      floorPercent: player.floor_percent,
      stopPercent: player.stop_percent,
      individualPossessions: player.individual_possessions,
      defensivePossessions: player.defensive_possessions,
      reliability: reliability(player.minutes),
      status: player.status === "needs_review" ? "needs_review" : "passed",
      issues: player.issues,
    }),
  );

  const fourFactorRows = await run<{
    team_id: unknown;
    team_code: string;
    team_name: string | null;
    games: unknown;
    games_included: unknown;
    offense_efg_percent: unknown;
    offense_turnover_percent: unknown;
    offense_rebound_percent: unknown;
    offense_free_throw_rate: unknown;
    defense_efg_percent: unknown;
    defense_turnover_percent: unknown;
    defense_rebound_percent: unknown;
    defense_free_throw_rate: unknown;
  }[]>(sql`
    with team_games as (
      select
        g.game_id,
        ${canonicalTeamIdExpression(sql`tgs.team_id`, sql`g.season_year`)}::bigint as team_id,
        tgs.fg_made,
        tgs.fg_attempted,
        tgs.three_pt_made,
        tgs.ft_made,
        tgs.ft_attempted,
        tgs.offensive_rebounds,
        tgs.defensive_rebounds,
        tgs.turnovers,
        opp.fg_made as opponent_fg_made,
        opp.fg_attempted as opponent_fg_attempted,
        opp.three_pt_made as opponent_three_pt_made,
        opp.ft_made as opponent_ft_made,
        opp.ft_attempted as opponent_ft_attempted,
        opp.offensive_rebounds as opponent_offensive_rebounds,
        opp.defensive_rebounds as opponent_defensive_rebounds,
        opp.turnovers as opponent_turnovers
      from team_game_stats tgs
      join games g on g.game_id = tgs.game_id
      join team_game_stats opp
        on opp.game_id = tgs.game_id
       and opp.team_id <> tgs.team_id
      where g.season_year = ${bpmDataRaw.season_year}
    ),
    game_counts as (
      select team_id, count(*)::int as games
      from team_games
      group by team_id
    ),
    complete_games as (
      select *
      from team_games
      where fg_made is not null
        and fg_attempted is not null
        and three_pt_made is not null
        and ft_made is not null
        and ft_attempted is not null
        and offensive_rebounds is not null
        and defensive_rebounds is not null
        and turnovers is not null
        and opponent_fg_made is not null
        and opponent_fg_attempted is not null
        and opponent_three_pt_made is not null
        and opponent_ft_made is not null
        and opponent_ft_attempted is not null
        and opponent_offensive_rebounds is not null
        and opponent_defensive_rebounds is not null
        and opponent_turnovers is not null
    ),
    factors as (
      select
        team_id,
        count(*)::int as games_included,
        (
          100.0 * sum(fg_made + 0.5 * three_pt_made)
          / nullif(sum(fg_attempted), 0)
        )::float8 as offense_efg_percent,
        (
          100.0 * sum(turnovers)
          / nullif(sum(fg_attempted + 0.44 * ft_attempted + turnovers), 0)
        )::float8 as offense_turnover_percent,
        (
          100.0 * sum(offensive_rebounds)
          / nullif(sum(offensive_rebounds + opponent_defensive_rebounds), 0)
        )::float8 as offense_rebound_percent,
        (
          100.0 * sum(ft_made)
          / nullif(sum(fg_attempted), 0)
        )::float8 as offense_free_throw_rate,
        (
          100.0 * sum(opponent_fg_made + 0.5 * opponent_three_pt_made)
          / nullif(sum(opponent_fg_attempted), 0)
        )::float8 as defense_efg_percent,
        (
          100.0 * sum(opponent_turnovers)
          / nullif(sum(opponent_fg_attempted + 0.44 * opponent_ft_attempted + opponent_turnovers), 0)
        )::float8 as defense_turnover_percent,
        (
          100.0 * sum(defensive_rebounds)
          / nullif(sum(defensive_rebounds + opponent_offensive_rebounds), 0)
        )::float8 as defense_rebound_percent,
        (
          100.0 * sum(opponent_ft_made)
          / nullif(sum(opponent_fg_attempted), 0)
        )::float8 as defense_free_throw_rate
      from complete_games
      group by team_id
    )
    select
      t.team_id::int as team_id,
      t.code as team_code,
      t.name as team_name,
      gc.games,
      f.games_included,
      f.offense_efg_percent,
      f.offense_turnover_percent,
      f.offense_rebound_percent,
      f.offense_free_throw_rate,
      f.defense_efg_percent,
      f.defense_turnover_percent,
      f.defense_rebound_percent,
      f.defense_free_throw_rate
    from factors f
    join game_counts gc on gc.team_id = f.team_id
    join teams t on t.team_id = f.team_id
    order by t.code
  `);

  const fourFactors: TeamFourFactors[] = fourFactorRows.map((row) => ({
    teamId: int(row.team_id) ?? 0,
    teamCode: row.team_code,
    teamName: str(row.team_name) ?? row.team_code,
    games: int(row.games) ?? 0,
    gamesIncluded: int(row.games_included) ?? 0,
    offense: {
      efgPercent: num(row.offense_efg_percent) ?? 0,
      turnoverPercent: num(row.offense_turnover_percent) ?? 0,
      offensiveReboundPercent: num(row.offense_rebound_percent) ?? 0,
      freeThrowRate: num(row.offense_free_throw_rate) ?? 0,
    },
    defense: {
      opponentEfgPercent: num(row.defense_efg_percent) ?? 0,
      opponentTurnoverPercent: num(row.defense_turnover_percent) ?? 0,
      defensiveReboundPercent: num(row.defense_rebound_percent) ?? 0,
      opponentFreeThrowRate: num(row.defense_free_throw_rate) ?? 0,
    },
  }));

  return {
    seasonYear: bpmDataRaw.season_year,
    totalGamesProcessed: bpmDataRaw.total_games_processed,
    totalQualifiedPlayers: bpmDataRaw.total_qualified_players,
    bpmMethodVersion: bpmDataRaw.method_version,
    leagueOffensiveRating: bpmDataRaw.quality.league_offensive_rating,
    rapmMethodVersion: rapmDataRaw.method_version,
    rapmGamesAccepted: rapmDataRaw.quality.games_accepted,
    rapmGamesExcluded: rapmDataRaw.quality.games_excluded,
    rapmStints: rapmDataRaw.total_stints_constructed,
    rapmPlayersInRegression: rapmDataRaw.quality.players_in_regression,
    rapmLeaderboardPlayers: rapmDataRaw.total_qualified_players,
    rapmLambda: rapmDataRaw.quality.selected_ridge_lambda,
    rapmPossessionExact: rapmDataRaw.quality.possession_exact,
    rapmExclusionReasons: rapmDataRaw.quality.exclusion_reason_counts,
    players,
    teams,
    fourFactors,
    ratingMethodVersion: ratingsDataRaw.formula_version,
    ratingPlayers: ratingsDataRaw.summary.players,
    ratingReviewPlayers:
      ratingsDataRaw.summary.player_validation_statuses.needs_review,
    individualRatings,
  };
}
