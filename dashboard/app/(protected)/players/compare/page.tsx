import { seasonsDb, playerCompareDb, playersListDb } from "@/lib/db";
import { resolveSeasonParam } from "@/lib/server-utils";
import { PlayerCompareClient } from "./player-compare-client";
import type { GamePhase } from "@/lib/game-phase";

export const metadata = { title: "Perbandingan Pemain | IBL Analytics" };

export default async function PlayerComparePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;

  // Resolve season
  const season = await resolveSeasonParam(sp.season);
  const phase: GamePhase = sp.phase as GamePhase;
  const minGames = sp.minGames ? parseInt(String(sp.minGames), 10) : 0;

  // Fetch top players for search dropdown & default selection
  const [seasons, allPlayers] = await Promise.all([
    seasonsDb.getSeasons(),
    playersListDb.getPlayers({
      page: 1,
      pageSize: 100,
      sort: "points",
      dir: "desc",
      season,
      phase,
    }),
  ]);

  // Player option list for combobox
  const allPlayersList = allPlayers.rows.map((p) => ({
    playerId: p.playerId,
    displayName: p.displayName,
    teamCode: p.teamCode,
  }));

  // Selected player IDs from URL query "ids", or default to top 2 scoring players
  let selectedPlayerIds: number[] = [];
  if (sp.ids) {
    const rawIds = Array.isArray(sp.ids) ? sp.ids[0] : sp.ids;
    selectedPlayerIds = rawIds
      .split(",")
      .map((id) => parseInt(id.trim(), 10))
      .filter((id) => !isNaN(id) && id > 0);
  } else if (allPlayersList.length >= 2) {
    selectedPlayerIds = [allPlayersList[0].playerId, allPlayersList[1].playerId];
  } else if (allPlayersList.length === 1) {
    selectedPlayerIds = [allPlayersList[0].playerId];
  }

  // Fetch comparison stats & charts for selected players
  const [compareStats, shotDistributions, gameTrends] = await Promise.all([
    playerCompareDb.getPlayersComparison(selectedPlayerIds, {
      season,
      phase,
      minGames,
    }),
    playerCompareDb.getPlayerShotDistributions(selectedPlayerIds, {
      season,
      phase,
    }),
    playerCompareDb.getPlayerRecentTrends(selectedPlayerIds, {
      season,
      phase,
      limit: 10,
    }),
  ]);

  return (
    <PlayerCompareClient
      allPlayersList={allPlayersList}
      compareStats={compareStats}
      shotDistributions={shotDistributions}
      gameTrends={gameTrends}
      selectedPlayerIds={selectedPlayerIds}
      seasons={seasons}
      currentSeason={season}
      currentMinGames={minGames}
    />
  );
}
