import "server-only";
import { sql } from "drizzle-orm";
import { run } from "../client";
import { int, num, str } from "./helpers";
import { gamePhaseCondition } from "../game-phase";
import type { GamePhase } from "@/lib/game-phase";
import {
  canonicalPlayerIdExpression,
  resolveCanonicalPlayerId,
} from "../player-identity";
import { canonicalTeamIdExpression } from "../team-identity";

export interface PlayerCompareStat {
  playerId: number;
  displayName: string;
  category: "local" | "import";
  teamId: number;
  teamCode: string;
  teamName: string | null;
  gamesPlayed: number;
  totalMinutesSeconds: number;
  minutesPerGame: number;
  
  // Per Game Stats
  pointsPerGame: number;
  reboundsPerGame: number;
  offReboundsPerGame: number;
  defReboundsPerGame: number;
  assistsPerGame: number;
  stealsPerGame: number;
  blocksPerGame: number;
  turnoversPerGame: number;
  foulsPerGame: number;
  efficiencyPerGame: number;
  plusMinusPerGame: number;

  // Shooting Totals & Percentages
  fgMadeTotal: number;
  fgAttemptedTotal: number;
  fgPercent: number | null;
  twoPtMadeTotal: number;
  twoPtAttemptedTotal: number;
  twoPtPercent: number | null;
  threePtMadeTotal: number;
  threePtAttemptedTotal: number;
  threePtPercent: number | null;
  ftMadeTotal: number;
  ftAttemptedTotal: number;
  ftPercent: number | null;
  efgPercent: number | null;
  tsPercent: number | null;
  floorPercent: number | null;

  // Per 40 Minutes Stats
  pointsPer40: number;
  reboundsPer40: number;
  assistsPer40: number;
  stealsPer40: number;
  blocksPer40: number;
  turnoversPer40: number;
  efficiencyPer40: number;
  plusMinusPer40: number;
}

export interface PlayerShotAreaStat {
  playerId: number;
  areaName: string;
  attempts: number;
  made: number;
  accuracyPercent: number | null;
  volumeSharePercent: number | null;
}

export interface PlayerGameTrendRow {
  playerId: number;
  gameId: number;
  gameDate: string | null;
  opponentTeamCode: string | null;
  points: number;
  rebounds: number;
  assists: number;
  efficiency: number;
  plusMinus: number;
  minutesMinutes: number;
}

export async function getPlayersComparison(
  playerIds: number[],
  opts: {
    season?: number;
    phase?: GamePhase;
    minGames?: number;
  }
): Promise<PlayerCompareStat[]> {
  if (!playerIds || playerIds.length === 0) return [];

  const canonicalIds = Array.from(
    new Set(await Promise.all(playerIds.map(resolveCanonicalPlayerId)))
  );

  const conditions = [
    sql`pgs.did_play = true`,
    sql`pgs.player_id is not null`,
    sql`${canonicalPlayerIdExpression(sql`pgs.player_id`)} in (${sql.join(
      canonicalIds.map((id) => sql`${id}`),
      sql`, `
    )})`,
  ];

  if (opts.season) conditions.push(sql`g.season_year = ${opts.season}`);
  conditions.push(gamePhaseCondition(sql`g.source_game_key`, opts.phase));

  const where = conditions.reduce((acc, cond) => sql`${acc} and ${cond}`);

  const rows = await run<{
    player_id: unknown;
    display_name: string;
    category: string;
    team_id: unknown;
    team_code: string;
    team_name: string | null;
    games_played: unknown;
    total_minutes_seconds: unknown;
    avg_minutes_seconds: unknown;
    avg_points: unknown;
    avg_rebounds: unknown;
    avg_off_rebounds: unknown;
    avg_def_rebounds: unknown;
    avg_assists: unknown;
    avg_steals: unknown;
    avg_blocks: unknown;
    avg_turnovers: unknown;
    avg_fouls: unknown;
    avg_efficiency: unknown;
    avg_plus_minus: unknown;
    sum_fg_made: unknown;
    sum_fg_att: unknown;
    sum_2p_made: unknown;
    sum_2p_att: unknown;
    sum_3p_made: unknown;
    sum_3p_att: unknown;
    sum_ft_made: unknown;
    sum_ft_att: unknown;
    efg_pct: unknown;
    ts_pct: unknown;
    floor_pct: unknown;
  }[]>(
    sql`
      with filtered as (
        select
          ${canonicalPlayerIdExpression(sql`pgs.player_id`)} as player_id,
          pgs.team_id,
          pgs.game_id,
          g.season_year,
          coalesce(pgs.minutes_seconds, 0) as minutes_seconds,
          coalesce(pgs.points, 0) as points,
          coalesce(pgs.total_rebounds, 0) as rebounds,
          coalesce(pgs.offensive_rebounds, 0) as offensive_rebounds,
          coalesce(pgs.defensive_rebounds, 0) as defensive_rebounds,
          coalesce(pgs.assists, 0) as assists,
          coalesce(pgs.steals, 0) as steals,
          coalesce(pgs.blocks, 0) as blocks,
          coalesce(pgs.turnovers, 0) as turnovers,
          coalesce(pgs.personal_fouls, 0) as personal_fouls,
          coalesce(pgs.efficiency, 0) as efficiency,
          coalesce(pgs.plus_minus, 0) as plus_minus,
          coalesce(pgs.fg_made, 0) as fg_made,
          coalesce(pgs.fg_attempted, 0) as fg_attempted,
          coalesce(pgs.two_pt_made, 0) as two_pt_made,
          coalesce(pgs.two_pt_attempted, 0) as two_pt_attempted,
          coalesce(pgs.three_pt_made, 0) as three_pt_made,
          coalesce(pgs.three_pt_attempted, 0) as three_pt_attempted,
          coalesce(pgs.ft_made, 0) as ft_made,
          coalesce(pgs.ft_attempted, 0) as ft_attempted
        from player_game_stats pgs
        join games g on g.game_id = pgs.game_id
        where ${where}
      ),
      primary_team as (
        select distinct on (f.player_id)
          f.player_id,
          t.team_id,
          t.code,
          t.name
        from filtered f
        join teams t on t.team_id = ${canonicalTeamIdExpression(sql`f.team_id`, sql`f.season_year`)}
        group by f.player_id, t.team_id, t.code, t.name
        order by f.player_id, count(*) desc
      ),
      agg as (
        select
          f.player_id,
          pt.team_id,
          pt.code as team_code,
          pt.name as team_name,
          count(distinct f.game_id)::int as games_played,
          sum(f.minutes_seconds)::float8 as total_minutes_seconds,
          avg(f.minutes_seconds)::float8 as avg_minutes_seconds,
          avg(f.points)::float8 as avg_points,
          avg(f.rebounds)::float8 as avg_rebounds,
          avg(f.offensive_rebounds)::float8 as avg_off_rebounds,
          avg(f.defensive_rebounds)::float8 as avg_def_rebounds,
          avg(f.assists)::float8 as avg_assists,
          avg(f.steals)::float8 as avg_steals,
          avg(f.blocks)::float8 as avg_blocks,
          avg(f.turnovers)::float8 as avg_turnovers,
          avg(f.personal_fouls)::float8 as avg_fouls,
          avg(f.efficiency)::float8 as avg_efficiency,
          avg(f.plus_minus)::float8 as avg_plus_minus,
          sum(f.fg_made)::float8 as sum_fg_made,
          sum(f.fg_attempted)::float8 as sum_fg_att,
          sum(f.two_pt_made)::float8 as sum_2p_made,
          sum(f.two_pt_attempted)::float8 as sum_2p_att,
          sum(f.three_pt_made)::float8 as sum_3p_made,
          sum(f.three_pt_attempted)::float8 as sum_3p_att,
          sum(f.ft_made)::float8 as sum_ft_made,
          sum(f.ft_attempted)::float8 as sum_ft_att,
          (100.0 * sum(f.fg_made + 0.5 * f.three_pt_made) / nullif(sum(f.fg_attempted), 0))::float8 as efg_pct,
          (100.0 * sum(f.points) / nullif(2 * (sum(f.fg_attempted) + 0.44 * sum(f.ft_attempted)), 0))::float8 as ts_pct,
          (100.0 * sum(f.fg_made + 0.44 * f.ft_made) / nullif(sum(f.fg_attempted + 0.44 * f.ft_attempted + f.turnovers), 0))::float8 as floor_pct
        from filtered f
        join primary_team pt on pt.player_id = f.player_id
        group by f.player_id, pt.team_id, pt.code, pt.name
        ${opts.minGames ? sql`having count(distinct f.game_id) >= ${opts.minGames}` : sql``}
      )
      select
        agg.player_id::int as player_id,
        coalesce(pi.display_name, p.display_name) as display_name,
        coalesce(pi.category, 'local') as category,
        agg.team_id::int as team_id,
        agg.team_code,
        agg.team_name,
        agg.games_played,
        agg.total_minutes_seconds,
        agg.avg_minutes_seconds,
        agg.avg_points,
        agg.avg_rebounds,
        agg.avg_off_rebounds,
        agg.avg_def_rebounds,
        agg.avg_assists,
        agg.avg_steals,
        agg.avg_blocks,
        agg.avg_turnovers,
        agg.avg_fouls,
        agg.avg_efficiency,
        agg.avg_plus_minus,
        agg.sum_fg_made,
        agg.sum_fg_att,
        agg.sum_2p_made,
        agg.sum_2p_att,
        agg.sum_3p_made,
        agg.sum_3p_att,
        agg.sum_ft_made,
        agg.sum_ft_att,
        agg.efg_pct,
        agg.ts_pct,
        agg.floor_pct
      from agg
      join players p on p.player_id = agg.player_id
      left join player_identities pi on pi.canonical_player_id = agg.player_id
    `
  );

  return rows.map((row) => {
    const pid = int(row.player_id) ?? 0;
    const displayName = row.display_name;
    const category = row.category === "import" ? "import" : "local";

    const totalMinSec = num(row.total_minutes_seconds) ?? 0;
    const totalMin = totalMinSec / 60;

    const fgMade = num(row.sum_fg_made) ?? 0;
    const fgAtt = num(row.sum_fg_att) ?? 0;
    const twoMade = num(row.sum_2p_made) ?? 0;
    const twoAtt = num(row.sum_2p_att) ?? 0;
    const threeMade = num(row.sum_3p_made) ?? 0;
    const threeAtt = num(row.sum_3p_att) ?? 0;
    const ftMade = num(row.sum_ft_made) ?? 0;
    const ftAtt = num(row.sum_ft_att) ?? 0;

    const avgPts = num(row.avg_points) ?? 0;
    const avgReb = num(row.avg_rebounds) ?? 0;
    const avgOffReb = num(row.avg_off_rebounds) ?? 0;
    const avgDefReb = num(row.avg_def_rebounds) ?? 0;
    const avgAst = num(row.avg_assists) ?? 0;
    const avgStl = num(row.avg_steals) ?? 0;
    const avgBlk = num(row.avg_blocks) ?? 0;
    const avgTov = num(row.avg_turnovers) ?? 0;
    const avgFouls = num(row.avg_fouls) ?? 0;
    const avgEff = num(row.avg_efficiency) ?? 0;
    const avgPm = num(row.avg_plus_minus) ?? 0;

    // Per 40 minutes multiplier
    const factor40 = totalMin > 0 ? 40 / totalMin : 0;
    const games = int(row.games_played) ?? 0;

    return {
      playerId: pid,
      displayName,
      category,
      teamId: int(row.team_id) ?? 0,
      teamCode: row.team_code,
      teamName: str(row.team_name),
      gamesPlayed: games,
      totalMinutesSeconds: totalMinSec,
      minutesPerGame: num(row.avg_minutes_seconds) ? num(row.avg_minutes_seconds)! / 60 : 0,

      pointsPerGame: avgPts,
      reboundsPerGame: avgReb,
      offReboundsPerGame: avgOffReb,
      defReboundsPerGame: avgDefReb,
      assistsPerGame: avgAst,
      stealsPerGame: avgStl,
      blocksPerGame: avgBlk,
      turnoversPerGame: avgTov,
      foulsPerGame: avgFouls,
      efficiencyPerGame: avgEff,
      plusMinusPerGame: avgPm,

      fgMadeTotal: fgMade,
      fgAttemptedTotal: fgAtt,
      fgPercent: fgAtt > 0 ? (fgMade / fgAtt) * 100 : null,

      twoPtMadeTotal: twoMade,
      twoPtAttemptedTotal: twoAtt,
      twoPtPercent: twoAtt > 0 ? (twoMade / twoAtt) * 100 : null,

      threePtMadeTotal: threeMade,
      threePtAttemptedTotal: threeAtt,
      threePtPercent: threeAtt > 0 ? (threeMade / threeAtt) * 100 : null,

      ftMadeTotal: ftMade,
      ftAttemptedTotal: ftAtt,
      ftPercent: ftAtt > 0 ? (ftMade / ftAtt) * 100 : null,

      efgPercent: num(row.efg_pct),
      tsPercent: num(row.ts_pct),
      floorPercent: num(row.floor_pct),

      pointsPer40: avgPts * games * factor40,
      reboundsPer40: avgReb * games * factor40,
      assistsPer40: avgAst * games * factor40,
      stealsPer40: avgStl * games * factor40,
      blocksPer40: avgBlk * games * factor40,
      turnoversPer40: avgTov * games * factor40,
      efficiencyPer40: avgEff * games * factor40,
      plusMinusPer40: avgPm * games * factor40,
    };
  });
}

export async function getPlayerShotDistributions(
  playerIds: number[],
  opts: {
    season?: number;
    phase?: GamePhase;
  }
): Promise<PlayerShotAreaStat[]> {
  if (!playerIds || playerIds.length === 0) return [];

  const canonicalIds = Array.from(
    new Set(await Promise.all(playerIds.map(resolveCanonicalPlayerId)))
  );

  const conditions = [
    sql`s.player_id is not null`,
    sql`${canonicalPlayerIdExpression(sql`s.player_id`)} in (${sql.join(
      canonicalIds.map((id) => sql`${id}`),
      sql`, `
    )})`,
    sql`s.area_name is not null`,
  ];

  if (opts.season) conditions.push(sql`g.season_year = ${opts.season}`);
  conditions.push(gamePhaseCondition(sql`g.source_game_key`, opts.phase));

  const where = conditions.reduce((acc, cond) => sql`${acc} and ${cond}`);

  const rows = await run<{
    player_id: unknown;
    area_name: string;
    attempts: unknown;
    made: unknown;
    tot_attempts: unknown;
  }[]>(
    sql`
      with shot_area as (
        select
          ${canonicalPlayerIdExpression(sql`s.player_id`)} as player_id,
          s.area_name,
          count(*)::int as attempts,
          sum(case when s.made = true then 1 else 0 end)::int as made
        from shots s
        join games g on g.game_id = s.game_id
        where ${where}
        group by 1, 2
      ),
      player_totals as (
        select
          player_id,
          sum(attempts)::int as tot_attempts
        from shot_area
        group by player_id
      )
      select
        sa.player_id::int as player_id,
        sa.area_name,
        sa.attempts,
        sa.made,
        pt.tot_attempts
      from shot_area sa
      join player_totals pt on pt.player_id = sa.player_id
      order by sa.player_id, sa.attempts desc
    `
  );

  return rows.map((row) => {
    const attempts = int(row.attempts) ?? 0;
    const made = int(row.made) ?? 0;
    const totAttempts = int(row.tot_attempts) ?? 0;

    return {
      playerId: int(row.player_id) ?? 0,
      areaName: str(row.area_name) ?? "Unknown",
      attempts,
      made,
      accuracyPercent: attempts > 0 ? (made / attempts) * 100 : null,
      volumeSharePercent: totAttempts > 0 ? (attempts / totAttempts) * 100 : null,
    };
  });
}

export async function getPlayerRecentTrends(
  playerIds: number[],
  opts: {
    season?: number;
    phase?: GamePhase;
    limit?: number;
  }
): Promise<PlayerGameTrendRow[]> {
  if (!playerIds || playerIds.length === 0) return [];

  const limit = opts.limit ?? 10;
  const canonicalIds = Array.from(
    new Set(await Promise.all(playerIds.map(resolveCanonicalPlayerId)))
  );

  const conditions = [
    sql`pgs.did_play = true`,
    sql`pgs.player_id is not null`,
    sql`${canonicalPlayerIdExpression(sql`pgs.player_id`)} in (${sql.join(
      canonicalIds.map((id) => sql`${id}`),
      sql`, `
    )})`,
  ];

  if (opts.season) conditions.push(sql`g.season_year = ${opts.season}`);
  conditions.push(gamePhaseCondition(sql`g.source_game_key`, opts.phase));

  const where = conditions.reduce((acc, cond) => sql`${acc} and ${cond}`);

  const rows = await run<{
    player_id: unknown;
    game_id: unknown;
    game_date: string | null;
    opp_team_code: string | null;
    points: unknown;
    rebounds: unknown;
    assists: unknown;
    efficiency: unknown;
    plus_minus: unknown;
    minutes_seconds: unknown;
  }[]>(
    sql`
      with filtered as (
        select
          ${canonicalPlayerIdExpression(sql`pgs.player_id`)} as player_id,
          g.game_id,
          g.season_year,
          g.game_date::text as game_date,
          case when pgs.team_id = g.home_team_id then ac.code else hc.code end as opp_team_code,
          coalesce(pgs.points, 0) as points,
          coalesce(pgs.total_rebounds, 0) as rebounds,
          coalesce(pgs.assists, 0) as assists,
          coalesce(pgs.efficiency, 0) as efficiency,
          coalesce(pgs.plus_minus, 0) as plus_minus,
          coalesce(pgs.minutes_seconds, 0) as minutes_seconds,
          row_number() over (
            partition by ${canonicalPlayerIdExpression(sql`pgs.player_id`)}
            order by g.game_date desc nulls last, g.game_id desc
          ) as rn
        from player_game_stats pgs
        join games g on g.game_id = pgs.game_id
        left join teams hc on hc.team_id = ${canonicalTeamIdExpression(sql`g.home_team_id`, sql`g.season_year`)}
        left join teams ac on ac.team_id = ${canonicalTeamIdExpression(sql`g.away_team_id`, sql`g.season_year`)}
        where ${where}
      )
      select
        player_id::int as player_id,
        game_id::int as game_id,
        game_date,
        opp_team_code,
        points,
        rebounds,
        assists,
        efficiency,
        plus_minus,
        minutes_seconds
      from filtered
      where rn <= ${limit}
      order by player_id, game_date asc
    `
  );

  return rows.map((row) => ({
    playerId: int(row.player_id) ?? 0,
    gameId: int(row.game_id) ?? 0,
    gameDate: row.game_date,
    opponentTeamCode: row.opp_team_code,
    points: int(row.points) ?? 0,
    rebounds: int(row.rebounds) ?? 0,
    assists: int(row.assists) ?? 0,
    efficiency: int(row.efficiency) ?? 0,
    plusMinus: int(row.plus_minus) ?? 0,
    minutesMinutes: num(row.minutes_seconds) ? num(row.minutes_seconds)! / 60 : 0,
  }));
}
