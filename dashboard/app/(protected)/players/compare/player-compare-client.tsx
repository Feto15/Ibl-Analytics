"use client";

import { useState, useTransition, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Users,
  Search,
  X,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  TrendingUp,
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

const PLAYER_COLORS = ["#10b981", "#3b82f6", "#f97316", "#8b5cf6"]; // Emerald, Blue, Orange, Purple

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
  const [matrixSortKey, setMatrixSortKey] = useState<string | null>(null);
  const [matrixSortDir, setMatrixSortDir] = useState<"asc" | "desc">("desc");
  const [trendMetric, setTrendMetric] = useState<"points" | "rebounds" | "assists" | "efficiency" | "plusMinus">("points");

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
  const getBestVal = (getter: (s: PlayerCompareStat) => number, lowerIsBetter = false) => {
    if (compareStats.length === 0) return 0;
    const vals = compareStats.map(getter);
    return lowerIsBetter ? Math.min(...vals) : Math.max(...vals);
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

  // Organize Game Trends per Player Chronologically (Game 1 .. Game N)
  const playerGameMap = useMemo(() => {
    const map = new Map<number, PlayerGameTrendRow[]>();
    compareStats.forEach((s) => {
      const pGames = gameTrends
        .filter((t) => t.playerId === s.playerId)
        .sort((a, b) => (a.gameDate && b.gameDate ? a.gameDate.localeCompare(b.gameDate) : a.gameId - b.gameId));
      map.set(s.playerId, pGames);
    });
    return map;
  }, [compareStats, gameTrends]);

  const maxGames = useMemo(() => {
    return Math.max(0, ...Array.from(playerGameMap.values()).map((list) => list.length));
  }, [playerGameMap]);

  // Build Chronological Side-by-Side Trend Chart Data
  const trendChartData = useMemo(() => {
    return Array.from({ length: maxGames }, (_, idx) => {
      const item: Record<string, string | number> = {
        gameLabel: `Game ${idx + 1}`,
      };

      compareStats.forEach((s) => {
        const list = playerGameMap.get(s.playerId) || [];
        const g = list[idx];
        if (g) {
          item[s.displayName] = g[trendMetric];
        }
      });

      return item;
    });
  }, [maxGames, compareStats, playerGameMap, trendMetric]);

  // Matrix Column Definitions for Horizontal Comparison Table
  const matrixColumns = [
    // ROLE
    { group: "ROLE", key: "gp", label: "GP", getVal: (s: PlayerCompareStat) => s.gamesPlayed, format: (v: number) => String(v) },
    { group: "ROLE", key: "mpg", label: "MPG", getVal: (s: PlayerCompareStat) => s.minutesPerGame, format: (v: number) => v.toFixed(1) },
    { group: "ROLE", key: "floor", label: "FLOOR%", getVal: (s: PlayerCompareStat) => s.floorPercent ?? 0, format: (v: number) => (v ? `${v.toFixed(1)}%` : "-") },

    // ESTIMATED IMPACT
    { group: "IMPACT", key: "pts", label: "PTS", getVal: (s: PlayerCompareStat) => (modePer40 ? s.pointsPer40 : s.pointsPerGame), format: (v: number) => v.toFixed(1) },
    { group: "IMPACT", key: "eff", label: "EFF", getVal: (s: PlayerCompareStat) => (modePer40 ? s.efficiencyPer40 : s.efficiencyPerGame), format: (v: number) => v.toFixed(1) },
    { group: "IMPACT", key: "pm", label: "+/-", getVal: (s: PlayerCompareStat) => (modePer40 ? s.plusMinusPer40 : s.plusMinusPerGame), format: (v: number) => (v > 0 ? `+${v.toFixed(1)}` : v.toFixed(1)) },

    // EFFICIENCY
    { group: "EFFICIENCY", key: "ts", label: "TS%", getVal: (s: PlayerCompareStat) => s.tsPercent ?? 0, format: (v: number) => (v ? `${v.toFixed(1)}%` : "-") },
    { group: "EFFICIENCY", key: "efg", label: "EFG%", getVal: (s: PlayerCompareStat) => s.efgPercent ?? 0, format: (v: number) => (v ? `${v.toFixed(1)}%` : "-") },

    // SHOOTING
    { group: "SHOOTING", key: "fg", label: "FG%", getVal: (s: PlayerCompareStat) => s.fgPercent ?? 0, format: (v: number) => (v ? `${v.toFixed(1)}%` : "-") },
    { group: "SHOOTING", key: "2pt", label: "2PT%", getVal: (s: PlayerCompareStat) => s.twoPtPercent ?? 0, format: (v: number) => (v ? `${v.toFixed(1)}%` : "-") },
    { group: "SHOOTING", key: "3pt", label: "3PT%", getVal: (s: PlayerCompareStat) => s.threePtPercent ?? 0, format: (v: number) => (v ? `${v.toFixed(1)}%` : "-") },
    { group: "SHOOTING", key: "ft", label: "FT%", getVal: (s: PlayerCompareStat) => s.ftPercent ?? 0, format: (v: number) => (v ? `${v.toFixed(1)}%` : "-") },

    // REBS
    { group: "REBS", key: "orb", label: "ORB", getVal: (s: PlayerCompareStat) => s.offReboundsPerGame, format: (v: number) => v.toFixed(1) },
    { group: "REBS", key: "drb", label: "DRB", getVal: (s: PlayerCompareStat) => s.defReboundsPerGame, format: (v: number) => v.toFixed(1) },
    { group: "REBS", key: "reb", label: "REB", getVal: (s: PlayerCompareStat) => (modePer40 ? s.reboundsPer40 : s.reboundsPerGame), format: (v: number) => v.toFixed(1) },

    // HANDLE
    { group: "HANDLE", key: "ast", label: "AST", getVal: (s: PlayerCompareStat) => (modePer40 ? s.assistsPer40 : s.assistsPerGame), format: (v: number) => v.toFixed(1) },
    { group: "HANDLE", key: "tov", label: "TOV", getVal: (s: PlayerCompareStat) => (modePer40 ? s.turnoversPer40 : s.turnoversPerGame), format: (v: number) => v.toFixed(1), lowerIsBetter: true },

    // DEFENSE
    { group: "DEFENSE", key: "stl", label: "STL", getVal: (s: PlayerCompareStat) => (modePer40 ? s.stealsPer40 : s.stealsPerGame), format: (v: number) => v.toFixed(1) },
    { group: "DEFENSE", key: "blk", label: "BLK", getVal: (s: PlayerCompareStat) => (modePer40 ? s.blocksPer40 : s.blocksPerGame), format: (v: number) => v.toFixed(1) },
  ];

  const handleMatrixSort = (key: string) => {
    if (matrixSortKey === key) {
      setMatrixSortDir((current) => (current === "desc" ? "asc" : "desc"));
      return;
    }
    setMatrixSortKey(key);
    setMatrixSortDir(key === "player" ? "asc" : "desc");
  };

  const matrixSortIcon = (key: string) => {
    if (matrixSortKey !== key) {
      return <ArrowUpDown className="size-3 text-muted-foreground/60" />;
    }
    return matrixSortDir === "asc" ? (
      <ArrowUp className="size-3" />
    ) : (
      <ArrowDown className="size-3" />
    );
  };

  const sortedCompareStats = [...compareStats];
  if (matrixSortKey) {
    const sortColumn = matrixColumns.find((column) => column.key === matrixSortKey);
    sortedCompareStats.sort((left, right) => {
      const comparison = sortColumn
        ? sortColumn.getVal(left) - sortColumn.getVal(right)
        : left.displayName.localeCompare(right.displayName, "id");
      if (comparison !== 0) {
        return matrixSortDir === "asc" ? comparison : -comparison;
      }
      return left.displayName.localeCompare(right.displayName, "id");
    });
  }

  const playerColors = new Map(
    compareStats.map((player, index) => [
      player.playerId,
      PLAYER_COLORS[index % PLAYER_COLORS.length],
    ])
  );

  return (
    <div className="space-y-6">
      {/* Top Header & Navigation Tabs */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl flex items-center gap-2">
            <Users className="size-6 text-primary shrink-0" />
            <span>Perbandingan Pemain</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Bandingkan statistik head-to-head, efisiensi, dan grafik radar gaya bermain antar pemain IBL.
          </p>
        </div>
      </div>

      <PlayerNavTabs />

      {/* Control Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-card border rounded-lg p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* Season Filter */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="font-semibold text-muted-foreground">Musim:</span>
            <Select
              value={String(currentSeason)}
              onValueChange={(val) => updateUrl(selectedPlayerIds, Number(val), currentMinGames)}
            >
              <SelectTrigger className="h-8 text-xs w-[110px]">
                <SelectValue placeholder="Musim" />
              </SelectTrigger>
              <SelectContent>
                {seasons.map((s) => (
                  <SelectItem key={s.seasonYear} value={String(s.seasonYear)}>
                    {s.seasonYear}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Min Games Filter */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="font-semibold text-muted-foreground">Min Game:</span>
            <Select
              value={String(currentMinGames)}
              onValueChange={(val) => updateUrl(selectedPlayerIds, currentSeason, Number(val))}
            >
              <SelectTrigger className="h-8 text-xs w-[120px]">
                <SelectValue placeholder="Min GP" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">Semua Game (&gt; 0)</SelectItem>
                <SelectItem value="5">Min 5 GP</SelectItem>
                <SelectItem value="10">Min 10 GP</SelectItem>
                <SelectItem value="15">Min 15 GP</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Add Player Search Input */}
        <div className="relative w-full sm:w-auto min-w-[240px]">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
            <Input
              type="text"
              placeholder={
                selectedPlayerIds.length >= 4
                  ? "Maksimal 4 pemain"
                  : "Cari & Tambah Pemain..."
              }
              disabled={selectedPlayerIds.length >= 4}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setIsSearchOpen(true);
              }}
              onFocus={() => setIsSearchOpen(true)}
              className="h-8 pl-8 text-xs"
            />
          </div>

          {/* Search Dropdown Results */}
          {isSearchOpen && searchQuery.trim() !== "" && (
            <div className="absolute left-0 right-0 top-9 z-50 max-h-60 overflow-y-auto rounded-md border bg-popover text-popover-foreground shadow-md">
              {filteredOptions.length === 0 ? (
                <div className="p-3 text-center text-xs text-muted-foreground">
                  Pemain tidak ditemukan.
                </div>
              ) : (
                filteredOptions.slice(0, 10).map((opt) => (
                  <button
                    key={opt.playerId}
                    type="button"
                    onClick={() => handleAddPlayer(opt.playerId)}
                    className="w-full px-3 py-2 text-left text-xs hover:bg-accent hover:text-accent-foreground flex items-center justify-between transition-colors border-b last:border-0"
                  >
                    <span className="font-semibold">{opt.displayName}</span>
                    <span className="font-mono text-[11px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                      {opt.teamCode}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Selected Players Chips */}
      {compareStats.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">Pemain Terpilih:</span>
          {compareStats.map((s, idx) => {
            const color = PLAYER_COLORS[idx % PLAYER_COLORS.length];
            return (
              <Badge
                key={s.playerId}
                variant="outline"
                className="gap-1.5 py-1 px-2.5 text-xs font-medium border-2"
                style={{ borderColor: color }}
              >
                <span className="size-2 rounded-full inline-block" style={{ backgroundColor: color }} />
                <span>{s.displayName} ({s.teamCode})</span>
                <button
                  type="button"
                  onClick={() => handleRemovePlayer(s.playerId)}
                  className="hover:text-destructive transition-colors ml-1"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            );
          })}
        </div>
      )}

      {/* Main Content View */}
      {compareStats.length === 0 ? (
        <Card className="border shadow-xs">
          <CardContent className="py-12 text-center space-y-3">
            <Users className="mx-auto size-10 text-muted-foreground/60" />
            <div className="space-y-1">
              <h3 className="text-base font-semibold">Belum Ada Pemain Terpilih</h3>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                Gunakan kolom pencarian di atas untuk memilih hingga 4 pemain IBL dan membandingkan performanya.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* MAIN COMPARATIVE MATRIX TABLE (Horizontal Layout like DunksAndThrees) */}
          <Card className="border shadow-xs overflow-hidden">
            <CardHeader className="p-4 border-b bg-muted/20 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <BarChart3 className="size-4 text-emerald-500" />
                  <span>Matriks Perbandingan Pemain (Horizontal Matrix)</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  Perbandingan statistik side-by-side per baris pemain. Nilai tertinggi grup disorot warna hijau.
                </CardDescription>
              </div>

              {/* Toggle Mode Per Game / Per 40 Mins */}
              <div className="flex items-center gap-1">
                <span className="text-xs font-medium text-muted-foreground mr-1">Mode:</span>
                <Button
                  size="sm"
                  variant={!modePer40 ? "default" : "outline"}
                  className="h-7 text-xs px-2.5"
                  onClick={() => setModePer40(false)}
                >
                  Per Game
                </Button>
                <Button
                  size="sm"
                  variant={modePer40 ? "default" : "outline"}
                  className="h-7 text-xs px-2.5"
                  onClick={() => setModePer40(true)}
                >
                  Per 40 Mins
                </Button>
              </div>
            </CardHeader>

            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  {/* Category Super-Headers */}
                  <tr className="border-b bg-muted/40 text-[10px] uppercase font-bold tracking-wider text-muted-foreground divide-x divide-border/60">
                    <th className="p-2 text-left min-w-[200px]">PLAYER</th>
                    <th colSpan={3} className="p-2 text-center bg-muted/60">ROLE</th>
                    <th colSpan={3} className="p-2 text-center bg-muted/40">ESTIMATED IMPACT</th>
                    <th colSpan={2} className="p-2 text-center bg-muted/60">EFFICIENCY</th>
                    <th colSpan={4} className="p-2 text-center bg-muted/40">SHOOTING</th>
                    <th colSpan={3} className="p-2 text-center bg-muted/60">REBS</th>
                    <th colSpan={2} className="p-2 text-center bg-muted/40">HANDLE</th>
                    <th colSpan={2} className="p-2 text-center bg-muted/60">DEFENSE</th>
                  </tr>

                  {/* Sub-Metrics Headers */}
                  <tr className="border-b text-[11px] font-semibold text-muted-foreground divide-x divide-border/60 bg-muted/20">
                    <th
                      className="p-1 text-left"
                      aria-sort={
                        matrixSortKey === "player"
                          ? matrixSortDir === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                    >
                      <button
                        type="button"
                        className="flex h-8 w-full items-center gap-1.5 px-1.5 text-left hover:text-foreground"
                        onClick={() => handleMatrixSort("player")}
                        title="Urutkan berdasarkan nama pemain"
                      >
                        <span>NAMA PEMAIN</span>
                        {matrixSortIcon("player")}
                      </button>
                    </th>
                    {matrixColumns.map((col) => (
                      <th
                        key={col.key}
                        className="p-1 text-center font-mono font-bold w-16"
                        aria-sort={
                          matrixSortKey === col.key
                            ? matrixSortDir === "asc"
                              ? "ascending"
                              : "descending"
                            : "none"
                        }
                      >
                        <button
                          type="button"
                          className="flex h-8 w-full items-center justify-center gap-1 hover:text-foreground"
                          onClick={() => handleMatrixSort(col.key)}
                          title={`Urutkan berdasarkan ${col.label}`}
                        >
                          <span>{col.label}</span>
                          {matrixSortIcon(col.key)}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-border">
                  {sortedCompareStats.map((s) => {
                    const color = playerColors.get(s.playerId) ?? PLAYER_COLORS[0];
                    const isSmallSample = s.gamesPlayed < 5 || s.totalMinutesSeconds < 3000;

                    return (
                      <tr key={s.playerId} className="hover:bg-muted/30 transition-colors divide-x divide-border/60">
                        {/* Player Cell */}
                        <td className="p-3 font-medium flex items-center justify-between gap-2 min-w-[200px]">
                          <div className="flex items-center gap-2">
                            <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                            <div>
                              <div className="font-bold text-sm flex items-center gap-1.5">
                                <span>{s.displayName}</span>
                                {isSmallSample && (
                                  <AlertTriangle className="size-3 text-amber-500 inline shrink-0" />
                                )}
                              </div>
                              <div className="text-[11px] text-muted-foreground font-mono">
                                {s.teamCode} • {s.category === "import" ? "Impor" : "Lokal"}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemovePlayer(s.playerId)}
                            className="text-muted-foreground hover:text-destructive p-1 transition-colors"
                            title="Hapus Pemain"
                          >
                            <X className="size-3.5" />
                          </button>
                        </td>

                        {/* Metric Value Cells */}
                        {matrixColumns.map((col) => {
                          const val = col.getVal(s);
                          const bestVal = getBestVal(col.getVal, col.lowerIsBetter);
                          const isBest = compareStats.length > 1 && val === bestVal;

                          return (
                            <td key={col.key} className="p-2.5 text-center font-mono text-xs">
                              <span
                                className={
                                  isBest
                                    ? "font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 dark:bg-emerald-500/20 px-2 py-0.5 rounded"
                                    : ""
                                }
                              >
                                {col.format(val)}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>

                {/* Mirrored Repeating Bottom Header */}
                <tfoot>
                  <tr className="border-t border-b text-[11px] font-semibold text-muted-foreground divide-x divide-border/60 bg-muted/20">
                    <th className="p-1 text-left">
                      <button
                        type="button"
                        className="flex h-8 w-full items-center gap-1.5 px-1.5 text-left hover:text-foreground"
                        onClick={() => handleMatrixSort("player")}
                        title="Urutkan berdasarkan nama pemain"
                      >
                        <span>NAMA PEMAIN</span>
                        {matrixSortIcon("player")}
                      </button>
                    </th>
                    {matrixColumns.map((col) => (
                      <th key={col.key} className="p-1 text-center font-mono font-bold">
                        <button
                          type="button"
                          className="flex h-8 w-full items-center justify-center gap-1 hover:text-foreground"
                          onClick={() => handleMatrixSort(col.key)}
                          title={`Urutkan berdasarkan ${col.label}`}
                        >
                          <span>{col.label}</span>
                          {matrixSortIcon(col.key)}
                        </button>
                      </th>
                    ))}
                  </tr>
                  <tr className="border-b bg-muted/40 text-[10px] uppercase font-bold tracking-wider text-muted-foreground divide-x divide-border/60">
                    <th className="p-2 text-left">PLAYER</th>
                    <th colSpan={3} className="p-2 text-center bg-muted/60">ROLE</th>
                    <th colSpan={3} className="p-2 text-center bg-muted/40">ESTIMATED IMPACT</th>
                    <th colSpan={2} className="p-2 text-center bg-muted/60">EFFICIENCY</th>
                    <th colSpan={4} className="p-2 text-center bg-muted/40">SHOOTING</th>
                    <th colSpan={3} className="p-2 text-center bg-muted/60">REBS</th>
                    <th colSpan={2} className="p-2 text-center bg-muted/40">HANDLE</th>
                    <th colSpan={2} className="p-2 text-center bg-muted/60">DEFENSE</th>
                  </tr>
                </tfoot>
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
              <Card className="border shadow-xs">
                <CardHeader className="p-4">
                  <CardTitle className="text-sm font-bold">Profil Gaya Bermain Advanced (%) Overlay</CardTitle>
                  <CardDescription className="text-xs">
                    Perbandingan 10 dimensi performa pemain yang diskalakan (0–100%) terhadap benchmark liga IBL.
                  </CardDescription>
                </CardHeader>
                <CardContent className="h-[380px] p-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="currentColor" className="text-border" />
                      <PolarAngleAxis dataKey="metric" tick={{ fill: "currentColor", fontSize: 11 }} className="text-muted-foreground" />
                      <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 10 }} />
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
              <Card className="border shadow-xs">
                <CardHeader className="p-4">
                  <CardTitle className="text-sm font-bold">Distribusi Tembakan Berdasarkan Area Lapangan</CardTitle>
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
                              <span className="text-[11px] text-muted-foreground font-mono">
                                Total Shot Attempts: {playerShots.reduce((acc, curr) => acc + curr.attempts, 0)}
                              </span>
                            </div>

                            <div className="space-y-2">
                              {playerShots.map((area) => (
                                <div key={area.areaName} className="space-y-1 text-xs">
                                  <div className="flex justify-between text-[11px]">
                                    <span className="font-medium">{area.areaName}</span>
                                    <span className="font-mono text-emerald-600 dark:text-emerald-400">
                                      {area.made}/{area.attempts} FGM (
                                      {area.accuracyPercent !== null ? `${area.accuracyPercent.toFixed(1)}%` : "-"})
                                    </span>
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
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* TAB 3: Side-by-Side Recent Game Trends & Game Log Comparison Matrix */}
            <TabsContent value="trends" className="mt-4 space-y-4">
              <Card className="border shadow-xs">
                <CardHeader className="p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="text-sm font-bold flex items-center gap-2">
                      <TrendingUp className="size-4 text-primary" />
                      <span>Grafik Perbandingan Tren Game Log (Side-by-Side)</span>
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Perbandingan kronologis pertandingan ke-1 hingga ke-{maxGames} antar pemain terpilih.
                    </CardDescription>
                  </div>

                  {/* Metric Switcher Toggle */}
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-xs font-semibold text-muted-foreground mr-1">Metrik:</span>
                    <Button
                      size="sm"
                      variant={trendMetric === "points" ? "default" : "outline"}
                      className="h-7 text-xs px-2"
                      onClick={() => setTrendMetric("points")}
                    >
                      PTS
                    </Button>
                    <Button
                      size="sm"
                      variant={trendMetric === "rebounds" ? "default" : "outline"}
                      className="h-7 text-xs px-2"
                      onClick={() => setTrendMetric("rebounds")}
                    >
                      REB
                    </Button>
                    <Button
                      size="sm"
                      variant={trendMetric === "assists" ? "default" : "outline"}
                      className="h-7 text-xs px-2"
                      onClick={() => setTrendMetric("assists")}
                    >
                      AST
                    </Button>
                    <Button
                      size="sm"
                      variant={trendMetric === "efficiency" ? "default" : "outline"}
                      className="h-7 text-xs px-2"
                      onClick={() => setTrendMetric("efficiency")}
                    >
                      EFF
                    </Button>
                    <Button
                      size="sm"
                      variant={trendMetric === "plusMinus" ? "default" : "outline"}
                      className="h-7 text-xs px-2"
                      onClick={() => setTrendMetric("plusMinus")}
                    >
                      +/-
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="h-[360px] p-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendChartData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="gameLabel" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <RechartsTooltip />
                      <Legend />
                      {compareStats.map((s, idx) => (
                        <Line
                          key={s.playerId}
                          type="monotone"
                          dataKey={s.displayName}
                          stroke={PLAYER_COLORS[idx % PLAYER_COLORS.length]}
                          strokeWidth={2.5}
                          dot={{ r: 4 }}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Side-by-Side Match-by-Match Game Log Table */}
              <Card className="border shadow-xs overflow-hidden">
                <CardHeader className="p-4 border-b bg-muted/20">
                  <CardTitle className="text-sm font-bold">Tabel Perbandingan Game Log Match-by-Match</CardTitle>
                  <CardDescription className="text-xs">
                    Rincian statistik pertandingan kronologis terakhir per pemain terpilih.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0 overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b bg-muted/40 text-[11px] font-semibold text-muted-foreground divide-x divide-border/60">
                        <th className="p-2.5 text-center w-20">MATCH #</th>
                        {compareStats.map((s, idx) => (
                          <th
                            key={s.playerId}
                            className="p-2.5 text-left font-bold"
                            style={{ color: PLAYER_COLORS[idx % PLAYER_COLORS.length] }}
                          >
                            {s.displayName} ({s.teamCode})
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {Array.from({ length: maxGames }, (_, idx) => (
                        <tr key={idx} className="hover:bg-muted/30 transition-colors divide-x divide-border/60">
                          <td className="p-2.5 text-center font-mono font-bold text-muted-foreground bg-muted/20">
                            Game {idx + 1}
                          </td>
                          {compareStats.map((s) => {
                            const list = playerGameMap.get(s.playerId) || [];
                            const g = list[idx];

                            if (!g) {
                              return (
                                <td key={s.playerId} className="p-2.5 text-muted-foreground text-center italic">
                                  -
                                </td>
                              );
                            }

                            return (
                              <td key={s.playerId} className="p-2.5 space-y-0.5">
                                <div className="flex items-center justify-between font-mono font-semibold">
                                  <span className="text-emerald-600 dark:text-emerald-400">
                                    {g.points} PTS • {g.rebounds} REB • {g.assists} AST
                                  </span>
                                  <span className="text-muted-foreground text-[11px]">
                                    EFF: {g.efficiency}
                                  </span>
                                </div>
                                <div className="text-[11px] text-muted-foreground flex justify-between">
                                  <span>{g.opponentTeamCode ? `vs ${g.opponentTeamCode}` : "IBL Match"}</span>
                                  <span>
                                    {g.gameDate
                                      ? new Date(g.gameDate).toLocaleDateString("id-ID", {
                                          month: "short",
                                          day: "numeric",
                                        })
                                      : ""}
                                  </span>
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}
