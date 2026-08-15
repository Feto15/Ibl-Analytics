import { advancedBpmDb } from "@/lib/db";
import { seasonParam } from "@/lib/params";
import { AdvancedClient } from "./advanced-client";

export const metadata = {
  title: "Advanced Impact | IBL Analytics",
};

export default async function AdvancedPage({
  searchParams,
}: {
  searchParams: Promise<{ season?: string | string[] }>;
}) {
  const [params, seasons] = await Promise.all([
    searchParams,
    advancedBpmDb.getAdvancedSeasons(),
  ]);
  const rawSeason = Array.isArray(params.season)
    ? params.season[0]
    : params.season;
  const parsedSeason = seasonParam.safeParse(rawSeason);
  const requestedSeason = parsedSeason.success ? parsedSeason.data : undefined;
  const season = seasons.some(
    (option) => option.seasonYear === requestedSeason
  )
    ? requestedSeason
    : seasons[0]?.seasonYear;
  const dataset = await advancedBpmDb.getAdvancedImpactData(season);

  return (
    <div className="p-6 space-y-6">
      <AdvancedClient dataset={dataset} seasons={seasons} />
    </div>
  );
}
