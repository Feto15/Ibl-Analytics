"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Users,
  Search,
  X,
  AlertTriangle,
  BarChart3,
} from "lucide-react";
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PlayerNavTabs } from "@/components/players/player-nav-tabs";
import type {
  PlayerCompareStat,
  PlayerShotAreaStat,
  PlayerGameTrendRow,
} from "@/lib/db/queries/player-compare";

interface PlayerOption {
  playerId: number;
  displayName: string;
  teamCode: string;
}

interface PlayerCompareClientProps {
  allPlayersList: PlayerOption[];
  compareStats: PlayerCompareStat[];
  shotDistributions: PlayerShotAreaStat[];
  gameTrends: PlayerGameTrendRow[];
  selectedPlayerIds: number[];
  seasons: { seasonYear: number }[];
  currentSeason: number;
  currentMinGames: number;
}

const PLAYER_COLORS = ["#2563eb", "#dc2626", "#16a34a", "#d97706"]; // Blue, Red, Green, Amber

export function PlayerCompareClient({
  allPlayersList,
  compareStats,
  shotDistributions,
  gameTrends,
  selectedPlayerIds,
  seasons,
  currentSeason,
  currentMinGames,
}: PlayerCompareClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [modePer40, setModePer40] = useState(false);

  // Update URL helper
  const updateUrl = (newIds: number[], newSeason?: number, newMinGames?: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (newIds.length > 0) {
      params.set("ids", newIds.join(","));
    } else {
      params.delete("ids");
    }
    if (newSeason) params.set("season", String(newSeason));
    if (newMinGames !== undefined) {
      if (newMinGames > 0) params.set("minGames", String(newMinGames));
      else params.delete("minGames");
    }

    startTransition(() => {
      router.push(`/players/compare?${params.toString()}`);
    });
  };

  const handleAddPlayer = (id: number) => {
    if (selectedPlayerIds.length >= 4) return;
    if (selectedPlayerIds.includes(id)) return;
    const nextIds = [...selectedPlayerIds, id];
    updateUrl(nextIds, currentSeason, currentMinGames);
    setSearchQuery("");
    setIsSearchOpen(false);
  };

  const handleRemovePlayer = (id: number) => {
    const nextIds = selectedPlayerIds.filter((pId) => pId !== id);
    updateUrl(nextIds, currentSeason, currentMinGames);
  };

  // Filtered dropdown for search
  const filteredOptions = allPlayersList.filter(
    (p) =>
      !selectedPlayerIds.includes(p.playerId) &&
      p.displayName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Highlighting max stat values across selected players
  const getMax = (getter: (s: PlayerCompareStat) => number) => {
    if (compareStats.length === 0) return 0;
    return Math.max(...compareStats.map(getter));
  };

  // Advanced (%) Radar Chart Data (Scaled 0-100 against IBL league benchmarks)
  const radarDimensions = [
    { key: "pts", label: "PTS (Scoring)", getVal: (s: PlayerCompareStat) => s.pointsPerGame, maxBenchmark: 25.0 },
    { key: "2p", label: "2P% (2-Point)", getVal: (s: PlayerCompareStat) => s.twoPtPercent ?? 0, maxBenchmark: 65.0 },
    { key: "3p", label: "3P% (3-Point)", getVal: (s: PlayerCompareStat) => s.threePtPercent ?? 0, maxBenchmark: 45.0 },
    { key: "ft", label: "FT% (Free Throw)", getVal: (s: PlayerCompareStat) => s.ftPercent ?? 0, maxBenchmark: 85.0 },
    { key: "efg", label: "eFG% (Effective)", getVal: (s: PlayerCompareStat) => s.efgPercent ?? 0, maxBenchmark: 60.0 },
    { key: "ts", label: "TS% (True Shooting)", getVal: (s: PlayerCompareStat) => s.tsPercent ?? 0, maxBenchmark: 65.0 },
    { key: "floor", label: "FLOOR% (Floor)", getVal: (s: PlayerCompareStat) => s.floorPercent ?? 0, maxBenchmark: 60.0 },
    { key: "ast", label: "AST (Playmaking)", getVal: (s: PlayerCompareStat) => s.assistsPerGame, maxBenchmark: 8.0 },
    { key: "def", label: "STL+BLK (Defense)", getVal: (s: PlayerCompareStat) => s.stealsPerGame + s.blocksPerGame, maxBenchmark: 3.0 },
    { key: "eff", label: "EFF (Efficiency)", getVal: (s: PlayerCompareStat) => s.efficiencyPerGame, maxBenchmark: 25.0 },
  ];

  const radarData = radarDimensions.map((dim) => {
    const item: Record<string, string | number> = { metric: dim.label };
    compareStats.forEach((s) => {
      const raw = dim.getVal(s);
      const scaled = Math.min(100, Math.round((raw / dim.maxBenchmark) * 100));
      item[s.displayName] = scaled;
    });
    return item;
  });

  // Game trends line chart format
  const trendGamesMap: Record<number, Record<string, string | number>> = {};
  gameTrends.forEach((g) => {
    if (!trendGamesMap[g.gameId]) {
      trendGamesMap[g.gameId] = {
        date: g.gameDate ? new Date(g.gameDate).toLocaleDateString("id-ID", { month: "short", day: "numeric" }) : `G#${g.gameId}`,
        opp: g.opponentTeamCode ?? "",
      };
    }
    const player = compareStats.find((s) => s.playerId === g.playerId);
    if (player) {
      trendGamesMap[g.gameId][player.displayName] = g.points;
    }
  });
  const trendChartData = Object.values(trendGamesMap);


  return (
    <div className="p-6 space-y-6">
      <PlayerNavTabs />

      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-card p-5 rounded-lg border border-border">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Perbandingan Pemain</h1>
          <p className="text-sm text-muted-foreground">
            Bandingkan metrik efisiensi, profil tembakan, dan tren antar pemain IBL
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Season Filter */}
          <div className="w-[120px]">
            <Select
              value={String(currentSeason)}
              onValueChange={(val) => updateUrl(selectedPlayerIds, Number(val), currentMinGames)}
            >
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Musim" />
              </SelectTrigger>
              <SelectContent>
                {seasons.map((s) => (
                  <SelectItem key={s.seasonYear} value={String(s.seasonYear)}>
                    Musim {s.seasonYear}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Min Games Filter */}
          <div className="flex items-center gap-1.5 bg-background px-2.5 py-1 rounded-md border text-xs">
            <span className="text-muted-foreground">Min. Game:</span>
            <input
              type="number"
              min={0}
              max={30}
              value={currentMinGames}
              onChange={(e) => updateUrl(selectedPlayerIds, currentSeason, Number(e.target.value))}
              className="w-10 bg-transparent border-none outline-none font-semibold text-foreground text-center"
            />
          </div>

          {/* Per Game vs Per 40 Toggle */}
          <Button
            variant={modePer40 ? "default" : "outline"}
            size="sm"
            onClick={() => setModePer40(!modePer40)}
            className="h-9 text-xs"
          >
            {modePer40 ? "Mode: Per 40 Mins" : "Mode: Per Game"}
          </Button>
        </div>
      </div>

      {/* Player Selector Bar */}
      <div className="relative">
        <div className="flex flex-wrap items-center gap-2 bg-card p-3 rounded-lg border border-border">
          <span className="text-xs font-semibold text-muted-foreground mr-1">Pemain terpilih ({selectedPlayerIds.length}/4):</span>
          
          {compareStats.map((player, idx) => (
            <Badge
              key={player.playerId}
              variant="secondary"
              className="px-3 py-1.5 text-xs font-medium flex items-center gap-2"
              style={{ borderLeft: `4px solid ${PLAYER_COLORS[idx % PLAYER_COLORS.length]}` }}
            >
              <span>{player.displayName} ({player.teamCode})</span>
              <button
                onClick={() => handleRemovePlayer(player.playerId)}
                className="hover:text-destructive transition-colors ml-1"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}

          {selectedPlayerIds.length < 4 && (
            <div className="relative flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Cari & tambah pemain..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsSearchOpen(true);
                  }}
                  onFocus={() => setIsSearchOpen(true)}
                  className="pl-8 h-9 text-xs"
                />
              </div>

              {isSearchOpen && searchQuery.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-popover text-popover-foreground border rounded-md shadow-md max-h-60 overflow-y-auto z-50 p-1">
                  {filteredOptions.length === 0 ? (
                    <div className="p-2 text-xs text-muted-foreground text-center">Pemain tidak ditemukan</div>
                  ) : (
                    filteredOptions.slice(0, 10).map((opt) => (
                      <div
                        key={opt.playerId}
                        onClick={() => handleAddPlayer(opt.playerId)}
                        className="px-3 py-2 text-xs hover:bg-accent rounded cursor-pointer flex justify-between items-center"
                      >
                        <span className="font-medium">{opt.displayName}</span>
                        <span className="text-muted-foreground font-mono">{opt.teamCode}</span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {compareStats.length === 0 ? (
        <Card className="p-12 text-center">
          <Users className="mx-auto h-12 w-12 text-muted-foreground/50 mb-3" />
          <h3 className="text-lg font-semibold mb-1">Belum Ada Pemain Terpilih</h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto mb-4">
            Gunakan kotak pencarian di atas untuk memilih 2 hingga 4 pemain yang ingin Anda bandingkan.
          </p>
        </Card>
      ) : (
        <>
          {/* SECTION 1: Player Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {compareStats.map((s, idx) => {
              const color = PLAYER_COLORS[idx % PLAYER_COLORS.length];
              const isSmallSample = s.gamesPlayed < 5 || s.totalMinutesSeconds < 3000; // < 50 mins

              return (
                <Card key={s.playerId} className="relative overflow-hidden border-t-4" style={{ borderTopColor: color }}>
                  <CardHeader className="p-4 pb-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-base font-bold">{s.displayName}</CardTitle>
                        <CardDescription className="text-xs font-mono">
                          {s.teamCode} — {s.teamName ?? s.teamCode}
                        </CardDescription>
                      </div>
                      <Badge variant={s.category === "import" ? "default" : "outline"} className="text-[10px] uppercase">
                        {s.category}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="p-4 pt-1 space-y-2 text-xs">
                    <div className="flex justify-between text-muted-foreground">
                      <span>Pertandingan (`GP`):</span>
                      <span className="font-semibold text-foreground">{s.gamesPlayed}</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Menit/Game (`MPG`):</span>
                      <span className="font-semibold text-foreground">{s.minutesPerGame.toFixed(1)}m</span>
                    </div>

                    {isSmallSample && (
                      <div className="flex items-center gap-1.5 text-[11px] text-amber-500 font-medium bg-amber-500/10 p-1.5 rounded mt-2">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>Sampel kecil ({s.gamesPlayed} game)</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* SECTION 2: Main Comparative Table */}
          <Card>
            <CardHeader className="p-4 border-b">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary" />
                <span>Statistik Head-to-Head ({modePer40 ? "Per 40 Menit" : "Per Game"})</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted/50 text-muted-foreground uppercase text-[11px] font-semibold border-b">
                  <tr>
                    <th className="p-3 w-48">Metrik</th>
                    {compareStats.map((s, idx) => (
                      <th key={s.playerId} className="p-3 text-center" style={{ color: PLAYER_COLORS[idx % PLAYER_COLORS.length] }}>
                        {s.displayName}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {/* Category: Scoring & Efficiency */}
                  <tr className="bg-muted/20 font-semibold text-[11px] text-muted-foreground">
                    <td colSpan={compareStats.length + 1} className="px-3 py-1.5 uppercase tracking-wider">
                      Scoring & Efisiensi
                    </td>
                  </tr>
                  {[
                    { label: "Points (PTS)", getVal: (s: PlayerCompareStat) => (modePer40 ? s.pointsPer40 : s.pointsPerGame), format: (v: number) => v.toFixed(1) },
                    { label: "Efficiency (EFF)", getVal: (s: PlayerCompareStat) => (modePer40 ? s.efficiencyPer40 : s.efficiencyPerGame), format: (v: number) => v.toFixed(1) },
                    { label: "Effective FG% (eFG%)", getVal: (s: PlayerCompareStat) => s.efgPercent ?? 0, format: (v: number) => (v ? `${v.toFixed(1)}%` : "-") },
                    { label: "True Shooting% (TS%)", getVal: (s: PlayerCompareStat) => s.tsPercent ?? 0, format: (v: number) => (v ? `${v.toFixed(1)}%` : "-") },
                    { label: "Floor Poss. % (FLOOR%)", getVal: (s: PlayerCompareStat) => s.floorPercent ?? 0, format: (v: number) => (v ? `${v.toFixed(1)}%` : "-") },
                    { label: "Plus/Minus (+/-)", getVal: (s: PlayerCompareStat) => (modePer40 ? s.plusMinusPer40 : s.plusMinusPerGame), format: (v: number) => (v > 0 ? `+${v.toFixed(1)}` : v.toFixed(1)) },
                  ].map((row, rIdx) => {
                    const maxVal = getMax(row.getVal);
                    return (
                      <tr key={rIdx} className="hover:bg-muted/30">
                        <td className="p-3 font-medium">{row.label}</td>
                        {compareStats.map((s) => {
                          const val = row.getVal(s);
                          const isBest = compareStats.length > 1 && val > 0 && val === maxVal;
                          return (
                            <td key={s.playerId} className="p-3 text-center font-mono">
                              <span className={isBest ? "font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded" : ""}>
                                {row.format(val)}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}

                  {/* Category: Playmaking & Rebounding */}
                  <tr className="bg-muted/20 font-semibold text-[11px] text-muted-foreground">
                    <td colSpan={compareStats.length + 1} className="px-3 py-1.5 uppercase tracking-wider">
                      Rebound, Assist & Pertahanan
                    </td>
                  </tr>
                  {[
                    { label: "Rebounds (REB)", getVal: (s: PlayerCompareStat) => (modePer40 ? s.reboundsPer40 : s.reboundsPerGame), format: (v: number) => v.toFixed(1) },
                    { label: "Offensive REB", getVal: (s: PlayerCompareStat) => s.offReboundsPerGame, format: (v: number) => v.toFixed(1) },
                    { label: "Defensive REB", getVal: (s: PlayerCompareStat) => s.defReboundsPerGame, format: (v: number) => v.toFixed(1) },
                    { label: "Assists (AST)", getVal: (s: PlayerCompareStat) => (modePer40 ? s.assistsPer40 : s.assistsPerGame), format: (v: number) => v.toFixed(1) },
                    { label: "Steals (STL)", getVal: (s: PlayerCompareStat) => (modePer40 ? s.stealsPer40 : s.stealsPerGame), format: (v: number) => v.toFixed(1) },
                    { label: "Blocks (BLK)", getVal: (s: PlayerCompareStat) => (modePer40 ? s.blocksPer40 : s.blocksPerGame), format: (v: number) => v.toFixed(1) },
                    { label: "Turnovers (TOV)", getVal: (s: PlayerCompareStat) => (modePer40 ? s.turnoversPer40 : s.turnoversPerGame), format: (v: number) => v.toFixed(1), lowerIsBetter: true },
                  ].map((row, rIdx) => {
                    const vals = compareStats.map(row.getVal);
                    const bestVal = row.lowerIsBetter ? Math.min(...vals) : Math.max(...vals);
                    return (
                      <tr key={rIdx} className="hover:bg-muted/30">
                        <td className="p-3 font-medium">{row.label}</td>
                        {compareStats.map((s) => {
                          const val = row.getVal(s);
                          const isBest = compareStats.length > 1 && val === bestVal;
                          return (
                            <td key={s.playerId} className="p-3 text-center font-mono">
                              <span className={isBest ? "font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded" : ""}>
                                {row.format(val)}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}

                  {/* Category: Akurasi Tembakan Totals */}
                  <tr className="bg-muted/20 font-semibold text-[11px] text-muted-foreground">
                    <td colSpan={compareStats.length + 1} className="px-3 py-1.5 uppercase tracking-wider">
                      Akurasi & Persentase Tembakan
                    </td>
                  </tr>
                  {[
                    { label: "Field Goal (FG%)", getVal: (s: PlayerCompareStat) => s.fgPercent ?? 0, format: (v: number, s: PlayerCompareStat) => `${s.fgMadeTotal}/${s.fgAttemptedTotal} (${v ? v.toFixed(1) : 0}%)` },
                    { label: "2-Point (2P%)", getVal: (s: PlayerCompareStat) => s.twoPtPercent ?? 0, format: (v: number, s: PlayerCompareStat) => `${s.twoPtMadeTotal}/${s.twoPtAttemptedTotal} (${v ? v.toFixed(1) : 0}%)` },
                    { label: "3-Point (3P%)", getVal: (s: PlayerCompareStat) => s.threePtPercent ?? 0, format: (v: number, s: PlayerCompareStat) => `${s.threePtMadeTotal}/${s.threePtAttemptedTotal} (${v ? v.toFixed(1) : 0}%)` },
                    { label: "Free Throw (FT%)", getVal: (s: PlayerCompareStat) => s.ftPercent ?? 0, format: (v: number, s: PlayerCompareStat) => `${s.ftMadeTotal}/${s.ftAttemptedTotal} (${v ? v.toFixed(1) : 0}%)` },
                  ].map((row, rIdx) => {
                    const maxVal = getMax(row.getVal);
                    return (
                      <tr key={rIdx} className="hover:bg-muted/30">
                        <td className="p-3 font-medium">{row.label}</td>
                        {compareStats.map((s) => {
                          const val = row.getVal(s);
                          const isBest = compareStats.length > 1 && val > 0 && val === maxVal;
                          return (
                            <td key={s.playerId} className="p-3 text-center font-mono">
                              <span className={isBest ? "font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded" : ""}>
                                {row.format(val, s)}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}

                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* SECTION 3: Sub-Tabs for Deep Visual Analytics */}
          <Tabs defaultValue="radar" className="w-full">
            <TabsList className="grid w-full grid-cols-3 max-w-md">
              <TabsTrigger value="radar" className="text-xs">
                Radar Gaya Bermain
              </TabsTrigger>
              <TabsTrigger value="shots" className="text-xs">
                Profil Tembakan
              </TabsTrigger>
              <TabsTrigger value="trends" className="text-xs">
                Tren Game Log
              </TabsTrigger>
            </TabsList>

            {/* TAB 1: Radar Chart */}
            <TabsContent value="radar" className="mt-4">
              <Card>
                <CardHeader className="p-4">
                  <CardTitle className="text-sm font-bold">Profil Gaya Bermain (Radar Overlay)</CardTitle>
                  <CardDescription className="text-xs">
                    Perbandingan relatif 6 dimensi performa pemain (skala 0–100 berdasarkan nilai tertinggi grup)
                  </CardDescription>
                </CardHeader>
                <CardContent className="h-[350px] p-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="#374151" />
                      <PolarAngleAxis dataKey="metric" tick={{ fill: "#9ca3af", fontSize: 11 }} />
                      <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: "#6b7280", fontSize: 10 }} />
                      {compareStats.map((s, idx) => (
                        <Radar
                          key={s.playerId}
                          name={s.displayName}
                          dataKey={s.displayName}
                          stroke={PLAYER_COLORS[idx % PLAYER_COLORS.length]}
                          fill={PLAYER_COLORS[idx % PLAYER_COLORS.length]}
                          fillOpacity={0.25}
                        />
                      ))}
                      <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                      <RechartsTooltip />
                    </RadarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </TabsContent>

            {/* TAB 2: Shot Profile Distribution */}
            <TabsContent value="shots" className="mt-4">
              <Card>
                <CardHeader className="p-4">
                  <CardTitle className="text-sm font-bold">Distribusikan Tembakan Berdasarkan Area Lapangan</CardTitle>
                  <CardDescription className="text-xs">
                    Perbandingan volume attempt & persentase akurasi di setiap area tembakan
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4">
                  {shotDistributions.length === 0 ? (
                    <div className="text-center py-8 text-xs text-muted-foreground">
                      Belum ada data lokasi tembakan terdeteksi untuk pemain terpilih di musim ini.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {compareStats.map((player, idx) => {
                        const playerShots = shotDistributions.filter((d) => d.playerId === player.playerId);
                        const color = PLAYER_COLORS[idx % PLAYER_COLORS.length];

                        return (
                          <div key={player.playerId} className="space-y-3 p-3 border rounded-lg bg-card/50">
                            <div className="flex justify-between items-center border-b pb-2">
                              <span className="font-bold text-xs" style={{ color }}>
                                {player.displayName} ({player.teamCode})
                              </span>
                              <span className="text-[11px] text-muted-foreground">
                                Total Shot Attempts: {playerShots.reduce((acc, curr) => acc + curr.attempts, 0)}
                              </span>
                            </div>

                            <div className="space-y-2">
                              {playerShots.map((area) => (
                                <div key={area.areaName} className="space-y-1 text-xs">
                                  <div className="flex justify-between text-[11px]">
                                    <span className="font-medium">{area.areaName}</span>
                                    <span className="font-mono">
                                      {area.made}/{area.attempts} ({area.accuracyPercent ? area.accuracyPercent.toFixed(1) : 0}%) — Share: {area.volumeSharePercent ? area.volumeSharePercent.toFixed(1) : 0}%
                                    </span>
                                  </div>
                                  <div className="w-full bg-muted h-2 rounded-full overflow-hidden">
                                    <div
                                      className="h-full rounded-full transition-all"
                                      style={{
                                        width: `${area.volumeSharePercent ?? 0}%`,
                                        backgroundColor: color,
                                      }}
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* TAB 3: Game Log Trends */}
            <TabsContent value="trends" className="mt-4">
              <Card>
                <CardHeader className="p-4">
                  <CardTitle className="text-sm font-bold">Tren Poin 10 Pertandingan Terakhir</CardTitle>
                  <CardDescription className="text-xs">
                    Perjalanan perolehan poin game-by-game antar pemain terpilih
                  </CardDescription>
                </CardHeader>
                <CardContent className="h-[350px] p-2">
                  {trendChartData.length === 0 ? (
                    <div className="text-center py-12 text-xs text-muted-foreground">
                      Tidak ada data log pertandingan terakhir.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={trendChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                        <XAxis dataKey="date" tick={{ fill: "#9ca3af", fontSize: 11 }} />
                        <YAxis tick={{ fill: "#9ca3af", fontSize: 11 }} />
                        <RechartsTooltip />
                        <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                        {compareStats.map((s, idx) => (
                          <Line
                            key={s.playerId}
                            type="monotone"
                            dataKey={s.displayName}
                            stroke={PLAYER_COLORS[idx % PLAYER_COLORS.length]}
                            strokeWidth={2}
                            dot={{ r: 4 }}
                          />
                        ))}
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
