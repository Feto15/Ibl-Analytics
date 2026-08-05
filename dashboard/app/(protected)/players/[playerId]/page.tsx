import { notFound } from "next/navigation";
import { resolveGamePhaseParam, resolveSeasonParam } from "@/lib/server-utils";
import { idParam } from "@/lib/params";
import { playerDetailDb, playerCompareDb, shotsDb } from "@/lib/db";
import { PlayerDetailClient } from "./player-detail-client";

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ playerId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const p = await params;
  const sp = await searchParams;
  const parsed = idParam.safeParse(p.playerId);
  if (!parsed.success) return { title: "Not Found" };
  const season = await resolveSeasonParam(sp.season);
  const phase = resolveGamePhaseParam(sp.phase);
  const profile = await playerDetailDb.getPlayerProfile(parsed.data, season, phase);
  if (!profile) return { title: "Not Found" };
  return { title: `${profile.displayName} | IBL Analytics` };
}

export default async function PlayerDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ playerId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const p = await params;
  const sp = await searchParams;
  const parsed = idParam.safeParse(p.playerId);
  if (!parsed.success) notFound();

  const season = await resolveSeasonParam(sp.season);
  const phase = resolveGamePhaseParam(sp.phase);
  const teamRaw = Array.isArray(sp.team) ? sp.team[0] : sp.team;
  const teamParsed = teamRaw ? idParam.safeParse(teamRaw) : null;
  const teamId = teamParsed?.success ? teamParsed.data : undefined;

  const profile = await playerDetailDb.getPlayerProfile(parsed.data, season, phase);
  if (!profile) notFound();

  const [games, splits, plusMinus, shots, compareStats, shotDistributions, gameTrends] = await Promise.all([
    playerDetailDb.getPlayerGameStats(parsed.data, season, 50, phase),
    playerDetailDb.getPlayerSplits(parsed.data, season, phase),
    playerDetailDb.getPlayerPlusMinus(parsed.data, season, 30, phase),
    shotsDb.getShots({ playerId: parsed.data, season, phase, limit: 1500 }),
    playerCompareDb.getPlayersComparison([parsed.data], { season, phase }),
    playerCompareDb.getPlayerShotDistributions([parsed.data], { season, phase }),
    playerCompareDb.getPlayerRecentTrends([parsed.data], { season, phase, limit: 10 }),
  ]);

  return (
    <div className="p-6">
      <PlayerDetailClient
        profile={profile}
        games={games}
        splits={splits}
        plusMinus={plusMinus}
        shots={shots}
        compareStat={compareStats[0] ?? null}
        shotDistributions={shotDistributions}
        gameTrends={gameTrends}
        currentSeason={season}
        currentTeam={teamId}
        phase={phase}
      />
    </div>
  );
}
