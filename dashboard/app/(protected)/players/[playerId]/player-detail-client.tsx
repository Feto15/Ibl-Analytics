"use client";

import Link from "next/link";
import { ChevronLeft, Radar as RadarIcon, Target, TrendingUp } from "lucide-react";
import { DataTable } from "@/components/ibl/data-table";
import { SectionCard } from "@/components/ibl/section-card";
import { KpiCard } from "@/components/ibl/kpi-card";
import { ShotChart } from "@/components/ibl/shot-chart";
import { RankBadge, ReviewDot } from "@/components/ibl/badges";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtDate, fmtDuration, fmtNum, fmtPct, fmtSigned } from "@/lib/format";
import type {
  PlayerGameStatRow,
  PlayerProfile,
  PlayerSplit,
  PlusMinusDetailRow,
  ShotPoint,
} from "@/lib/db/types";
import type {
  PlayerCompareStat,
  PlayerShotAreaStat,
  PlayerGameTrendRow,
} from "@/lib/db/queries/player-compare";
import type { GamePhase } from "@/lib/game-phase";
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

interface PlayerDetailClientProps {
  profile: PlayerProfile;
  games: PlayerGameStatRow[];
  splits: PlayerSplit[];
  plusMinus: PlusMinusDetailRow[];
  shots: ShotPoint[];
  compareStat?: PlayerCompareStat | null;
  shotDistributions?: PlayerShotAreaStat[];
  gameTrends?: PlayerGameTrendRow[];
  currentSeason: number;
  currentTeam?: number;
  phase: GamePhase;
}

export function PlayerDetailClient({
  profile,
  games,
  splits,
  plusMinus,
  shots,
  compareStat,
  shotDistributions = [],
  gameTrends = [],
  currentSeason,
  currentTeam,
  phase,
}: PlayerDetailClientProps) {
  const phaseQuery = phase === "regular" ? "" : `&phase=${phase}`;
  const listQuery = currentTeam
    ? `?season=${currentSeason}&team=${currentTeam}${phaseQuery}`
    : `?season=${currentSeason}${phaseQuery}`;
  const seasonQuery = `?season=${currentSeason}${phaseQuery}`;

  const totalGames = games.length;
  const totalPts = games.reduce((acc, game) => acc + (game.points || 0), 0);
  const totalReb = games.reduce((acc, game) => acc + (game.totalRebounds || 0), 0);
  const totalAst = games.reduce((acc, game) => acc + (game.assists || 0), 0);
  const totalMin = games.reduce((acc, game) => acc + (game.minutesSeconds || 0), 0);

  const ppg = totalGames ? totalPts / totalGames : null;
  const rpg = totalGames ? totalReb / totalGames : null;
  const apg = totalGames ? totalAst / totalGames : null;
  const mpg = totalGames ? totalMin / totalGames / 60 : null;

  // Build Radar Dimensions data
  const radarDimensions = [
    { label: "PTS (Scoring)", val: compareStat ? compareStat.pointsPerGame : ppg ?? 0, maxBenchmark: 25.0 },
    { label: "2P% (2-Point)", val: compareStat ? compareStat.twoPtPercent ?? 0 : 0, maxBenchmark: 65.0 },
    { label: "3P% (3-Point)", val: compareStat ? compareStat.threePtPercent ?? 0 : 0, maxBenchmark: 45.0 },
    { label: "FT% (Free Throw)", val: compareStat ? compareStat.ftPercent ?? 0 : 0, maxBenchmark: 85.0 },
    { label: "eFG% (Effective)", val: compareStat ? compareStat.efgPercent ?? 0 : 0, maxBenchmark: 60.0 },
    { label: "TS% (True Shooting)", val: compareStat ? compareStat.tsPercent ?? 0 : 0, maxBenchmark: 65.0 },
    { label: "FLOOR% (Floor)", val: compareStat ? compareStat.floorPercent ?? 0 : 0, maxBenchmark: 60.0 },
    { label: "AST (Playmaking)", val: compareStat ? compareStat.assistsPerGame : apg ?? 0, maxBenchmark: 8.0 },
    { label: "STL+BLK (Defense)", val: compareStat ? compareStat.stealsPerGame + compareStat.blocksPerGame : 0, maxBenchmark: 3.0 },
    { label: "EFF (Efficiency)", val: compareStat ? compareStat.efficiencyPerGame : 0, maxBenchmark: 25.0 },
  ];

  const radarData: Array<Record<string, string | number>> = radarDimensions.map((dim) => ({
    metric: dim.label,
    [profile.displayName]: Math.min(100, Math.round((dim.val / dim.maxBenchmark) * 100)),
  }));

  // Game trends line chart format
  const formattedTrends = gameTrends.map((g) => ({
    date: g.gameDate ? new Date(g.gameDate).toLocaleDateString("id-ID", { month: "short", day: "numeric" }) : `G#${g.gameId}`,
    opp: g.opponentTeamCode ?? "",
    PTS: g.points,
    REB: g.rebounds,
    AST: g.assists,
    EFF: g.efficiency,
  }));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <Link
          href={`/players${listQuery}`}
          className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="mr-1 h-4 w-4" />
          Players
        </Link>
      </div>

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl flex flex-wrap items-center gap-3">
            <span>{profile.displayName}</span>
            {profile.jerseyNo ? (
              <span className="inline-flex items-center rounded-full border bg-muted px-2.5 py-0.5 text-sm font-semibold text-muted-foreground">
                #{profile.jerseyNo}
              </span>
            ) : null}
          </h1>
          <p className="text-sm text-muted-foreground">
            {profile.position ? `${profile.position} • ` : ""}
            {profile.teamName ? `${profile.teamName}` : "Unassigned"}
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard
          label="GP"
          value={String(totalGames)}
        />
        <KpiCard
          label="MPG"
          value={fmtNum(mpg)}
        />
        <KpiCard
          label="PPG"
          value={fmtNum(ppg)}
          badge={<RankBadge info={profile.ranks?.ppg} category={profile.category} />}
          hint={profile.ranks?.ppg?.overallRank ? `#${profile.ranks.ppg.overallRank} Overall` : undefined}
        />
        <KpiCard
          label="RPG"
          value={fmtNum(rpg)}
          badge={<RankBadge info={profile.ranks?.rpg} category={profile.category} />}
          hint={profile.ranks?.rpg?.overallRank ? `#${profile.ranks.rpg.overallRank} Overall` : undefined}
        />
        <KpiCard
          label="APG"
          value={fmtNum(apg)}
          badge={<RankBadge info={profile.ranks?.apg} category={profile.category} />}
          hint={profile.ranks?.apg?.overallRank ? `#${profile.ranks.apg.overallRank} Overall` : undefined}
        />
      </div>

      <Tabs defaultValue="stats" className="w-full">
        <TabsList className="mb-3 w-full justify-start overflow-x-auto">
          <TabsTrigger value="stats">Statistik Lengkap</TabsTrigger>
          <TabsTrigger value="advanced">Profil Analitik</TabsTrigger>
          <TabsTrigger value="splits">Splits</TabsTrigger>
          <TabsTrigger value="pm">Plus/Minus</TabsTrigger>
          <TabsTrigger value="shots">Shot Chart</TabsTrigger>
          <TabsTrigger value="log">Game Log</TabsTrigger>
        </TabsList>

        {/* Tab 1: Statistik Lengkap (Full Metric Breakdown) */}
        <TabsContent value="stats" className="mt-0">
          <SectionCard
            title="Statistik Lengkap"
            description={`Rincian metrik individu ${profile.displayName} untuk musim ini.`}
            bodyClassName="p-0"
          >
            {!compareStat ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Data statistik belum tersedia.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b bg-muted/40 text-muted-foreground">
                      <th className="p-3 text-left font-medium w-1/2">Metrik</th>
                      <th className="p-3 text-right font-medium w-1/2 font-mono">{profile.displayName}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {/* Category 1: Scoring & Efisiensi */}
                    <tr className="bg-muted/20 font-semibold text-[11px] text-muted-foreground">
                      <td colSpan={2} className="px-3 py-1.5 uppercase tracking-wider">
                        Scoring & Efisiensi
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="p-3 font-medium">Points (PTS)</td>
                      <td className="p-3 text-right font-mono font-semibold">
                        {compareStat.pointsPerGame.toFixed(1)}
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="p-3 font-medium">Efficiency (EFF)</td>
                      <td className="p-3 text-right font-mono">
                        {compareStat.efficiencyPerGame.toFixed(1)}
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="p-3 font-medium">Effective FG% (eFG%)</td>
                      <td className="p-3 text-right font-mono">
                        {compareStat.efgPercent !== null ? `${compareStat.efgPercent.toFixed(1)}%` : "-"}
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="p-3 font-medium">True Shooting% (TS%)</td>
                      <td className="p-3 text-right font-mono">
                        {compareStat.tsPercent !== null ? `${compareStat.tsPercent.toFixed(1)}%` : "-"}
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="p-3 font-medium">Floor Poss. % (FLOOR%)</td>
                      <td className="p-3 text-right font-mono">
                        {compareStat.floorPercent !== null ? `${compareStat.floorPercent.toFixed(1)}%` : "-"}
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="p-3 font-medium">Plus/Minus (+/-)</td>
                      <td className="p-3 text-right font-mono">
                        {(() => {
                          const v = compareStat.plusMinusPerGame;
                          return v > 0 ? `+${v.toFixed(1)}` : v.toFixed(1);
                        })()}
                      </td>
                    </tr>

                    {/* Category 2: Rebound, Assist & Pertahanan */}
                    <tr className="bg-muted/20 font-semibold text-[11px] text-muted-foreground">
                      <td colSpan={2} className="px-3 py-1.5 uppercase tracking-wider">
                        Rebound, Assist & Pertahanan
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="p-3 font-medium">Rebounds (REB)</td>
                      <td className="p-3 text-right font-mono font-semibold">
                        {compareStat.reboundsPerGame.toFixed(1)}
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="p-3 font-medium">Offensive REB</td>
                      <td className="p-3 text-right font-mono">
                        {compareStat.offReboundsPerGame.toFixed(1)}
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="p-3 font-medium">Defensive REB</td>
                      <td className="p-3 text-right font-mono">
                        {compareStat.defReboundsPerGame.toFixed(1)}
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="p-3 font-medium">Assists (AST)</td>
                      <td className="p-3 text-right font-mono font-semibold">
                        {compareStat.assistsPerGame.toFixed(1)}
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="p-3 font-medium">Steals (STL)</td>
                      <td className="p-3 text-right font-mono">
                        {compareStat.stealsPerGame.toFixed(1)}
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="p-3 font-medium">Blocks (BLK)</td>
                      <td className="p-3 text-right font-mono">
                        {compareStat.blocksPerGame.toFixed(1)}
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="p-3 font-medium">Turnovers (TOV)</td>
                      <td className="p-3 text-right font-mono">
                        {compareStat.turnoversPerGame.toFixed(1)}
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="p-3 font-medium">Personal Fouls</td>
                      <td className="p-3 text-right font-mono">
                        {compareStat.foulsPerGame.toFixed(1)}
                      </td>
                    </tr>

                    {/* Category 3: Akurasi & Persentase Tembakan */}
                    <tr className="bg-muted/20 font-semibold text-[11px] text-muted-foreground">
                      <td colSpan={2} className="px-3 py-1.5 uppercase tracking-wider">
                        Akurasi & Persentase Tembakan
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="p-3 font-medium">Field Goal (FG%)</td>
                      <td className="p-3 text-right font-mono">
                        {compareStat.fgMadeTotal}/{compareStat.fgAttemptedTotal} (
                        {compareStat.fgPercent !== null ? `${compareStat.fgPercent.toFixed(1)}%` : "-"})
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="p-3 font-medium">2-Point (2P%)</td>
                      <td className="p-3 text-right font-mono">
                        {compareStat.twoPtMadeTotal}/{compareStat.twoPtAttemptedTotal} (
                        {compareStat.twoPtPercent !== null ? `${compareStat.twoPtPercent.toFixed(1)}%` : "-"})
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="p-3 font-medium">3-Point (3P%)</td>
                      <td className="p-3 text-right font-mono">
                        {compareStat.threePtMadeTotal}/{compareStat.threePtAttemptedTotal} (
                        {compareStat.threePtPercent !== null ? `${compareStat.threePtPercent.toFixed(1)}%` : "-"})
                      </td>
                    </tr>
                    <tr className="hover:bg-muted/30">
                      <td className="p-3 font-medium">Free Throw (FT%)</td>
                      <td className="p-3 text-right font-mono">
                        {compareStat.ftMadeTotal}/{compareStat.ftAttemptedTotal} (
                        {compareStat.ftPercent !== null ? `${compareStat.ftPercent.toFixed(1)}%` : "-"})
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </TabsContent>

        {/* Tab 2: Profil Analitik (Radar, Profil Tembakan, Tren Log) */}
        <TabsContent value="advanced" className="mt-0 space-y-4">
          <Tabs defaultValue="radar" className="w-full">
            <TabsList className="grid w-full grid-cols-3 max-w-md">
              <TabsTrigger value="radar" className="gap-1 text-xs">
                <RadarIcon className="size-3.5" />
                Radar Gaya
              </TabsTrigger>
              <TabsTrigger value="shotDist" className="gap-1 text-xs">
                <Target className="size-3.5" />
                Profil Tembakan
              </TabsTrigger>
              <TabsTrigger value="trendLog" className="gap-1 text-xs">
                <TrendingUp className="size-3.5" />
                Tren Game Log
              </TabsTrigger>
            </TabsList>

            {/* Sub-Tab 1: Radar Chart */}
            <TabsContent value="radar" className="mt-3">
              <Card className="border shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold flex items-center justify-between">
                    <span>Radar Profil Gaya Bermain Advanced (%)</span>
                    <span className="text-xs font-normal text-muted-foreground bg-muted px-2 py-0.5 rounded">
                      Scaled 0-100% Benchmark IBL
                    </span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Evaluasi 10 dimensi performa & efisiensi {profile.displayName}.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-[360px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart cx="50%" cy="50%" outerRadius="75%" data={radarData}>
                        <PolarGrid stroke="currentColor" className="text-border" />
                        <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11, fill: "currentColor" }} className="text-muted-foreground" />
                        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 10 }} />
                        <Radar
                          name={profile.displayName}
                          dataKey={profile.displayName}
                          stroke="#10b981"
                          fill="#10b981"
                          fillOpacity={0.4}
                        />
                        <Tooltip />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Sub-Tab 2: Shot Area Distribution */}
            <TabsContent value="shotDist" className="mt-3">
              <Card className="border shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold">Profil & Distribusi Area Tembakan</CardTitle>
                  <CardDescription className="text-xs">
                    Volume attempt dan tingkat akurasi per wilayah lapangan.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {shotDistributions.length === 0 ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                      Data distribusi tembakan belum tersedia.
                    </p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {shotDistributions.map((area, idx) => (
                        <div key={idx} className="rounded-lg border bg-card p-3 shadow-xs space-y-1">
                          <div className="flex items-center justify-between text-xs font-medium">
                            <span>{area.areaName}</span>
                            <span className="font-mono text-emerald-600 dark:text-emerald-400">
                              {area.accuracyPercent !== null ? `${area.accuracyPercent.toFixed(1)}%` : "-"}
                            </span>
                          </div>
                          <div className="text-[11px] text-muted-foreground flex justify-between">
                            <span>{area.made} / {area.attempts} FGM</span>
                            <span>Share: {area.volumeSharePercent !== null ? `${area.volumeSharePercent.toFixed(1)}%` : "-"}</span>
                          </div>
                          <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full"
                              style={{ width: `${Math.min(100, area.accuracyPercent ?? 0)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Sub-Tab 3: Game Trend Line Chart */}
            <TabsContent value="trendLog" className="mt-3">
              <Card className="border shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold">Grafik Tren 10 Pertandingan Terakhir</CardTitle>
                  <CardDescription className="text-xs">
                    Perkembangan Poin, Rebound, Assist, dan Efisiensi per game.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {formattedTrends.length === 0 ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                      Data tren pertandingan belum tersedia.
                    </p>
                  ) : (
                    <div className="h-[320px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={formattedTrends}>
                          <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Legend />
                          <Line type="monotone" dataKey="PTS" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} />
                          <Line type="monotone" dataKey="REB" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
                          <Line type="monotone" dataKey="AST" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
                          <Line type="monotone" dataKey="EFF" stroke="#8b5cf6" strokeWidth={1.5} strokeDasharray="3 3" />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="splits" className="mt-0">
          <SectionCard title="Home / Away Splits" bodyClassName="p-0">
            <DataTable<PlayerSplit>
              columns={[
                { key: "split", header: "Split", cell: (row) => row.label },
                { key: "gp", header: "GP", align: "right", cell: (row) => row.games },
                { key: "pts", header: "PPG", align: "right", cell: (row) => fmtNum(row.pointsPerGame) },
                { key: "reb", header: "RPG", align: "right", cell: (row) => fmtNum(row.reboundsPerGame) },
                { key: "ast", header: "APG", align: "right", cell: (row) => fmtNum(row.assistsPerGame) },
                { key: "pm", header: "+/-", align: "right", cell: (row) => fmtSigned(row.plusMinusPerGame) },
                { key: "efg", header: "eFG%", align: "right", cell: (row) => fmtPct(row.efgPercent, 1) },
              ]}
              rows={splits}
              emptyLabel="Split home/away belum tersedia."
            />
          </SectionCard>
        </TabsContent>

        <TabsContent value="pm" className="mt-0">
          <SectionCard
            title="Plus/Minus Detail"
            description="On/off court impact dari player_plus_minus_details."
            bodyClassName="p-0"
          >
            <DataTable<PlusMinusDetailRow>
              columns={[
                {
                  key: "game",
                  header: "Game",
                  cell: (row) => (
                    <Link href={`/games/${row.gameId}${seasonQuery}`} className="inline-flex items-center gap-1 hover:underline">
                      <ReviewDot active={row.hasIssue} />
                      Game {row.gameId}
                    </Link>
                  ),
                },
                { key: "minOn", header: "Min On", align: "right", cell: (row) => fmtDuration(row.minutesOnSeconds) },
                { key: "pmOn", header: "+/- On", align: "right", cell: (row) => fmtSigned(row.plusMinusOn) },
                { key: "ppmOn", header: "Pts/Min On", align: "right", cell: (row) => fmtNum(row.pointsPerMinuteOn) },
                { key: "minOff", header: "Min Off", align: "right", cell: (row) => fmtDuration(row.minutesOffSeconds) },
                { key: "pmOff", header: "+/- Off", align: "right", cell: (row) => fmtSigned(row.plusMinusOff) },
                { key: "ppmOff", header: "Pts/Min Off", align: "right", cell: (row) => fmtNum(row.pointsPerMinuteOff) },
              ]}
              rows={plusMinus}
              emptyLabel="Detail plus-minus belum tersedia."
            />
          </SectionCard>
        </TabsContent>

        <TabsContent value="shots" className="mt-0">
          <SectionCard title="Shot Chart" description={`${shots.length} tembakan`}>
            {shots.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Tidak ada data shot chart untuk musim ini.
              </p>
            ) : (
              <div className="mx-auto w-full max-w-2xl">
                <ShotChart shots={shots} />
              </div>
            )}
          </SectionCard>
        </TabsContent>

        {/* Tab 6: Game Log (Paling Kanan) */}
        <TabsContent value="log" className="mt-0">
          <SectionCard title="Game Log" description="Statistik per pertandingan untuk musim aktif." bodyClassName="p-0">
            <DataTable<PlayerGameStatRow>
              columns={[
                {
                  key: "date",
                  header: "Tanggal",
                  cell: (row) => (
                    <Link href={`/games/${row.gameId}${seasonQuery}`} className="hover:underline">
                      {fmtDate(row.gameDate)}
                    </Link>
                  ),
                },
                {
                  key: "opp",
                  header: "Lawan",
                  cell: (row) => `${row.isHome ? "vs" : "@"} ${row.opponentCode}`,
                },
                {
                  key: "res",
                  header: "Hasil",
                  cell: (row) => (
                    <span
                      className={
                        row.result === "W"
                          ? "font-medium text-emerald-600 dark:text-emerald-400"
                          : "font-medium text-red-600 dark:text-red-400"
                      }
                    >
                      {row.result}
                    </span>
                  ),
                },
                { key: "min", header: "MIN", align: "right", cell: (row) => fmtDuration(row.minutesSeconds) },
                { key: "pts", header: "PTS", align: "right", cell: (row) => fmtNum(row.points, 0) },
                { key: "reb", header: "REB", align: "right", cell: (row) => fmtNum(row.totalRebounds, 0) },
                { key: "ast", header: "AST", align: "right", cell: (row) => fmtNum(row.assists, 0) },
                { key: "stl", header: "STL", align: "right", cell: (row) => fmtNum(row.steals, 0) },
                { key: "tov", header: "TOV", align: "right", cell: (row) => fmtNum(row.turnovers, 0) },
                { key: "pm", header: "+/-", align: "right", cell: (row) => fmtSigned(row.plusMinus) },
                { key: "eff", header: "EFF", align: "right", cell: (row) => fmtNum(row.efficiency, 0) },
                { key: "efg", header: "eFG%", align: "right", cell: (row) => fmtPct(row.efgPercent, 1) },
                { key: "ts", header: "TS%", align: "right", cell: (row) => fmtPct(row.tsPercent, 1) },
              ]}
              rows={games}
              emptyLabel="Belum ada game log untuk musim ini."
            />
          </SectionCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}
