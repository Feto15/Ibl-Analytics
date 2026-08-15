import "server-only";

import { sql } from "drizzle-orm";
import { DataError, run } from "../client";
import { canonicalTeamIdExpression } from "../team-identity";
import { bool, int, num, str } from "./helpers";
import type { SeasonOption } from "../types";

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

interface AnalyticsRunRow extends Record<string, unknown> {
  season_year: unknown;
  metric_type: string;
  method_version: string;
  record_count: unknown;
  quality: unknown;
}

interface BpmRow extends Record<string, unknown> {
  player_id: unknown;
  player_name: string;
  category: string;
  team_code: string | null;
  games_played: unknown;
  total_minutes: unknown;
  mpg: unknown;
  ppg: unknown;
  rpg: unknown;
  apg: unknown;
  estimated_position: unknown;
  estimated_role: unknown;
  bpm: unknown;
  obpm: unknown;
  dbpm: unknown;
  vorp: unknown;
  raw_bpm: unknown;
  raw_obpm: unknown;
  raw_dbpm: unknown;
}

interface RapmRow extends Record<string, unknown> {
  player_id: unknown;
  games_played: unknown;
  stint_minutes: unknown;
  stint_possessions: unknown;
  orapm: unknown;
  drapm: unknown;
  rapm: unknown;
}

interface RatingRow extends Record<string, unknown> {
  player_id: unknown;
  player_name: string;
  normalized_name: string;
  category: string;
  team_code: string | null;
  team_codes: unknown;
  games_played: unknown;
  minutes: unknown;
  offensive_rating: unknown;
  defensive_rating: unknown;
  floor_percent: unknown;
  stop_percent: unknown;
  individual_possessions: unknown;
  defensive_possessions: unknown;
  validation_status: string;
  validation_issues: unknown;
}

function reliability(minutes: number): ImpactReliability {
  if (minutes < 200) return "low";
  if (minutes < 500) return "medium";
  return "high";
}

function percentile(values: number[], value: number): number {
  if (values.length <= 1) return 100;
  const below = values.filter((candidate) => candidate < value).length;
  const equal = values.filter((candidate) => candidate === value).length;
  return Math.round(((below + 0.5 * equal) / values.length) * 100);
}

function jsonRecord(value: unknown): Record<string, unknown> {
  if (typeof value === "string") {
    try {
      return jsonRecord(JSON.parse(value));
    } catch {
      return {};
    }
  }
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function stringArray(value: unknown): string[] {
  if (typeof value === "string") {
    try {
      return stringArray(JSON.parse(value));
    } catch {
      return [];
    }
  }
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function numericRecord(value: unknown): Record<string, number> {
  return Object.fromEntries(
    Object.entries(jsonRecord(value))
      .map(([key, candidate]) => [key, num(candidate)])
      .filter((entry): entry is [string, number] => entry[1] !== null)
  );
}

export async function getAdvancedSeasons(): Promise<SeasonOption[]> {
  const rows = await run<{
    season_year: unknown;
    competition_name: string;
  }[]>(sql`
    select ar.season_year::int as season_year, s.competition_name
    from analytics_runs ar
    join seasons s on s.season_year = ar.season_year
    where ar.is_active
      and ar.metric_type in ('bpm', 'rapm', 'individual_ratings')
    group by ar.season_year, s.competition_name
    having count(distinct ar.metric_type) = 3
    order by ar.season_year desc
  `);

  return rows.map((row) => ({
    seasonYear: int(row.season_year) ?? 0,
    competitionName: row.competition_name,
  }));
}

export async function getAdvancedImpactData(
  requestedSeason?: number
): Promise<AdvancedBpmDataset> {
  const runRows = await run<AnalyticsRunRow[]>(sql`
    with complete_seasons as (
      select season_year
      from analytics_runs
      where is_active
        and metric_type in ('bpm', 'rapm', 'individual_ratings')
      group by season_year
      having count(distinct metric_type) = 3
    )
    select season_year, metric_type, method_version, record_count, quality
    from analytics_runs
    where is_active
      and season_year = (
        select season_year
        from complete_seasons
        ${requestedSeason ? sql`where season_year = ${requestedSeason}` : sql``}
        order by season_year desc
        limit 1
      )
      and metric_type in ('bpm', 'rapm', 'individual_ratings')
  `);
  if (runRows.length !== 3) {
    throw new DataError(
      "Advanced metrics belum memiliki satu musim dengan run BPM, RAPM, dan Individual Ratings yang aktif."
    );
  }

  const seasonYear = int(runRows[0]?.season_year);
  if (seasonYear === null) {
    throw new DataError("Musim Advanced metrics tidak valid.");
  }
  const runsByType = new Map(runRows.map((row) => [row.metric_type, row]));
  const bpmRun = runsByType.get("bpm");
  const rapmRun = runsByType.get("rapm");
  const ratingRun = runsByType.get("individual_ratings");
  if (!bpmRun || !rapmRun || !ratingRun) {
    throw new DataError("Run Advanced metrics aktif tidak lengkap.");
  }

  const [bpmRows, rapmRows, ratingRows] = await Promise.all([
    run<BpmRow[]>(sql`
      select
        bm.player_id::int as player_id,
        coalesce(pi.display_name, p.display_name) as player_name,
        coalesce(pi.category, 'local') as category,
        t.code as team_code,
        bm.games_played,
        bm.total_minutes,
        bm.mpg,
        bm.ppg,
        bm.rpg,
        bm.apg,
        bm.estimated_position,
        bm.estimated_role,
        bm.bpm,
        bm.obpm,
        bm.dbpm,
        bm.vorp,
        bm.raw_bpm,
        bm.raw_obpm,
        bm.raw_dbpm
      from player_bpm_metrics bm
      join analytics_runs ar on ar.run_id = bm.run_id
      join players p on p.player_id = bm.player_id
      left join player_identities pi on pi.canonical_player_id = bm.player_id
      left join teams t on t.team_id = bm.team_id
      where ar.season_year = ${seasonYear}
        and ar.metric_type = 'bpm'
        and ar.is_active
      order by bm.bpm desc
    `),
    run<RapmRow[]>(sql`
      select
        rm.player_id::int as player_id,
        rm.games_played,
        rm.stint_minutes,
        rm.stint_possessions,
        rm.orapm,
        rm.drapm,
        rm.rapm
      from player_rapm_metrics rm
      join analytics_runs ar on ar.run_id = rm.run_id
      where ar.season_year = ${seasonYear}
        and ar.metric_type = 'rapm'
        and ar.is_active
      order by rm.rapm desc
    `),
    run<RatingRow[]>(sql`
      select
        ir.player_id::int as player_id,
        coalesce(pi.display_name, p.display_name) as player_name,
        coalesce(pi.canonical_normalized_name, p.normalized_name) as normalized_name,
        coalesce(pi.category, 'local') as category,
        t.code as team_code,
        ir.team_codes,
        ir.games_played,
        ir.minutes,
        ir.offensive_rating,
        ir.defensive_rating,
        ir.floor_percent,
        ir.stop_percent,
        ir.individual_possessions,
        ir.defensive_possessions,
        ir.validation_status,
        ir.validation_issues
      from player_individual_ratings ir
      join analytics_runs ar on ar.run_id = ir.run_id
      join players p on p.player_id = ir.player_id
      left join player_identities pi on pi.canonical_player_id = ir.player_id
      left join teams t on t.team_id = ir.team_id
      where ar.season_year = ${seasonYear}
        and ar.metric_type = 'individual_ratings'
        and ar.is_active
      order by ir.offensive_rating desc nulls last
    `),
  ]);

  const rapmByPlayer = new Map(
    rapmRows.map((row) => [int(row.player_id) ?? 0, row])
  );
  const bpmValues = bpmRows.map((row) => num(row.bpm) ?? 0);
  const rapmValues = rapmRows.map((row) => num(row.rapm) ?? 0);

  const players: BpmPlayerData[] = bpmRows.map((player) => {
    const playerId = int(player.player_id) ?? 0;
    const rapm = rapmByPlayer.get(playerId);
    const bpm = num(player.bpm) ?? 0;
    const rapmValue = rapm ? num(rapm.rapm) ?? 0 : 0;
    const totalMinutes = num(player.total_minutes) ?? 0;
    const stintMinutes = rapm ? num(rapm.stint_minutes) ?? 0 : 0;
    return {
      playerName: player.player_name,
      teamCode: str(player.team_code) ?? "IBL",
      category: player.category === "import" ? "import" : "local",
      gamesPlayed: int(player.games_played) ?? 0,
      totalMinutes,
      mpg: num(player.mpg) ?? 0,
      ppg: num(player.ppg) ?? 0,
      rpg: num(player.rpg) ?? 0,
      apg: num(player.apg) ?? 0,
      estimatedPos: num(player.estimated_position) ?? 3,
      estimatedRole: num(player.estimated_role) ?? 3,
      bpm,
      obpm: num(player.obpm) ?? 0,
      dbpm: num(player.dbpm) ?? 0,
      vorp: num(player.vorp) ?? 0,
      rawBpm: num(player.raw_bpm) ?? 0,
      rawObpm: num(player.raw_obpm) ?? 0,
      rawDbpm: num(player.raw_dbpm) ?? 0,
      rapm: rapmValue,
      orapm: rapm ? num(rapm.orapm) ?? 0 : 0,
      drapm: rapm ? num(rapm.drapm) ?? 0 : 0,
      stintMinutes,
      bpmPercentile: percentile(bpmValues, bpm),
      rapmPercentile: rapm ? percentile(rapmValues, rapmValue) : null,
      bpmReliability: reliability(totalMinutes),
      rapmReliability: rapm ? reliability(stintMinutes) : null,
    };
  });

  const teams = Array.from(
    new Set(players.map((player) => player.teamCode).filter(Boolean)),
  ).sort();

  const individualRatings: IndividualRatingData[] = ratingRows.map(
    (player) => ({
      playerName: player.player_name,
      normalizedName: player.normalized_name,
      teamCode: str(player.team_code) ?? "IBL",
      teamCodes: stringArray(player.team_codes),
      category: player.category === "import" ? "import" : "local",
      gamesPlayed: int(player.games_played) ?? 0,
      minutes: num(player.minutes) ?? 0,
      offensiveRating: num(player.offensive_rating),
      defensiveRating: num(player.defensive_rating),
      floorPercent: num(player.floor_percent),
      stopPercent: num(player.stop_percent),
      individualPossessions: num(player.individual_possessions) ?? 0,
      defensivePossessions: num(player.defensive_possessions) ?? 0,
      reliability: reliability(num(player.minutes) ?? 0),
      status: player.validation_status === "needs_review" ? "needs_review" : "passed",
      issues: stringArray(player.validation_issues),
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
      where g.season_year = ${seasonYear}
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

  const bpmMeta = jsonRecord(bpmRun.quality);
  const bpmQuality = jsonRecord(bpmMeta.quality);
  const rapmMeta = jsonRecord(rapmRun.quality);
  const rapmQuality = jsonRecord(rapmMeta.quality);

  return {
    seasonYear,
    totalGamesProcessed: int(bpmMeta.total_games_processed) ?? 0,
    totalQualifiedPlayers: int(bpmRun.record_count) ?? players.length,
    bpmMethodVersion: bpmRun.method_version,
    leagueOffensiveRating: num(bpmQuality.league_offensive_rating) ?? 0,
    rapmMethodVersion: rapmRun.method_version,
    rapmGamesAccepted: int(rapmQuality.games_accepted) ?? 0,
    rapmGamesExcluded: int(rapmQuality.games_excluded) ?? 0,
    rapmStints: int(rapmMeta.total_stints_constructed) ?? 0,
    rapmPlayersInRegression: int(rapmQuality.players_in_regression) ?? 0,
    rapmLeaderboardPlayers: int(rapmRun.record_count) ?? rapmRows.length,
    rapmLambda: num(rapmQuality.selected_ridge_lambda) ?? 0,
    rapmPossessionExact: bool(rapmQuality.possession_exact) ?? false,
    rapmExclusionReasons: numericRecord(rapmQuality.exclusion_reason_counts),
    players,
    teams,
    fourFactors,
    ratingMethodVersion: ratingRun.method_version,
    ratingPlayers: int(ratingRun.record_count) ?? individualRatings.length,
    ratingReviewPlayers: individualRatings.filter(
      (player) => player.status === "needs_review"
    ).length,
    individualRatings,
  };
}
