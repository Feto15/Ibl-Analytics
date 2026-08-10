"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  Activity,
  Search,
  SlidersHorizontal,
  Trophy,
  Flame,
  Info,
  ArrowUpDown,
  Target,
  ShieldCheck,
  RefreshCw,
  CircleDot,
  ExternalLink,
  BookOpenText,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard } from "@/components/ibl/kpi-card";
import { SectionCard } from "@/components/ibl/section-card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PlayerCategoryBadge } from "@/components/ibl/badges";
import type {
  AdvancedBpmDataset,
  IndividualRatingData,
  TeamFourFactors,
} from "@/lib/db/queries/advanced-bpm";
import {
  ScatterChart,
  Scatter,
  Cell,
  XAxis,
  YAxis,
  ZAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";

interface AdvancedClientProps {
  dataset: AdvancedBpmDataset;
}

type SortField =
  | "rank"
  | "playerName"
  | "teamCode"
  | "gamesPlayed"
  | "mpg"
  | "ppg"
  | "rpg"
  | "apg"
  | "estimatedPos"
  | "obpm"
  | "dbpm"
  | "bpm"
  | "vorp"
  | "bpmPercentile"
  | "orapm"
  | "drapm"
  | "rapm"
  | "rapmPercentile"
  | "stintMinutes";

type FourFactorMode = "offense" | "defense";
type FourFactorKey = "efg" | "turnover" | "rebound" | "freeThrowRate";
type RatingSortField =
  | "playerName"
  | "teamCode"
  | "gamesPlayed"
  | "minutes"
  | "offensiveRating"
  | "defensiveRating"
  | "floorPercent"
  | "stopPercent";

interface FourFactorDefinition {
  key: FourFactorKey;
  label: string;
  weight: number;
  higherIsBetter: boolean;
  value: (team: TeamFourFactors) => number;
}

const factorIcons = {
  efg: Target,
  turnover: ShieldCheck,
  rebound: RefreshCw,
  freeThrowRate: CircleDot,
} satisfies Record<FourFactorKey, typeof Target>;

function ReliabilityLabel({ level }: { level: "low" | "medium" | "high" | null }) {
  if (!level) return <span className="text-muted-foreground">-</span>;
  const label = { low: "Rendah", medium: "Sedang", high: "Tinggi" }[level];
  const className = {
    low: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400",
    medium: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
    high: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  }[level];
  return (
    <span className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-medium ${className}`}>
      {label}
    </span>
  );
}

function RatingStatusLabel({ player }: { player: IndividualRatingData }) {
  if (player.status === "passed") {
    return (
      <span className="inline-flex rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
        Valid
      </span>
    );
  }
  return (
    <span
      className="inline-flex rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-400"
      title={player.issues.join(", ")}
    >
      Review
    </span>
  );
}

function ratingNumber(value: number | null, digits = 1): string {
  return value === null ? "-" : value.toFixed(digits);
}

function ratingPercent(value: number | null): string {
  return value === null ? "-" : `${value.toFixed(1)}%`;
}

export function AdvancedClient({ dataset }: AdvancedClientProps) {
  // Individual Ratings filters
  const [ratingSearch, setRatingSearch] = useState("");
  const [ratingTeam, setRatingTeam] = useState("ALL");
  const [ratingCategory, setRatingCategory] = useState<"ALL" | "LOCAL" | "IMPORT">("ALL");
  const [ratingMinMinutes, setRatingMinMinutes] = useState(200);
  const [ratingReview, setRatingReview] = useState<"PASSED" | "ALL" | "REVIEW">("PASSED");
  const [ratingSortField, setRatingSortField] = useState<RatingSortField>("offensiveRating");
  const [ratingSortAsc, setRatingSortAsc] = useState(false);

  // BPM Filters
  const [bpmMode, setBpmMode] = useState<"FINAL" | "RAW">("FINAL");
  const [bpmSearch, setBpmSearch] = useState("");
  const [bpmTeam, setBpmTeam] = useState("ALL");
  const [bpmCategory, setBpmCategory] = useState<"ALL" | "LOCAL" | "IMPORT">("ALL");
  const [bpmMinGp, setBpmMinGp] = useState<number>(10);
  const [bpmMinMpg, setBpmMinMpg] = useState<number>(10);
  const [bpmSortField, setBpmSortField] = useState<SortField>("bpm");
  const [bpmSortAsc, setBpmSortAsc] = useState(false);

  // RAPM Filters
  const [rapmSearch, setRapmSearch] = useState("");
  const [rapmTeam, setRapmTeam] = useState("ALL");
  const [rapmCategory, setRapmCategory] = useState<"ALL" | "LOCAL" | "IMPORT">("ALL");
  const [rapmMinStint, setRapmMinStint] = useState<number>(15);
  const [rapmSortField, setRapmSortField] = useState<SortField>("rapm");
  const [rapmSortAsc, setRapmSortAsc] = useState(false);

  // Four Factors controls
  const [fourFactorMode, setFourFactorMode] = useState<FourFactorMode>("offense");
  const [fourFactorSort, setFourFactorSort] = useState<FourFactorKey>("efg");
  const [fourFactorBestFirst, setFourFactorBestFirst] = useState(true);

  // Highlighting selected player
  const [highlightedPlayer, setHighlightedPlayer] = useState<string | null>(null);

  const filteredRatings = useMemo(() => {
    return dataset.individualRatings.filter((player) => {
      if (player.minutes < ratingMinMinutes) return false;
      if (ratingTeam !== "ALL" && !player.teamCodes.includes(ratingTeam)) return false;
      if (ratingCategory === "LOCAL" && player.category !== "local") return false;
      if (ratingCategory === "IMPORT" && player.category !== "import") return false;
      if (ratingReview === "PASSED" && player.status !== "passed") return false;
      if (ratingReview === "REVIEW" && player.status !== "needs_review") return false;
      if (ratingSearch.trim()) {
        const query = ratingSearch.toLowerCase();
        const matchesName = player.playerName.toLowerCase().includes(query);
        const matchesTeam = player.teamCodes.some((team) =>
          team.toLowerCase().includes(query),
        );
        if (!matchesName && !matchesTeam) return false;
      }
      return true;
    });
  }, [
    dataset.individualRatings,
    ratingCategory,
    ratingMinMinutes,
    ratingReview,
    ratingSearch,
    ratingTeam,
  ]);

  const sortedRatings = useMemo(() => {
    const rows = [...filteredRatings];
    rows.sort((a, b) => {
      const valueA = a[ratingSortField];
      const valueB = b[ratingSortField];
      if (valueA === null) return 1;
      if (valueB === null) return -1;
      if (typeof valueA === "string" && typeof valueB === "string") {
        return ratingSortAsc
          ? valueA.localeCompare(valueB)
          : valueB.localeCompare(valueA);
      }
      return ratingSortAsc
        ? Number(valueA) - Number(valueB)
        : Number(valueB) - Number(valueA);
    });
    return rows;
  }, [filteredRatings, ratingSortAsc, ratingSortField]);

  const topOffensiveRating = useMemo(() => {
    return [...filteredRatings]
      .filter((player) => player.offensiveRating !== null)
      .sort(
        (a, b) =>
          (b.offensiveRating ?? Number.NEGATIVE_INFINITY)
          - (a.offensiveRating ?? Number.NEGATIVE_INFINITY),
      )[0] ?? null;
  }, [filteredRatings]);

  const topDefensiveRating = useMemo(() => {
    return [...filteredRatings]
      .filter((player) => player.defensiveRating !== null)
      .sort(
        (a, b) =>
          (a.defensiveRating ?? Number.POSITIVE_INFINITY)
          - (b.defensiveRating ?? Number.POSITIVE_INFINITY),
      )[0] ?? null;
  }, [filteredRatings]);

  const toggleRatingSort = (field: RatingSortField) => {
    if (ratingSortField === field) {
      setRatingSortAsc((current) => !current);
      return;
    }
    setRatingSortField(field);
    setRatingSortAsc(
      field === "defensiveRating"
      || field === "playerName"
      || field === "teamCode",
    );
  };

  // Filtered BPM Data
  const filteredBpmPlayers = useMemo(() => {
    return dataset.players.filter((p) => {
      if (p.gamesPlayed < bpmMinGp) return false;
      if (p.mpg < bpmMinMpg) return false;
      if (bpmTeam !== "ALL" && p.teamCode !== bpmTeam) return false;
      if (bpmCategory === "LOCAL" && p.category !== "local") return false;
      if (bpmCategory === "IMPORT" && p.category !== "import") return false;

      if (bpmSearch.trim()) {
        const q = bpmSearch.toLowerCase();
        const matchName = p.playerName.toLowerCase().includes(q);
        const matchTeam = p.teamCode.toLowerCase().includes(q);
        if (!matchName && !matchTeam) return false;
      }
      return true;
    });
  }, [dataset.players, bpmMinGp, bpmMinMpg, bpmTeam, bpmCategory, bpmSearch]);

  // Sorted BPM Players
  const sortedBpmPlayers = useMemo(() => {
    const list = [...filteredBpmPlayers];
    list.sort((a, b) => {
      let valA: number | string = 0;
      let valB: number | string = 0;

      if (bpmSortField === "playerName") {
        valA = a.playerName;
        valB = b.playerName;
      } else if (bpmSortField === "teamCode") {
        valA = a.teamCode;
        valB = b.teamCode;
      } else if (bpmSortField === "bpm") {
        valA = bpmMode === "FINAL" ? a.bpm : a.rawBpm;
        valB = bpmMode === "FINAL" ? b.bpm : b.rawBpm;
      } else if (bpmSortField === "obpm") {
        valA = bpmMode === "FINAL" ? a.obpm : a.rawObpm;
        valB = bpmMode === "FINAL" ? b.obpm : b.rawObpm;
      } else if (bpmSortField === "dbpm") {
        valA = bpmMode === "FINAL" ? a.dbpm : a.rawDbpm;
        valB = bpmMode === "FINAL" ? b.dbpm : b.rawDbpm;
      } else if (bpmSortField === "vorp") {
        valA = a.vorp;
        valB = b.vorp;
      } else if (bpmSortField === "rank") {
        valA = bpmMode === "FINAL" ? a.bpm : a.rawBpm;
        valB = bpmMode === "FINAL" ? b.bpm : b.rawBpm;
      } else {
        valA = (a as unknown as Record<string, number>)[bpmSortField] ?? 0;
        valB = (b as unknown as Record<string, number>)[bpmSortField] ?? 0;
      }

      if (typeof valA === "string" && typeof valB === "string") {
        return bpmSortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return bpmSortAsc ? (valA as number) - (valB as number) : (valB as number) - (valA as number);
    });
    return list;
  }, [filteredBpmPlayers, bpmSortField, bpmSortAsc, bpmMode]);

  // Top Leaders for BPM KPIs
  const topVorpPlayer = useMemo(() => {
    if (filteredBpmPlayers.length === 0 || bpmMode === "RAW") return null;
    return [...filteredBpmPlayers].sort((a, b) => b.vorp - a.vorp)[0];
  }, [filteredBpmPlayers, bpmMode]);

  const topBpmPlayer = useMemo(() => {
    if (filteredBpmPlayers.length === 0) return null;
    return [...filteredBpmPlayers].sort((a, b) =>
      bpmMode === "FINAL" ? b.bpm - a.bpm : b.rawBpm - a.rawBpm,
    )[0];
  }, [filteredBpmPlayers, bpmMode]);

  // Filtered RAPM Data
  const filteredRapmPlayers = useMemo(() => {
    return dataset.players.filter((p) => {
      if (p.stintMinutes < rapmMinStint) return false;
      if (rapmTeam !== "ALL" && p.teamCode !== rapmTeam) return false;
      if (rapmCategory === "LOCAL" && p.category !== "local") return false;
      if (rapmCategory === "IMPORT" && p.category !== "import") return false;
      if (rapmSearch.trim()) {
        const q = rapmSearch.toLowerCase();
        const matchName = p.playerName.toLowerCase().includes(q);
        const matchTeam = p.teamCode.toLowerCase().includes(q);
        if (!matchName && !matchTeam) return false;
      }
      return true;
    });
  }, [dataset.players, rapmMinStint, rapmTeam, rapmCategory, rapmSearch]);

  // Sorted RAPM Players
  const sortedRapmPlayers = useMemo(() => {
    const list = [...filteredRapmPlayers];
    list.sort((a, b) => {
      let valA: number | string = 0;
      let valB: number | string = 0;

      if (rapmSortField === "playerName") {
        valA = a.playerName;
        valB = b.playerName;
      } else if (rapmSortField === "teamCode") {
        valA = a.teamCode;
        valB = b.teamCode;
      } else if (rapmSortField === "orapm") {
        valA = a.orapm;
        valB = b.orapm;
      } else if (rapmSortField === "drapm") {
        valA = a.drapm;
        valB = b.drapm;
      } else if (rapmSortField === "rapmPercentile") {
        valA = a.rapmPercentile ?? -1;
        valB = b.rapmPercentile ?? -1;
      } else if (rapmSortField === "stintMinutes") {
        valA = a.stintMinutes;
        valB = b.stintMinutes;
      } else {
        valA = a.rapm;
        valB = b.rapm;
      }

      if (typeof valA === "string" && typeof valB === "string") {
        return rapmSortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return rapmSortAsc ? (valA as number) - (valB as number) : (valB as number) - (valA as number);
    });
    return list;
  }, [filteredRapmPlayers, rapmSortField, rapmSortAsc]);

  const topRapmPlayer = useMemo(() => {
    if (filteredRapmPlayers.length === 0) return null;
    return [...filteredRapmPlayers].sort((a, b) => b.rapm - a.rapm)[0];
  }, [filteredRapmPlayers]);

  const fourFactorDefinitions = useMemo<FourFactorDefinition[]>(() => {
    if (fourFactorMode === "offense") {
      return [
        {
          key: "efg",
          label: "eFG%",
          weight: 40,
          higherIsBetter: true,
          value: (team) => team.offense.efgPercent,
        },
        {
          key: "turnover",
          label: "TOV%",
          weight: 25,
          higherIsBetter: false,
          value: (team) => team.offense.turnoverPercent,
        },
        {
          key: "rebound",
          label: "ORB%",
          weight: 20,
          higherIsBetter: true,
          value: (team) => team.offense.offensiveReboundPercent,
        },
        {
          key: "freeThrowRate",
          label: "FT/FGA",
          weight: 15,
          higherIsBetter: true,
          value: (team) => team.offense.freeThrowRate,
        },
      ];
    }

    return [
      {
        key: "efg",
        label: "Opp eFG%",
        weight: 40,
        higherIsBetter: false,
        value: (team) => team.defense.opponentEfgPercent,
      },
      {
        key: "turnover",
        label: "Opp TOV%",
        weight: 25,
        higherIsBetter: true,
        value: (team) => team.defense.opponentTurnoverPercent,
      },
      {
        key: "rebound",
        label: "DRB%",
        weight: 20,
        higherIsBetter: true,
        value: (team) => team.defense.defensiveReboundPercent,
      },
      {
        key: "freeThrowRate",
        label: "Opp FT/FGA",
        weight: 15,
        higherIsBetter: false,
        value: (team) => team.defense.opponentFreeThrowRate,
      },
    ];
  }, [fourFactorMode]);

  const fourFactorLeaders = useMemo(() => {
    return fourFactorDefinitions.map((definition) => {
      const teams = [...dataset.fourFactors].sort((a, b) => {
        const difference = definition.value(b) - definition.value(a);
        return definition.higherIsBetter ? difference : -difference;
      });
      return { definition, team: teams[0] ?? null };
    });
  }, [dataset.fourFactors, fourFactorDefinitions]);

  const fourFactorRanks = useMemo(() => {
    const ranks = new Map<number, Record<FourFactorKey, number>>();
    for (const definition of fourFactorDefinitions) {
      const ordered = [...dataset.fourFactors].sort((a, b) => {
        const difference = definition.value(b) - definition.value(a);
        return definition.higherIsBetter ? difference : -difference;
      });
      ordered.forEach((team, index) => {
        const teamRanks = ranks.get(team.teamId) ?? {
          efg: 0,
          turnover: 0,
          rebound: 0,
          freeThrowRate: 0,
        };
        teamRanks[definition.key] = index + 1;
        ranks.set(team.teamId, teamRanks);
      });
    }
    return ranks;
  }, [dataset.fourFactors, fourFactorDefinitions]);

  const sortedFourFactorTeams = useMemo(() => {
    const definition = fourFactorDefinitions.find(
      (candidate) => candidate.key === fourFactorSort,
    ) ?? fourFactorDefinitions[0];
    return [...dataset.fourFactors].sort((a, b) => {
      const difference = definition.value(b) - definition.value(a);
      const bestFirstDifference = definition.higherIsBetter
        ? difference
        : -difference;
      return fourFactorBestFirst ? bestFirstDifference : -bestFirstDifference;
    });
  }, [dataset.fourFactors, fourFactorBestFirst, fourFactorDefinitions, fourFactorSort]);

  const toggleFourFactorSort = (field: FourFactorKey) => {
    if (fourFactorSort === field) {
      setFourFactorBestFirst((current) => !current);
      return;
    }
    setFourFactorSort(field);
    setFourFactorBestFirst(true);
  };

  // Handle Sort Toggle
  const toggleBpmSort = (field: SortField) => {
    if (bpmSortField === field) {
      setBpmSortAsc(!bpmSortAsc);
    } else {
      setBpmSortField(field);
      setBpmSortAsc(false);
    }
  };

  const toggleRapmSort = (field: SortField) => {
    if (rapmSortField === field) {
      setRapmSortAsc(!rapmSortAsc);
    } else {
      setRapmSortField(field);
      setRapmSortAsc(false);
    }
  };

  // Recharts Scatter Plot Data for BPM
  const scatterBpmData = useMemo(() => {
    return filteredBpmPlayers.map((p) => {
      const obpm = bpmMode === "FINAL" ? p.obpm : p.rawObpm;
      const dbpm = bpmMode === "FINAL" ? p.dbpm : p.rawDbpm;
      const bpm = bpmMode === "FINAL" ? p.bpm : p.rawBpm;
      const vorp = bpmMode === "FINAL" ? p.vorp : null;

      let categoryColor = "#94a3b8";
      if (obpm >= 0 && dbpm >= 0) categoryColor = "#10b981";
      else if (obpm >= 0) categoryColor = "#f97316";
      else if (dbpm >= 0) categoryColor = "#3b82f6";

      return {
        x: obpm,
        y: dbpm,
        z: Math.max(20, Math.min(200, Math.abs(bpm) * 10 + 20)),
        name: p.playerName,
        team: p.teamCode,
        category: p.category,
        mpg: p.mpg,
        ppg: p.ppg,
        rpg: p.rpg,
        apg: p.apg,
        bpm,
        obpm,
        dbpm,
        vorp,
        color: categoryColor,
      };
    });
  }, [filteredBpmPlayers, bpmMode]);

  // Recharts Scatter Plot Data for RAPM
  const scatterRapmData = useMemo(() => {
    return filteredRapmPlayers.map((p) => {
      let categoryColor = "#94a3b8";
      if (p.orapm >= 0 && p.drapm >= 0) categoryColor = "#10b981";
      else if (p.orapm >= 0) categoryColor = "#f97316";
      else if (p.drapm >= 0) categoryColor = "#3b82f6";

      return {
        x: p.orapm,
        y: p.drapm,
        z: Math.max(20, Math.min(200, Math.abs(p.rapm) * 10 + 20)),
        name: p.playerName,
        team: p.teamCode,
        stintMins: p.stintMinutes,
        rapm: p.rapm,
        orapm: p.orapm,
        drapm: p.drapm,
        color: categoryColor,
      };
    });
  }, [filteredRapmPlayers]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Advanced Impact Analytics
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Musim {dataset.seasonYear}: Individual Ratings, Four Factors, BPM, VORP, dan Rotation RAPM
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="shrink-0">
          <Link href="/insights">
            <BookOpenText className="size-4" />
            Artikel metodologi
          </Link>
        </Button>
      </div>

      {/* Main Tabs */}
      <Tabs defaultValue="ratings" className="w-full">
        <TabsList className="grid h-auto w-full max-w-4xl grid-cols-2 sm:grid-cols-5">
          <TabsTrigger value="ratings" className="font-medium">
            Player Ratings
          </TabsTrigger>
          <TabsTrigger value="four-factors" className="font-medium">
            Four Factors
          </TabsTrigger>
          <TabsTrigger value="bpm" className="font-medium">
            IBL BPM 2.0
          </TabsTrigger>
          <TabsTrigger value="rapm" className="font-medium">
            Rotation RAPM
          </TabsTrigger>
          <TabsTrigger value="guide" className="font-medium">
            Panduan
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: INDIVIDUAL PLAYER RATINGS */}
        <TabsContent value="ratings" className="mt-4 space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Qualified Players"
              value={`${filteredRatings.length} / ${dataset.ratingPlayers}`}
              hint={`Minimum ${ratingMinMinutes.toLocaleString("id-ID")} menit · filter aktif`}
              icon={<SlidersHorizontal className="size-4" />}
            />
            <KpiCard
              label="Top Individual ORtg"
              value={topOffensiveRating?.playerName ?? "-"}
              hint={topOffensiveRating
                ? `${ratingNumber(topOffensiveRating.offensiveRating)} · ${topOffensiveRating.teamCode}`
                : "Tidak ada pemain sesuai filter"}
              accent="positive"
              icon={<Activity className="size-4" />}
            />
            <KpiCard
              label="Best Individual DRtg"
              value={topDefensiveRating?.playerName ?? "-"}
              hint={topDefensiveRating
                ? `${ratingNumber(topDefensiveRating.defensiveRating)} · lebih rendah lebih baik`
                : "Tidak ada pemain sesuai filter"}
              accent="info"
              icon={<ShieldCheck className="size-4" />}
            />
            <KpiCard
              label="Needs Review"
              value={String(dataset.ratingReviewPlayers)}
              hint="Sampel sangat kecil atau possession ofensif nol"
              icon={<Info className="size-4" />}
            />
          </div>

          <div className="border-y bg-muted/20 px-4 py-3 text-xs">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-4xl space-y-1">
                <p className="font-semibold">Dean Oliver Individual Ratings</p>
                <p className="leading-relaxed text-muted-foreground">
                  ORtg mengestimasi points produced per 100 individual possessions; lebih tinggi lebih baik. DRtg mengestimasi poin yang diizinkan per 100 defensive possessions; lebih rendah lebih baik dan sangat dipengaruhi pertahanan tim.
                </p>
              </div>
              <Button size="sm" variant="outline" className="h-8 shrink-0 text-xs" asChild>
                <a
                  href="https://www.basketball-reference.com/about/ratings.html"
                  target="_blank"
                  rel="noreferrer"
                >
                  Referensi
                  <ExternalLink className="size-3.5" />
                </a>
              </Button>
            </div>
          </div>

          <Card className="border shadow-xs">
            <CardContent className="p-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Cari Pemain / Tim..."
                    value={ratingSearch}
                    onChange={(event) => setRatingSearch(event.target.value)}
                    className="h-8 w-full rounded-md border bg-background pl-8 pr-3 text-xs outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                <Select value={ratingTeam} onValueChange={setRatingTeam}>
                  <SelectTrigger className="h-8 w-full text-xs">
                    <SelectValue placeholder="Filter Tim" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Semua Tim IBL</SelectItem>
                    {dataset.teams.map((team) => (
                      <SelectItem key={team} value={team}>Tim {team}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={ratingCategory}
                  onValueChange={(value) => setRatingCategory(value as "ALL" | "LOCAL" | "IMPORT")}
                >
                  <SelectTrigger className="h-8 w-full text-xs">
                    <SelectValue placeholder="Kategori" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">Semua Kategori</SelectItem>
                    <SelectItem value="LOCAL">Pemain Lokal</SelectItem>
                    <SelectItem value="IMPORT">Pemain Impor</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={String(ratingMinMinutes)}
                  onValueChange={(value) => setRatingMinMinutes(Number(value))}
                >
                  <SelectTrigger className="h-8 w-full text-xs">
                    <SelectValue placeholder="Minimum Menit" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Semua Menit</SelectItem>
                    <SelectItem value="50">Min 50 Menit</SelectItem>
                    <SelectItem value="100">Min 100 Menit</SelectItem>
                    <SelectItem value="200">Min 200 Menit</SelectItem>
                    <SelectItem value="500">Min 500 Menit</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={ratingReview}
                  onValueChange={(value) => setRatingReview(value as "PASSED" | "ALL" | "REVIEW")}
                >
                  <SelectTrigger className="h-8 w-full text-xs">
                    <SelectValue placeholder="Status Data" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PASSED">Data Valid</SelectItem>
                    <SelectItem value="ALL">Sertakan Review</SelectItem>
                    <SelectItem value="REVIEW">Review Saja</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <SectionCard
            title="Individual Offensive & Defensive Rating"
            description="Rating per musim dari agregat box score; minimum menit dan status review mengikuti filter di atas."
            bodyClassName="p-0"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1040px] text-xs">
                <thead>
                  <tr className="border-b bg-muted/40 text-muted-foreground">
                    <th className="w-14 p-3 text-center">Rank</th>
                    <th className="cursor-pointer p-3 text-left" onClick={() => toggleRatingSort("playerName")}>
                      <div className="inline-flex items-center gap-1">Pemain <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="cursor-pointer p-3 text-center" onClick={() => toggleRatingSort("teamCode")}>
                      <div className="inline-flex items-center gap-1">Tim <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="cursor-pointer p-3 text-right" onClick={() => toggleRatingSort("gamesPlayed")}>
                      <div className="inline-flex items-center justify-end gap-1">GP <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="cursor-pointer p-3 text-right" onClick={() => toggleRatingSort("minutes")}>
                      <div className="inline-flex items-center justify-end gap-1">MIN <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-center">Sampel</th>
                    <th className="cursor-pointer p-3 text-right" onClick={() => toggleRatingSort("offensiveRating")}>
                      <div className="inline-flex items-center justify-end gap-1 font-semibold text-orange-500">ORtg <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="cursor-pointer p-3 text-right" onClick={() => toggleRatingSort("defensiveRating")}>
                      <div className="inline-flex items-center justify-end gap-1 font-semibold text-blue-500">DRtg <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="cursor-pointer p-3 text-right" onClick={() => toggleRatingSort("floorPercent")}>
                      <div className="inline-flex items-center justify-end gap-1">Floor% <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="cursor-pointer p-3 text-right" onClick={() => toggleRatingSort("stopPercent")}>
                      <div className="inline-flex items-center justify-end gap-1">Stop% <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {sortedRatings.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-8 text-center text-sm text-muted-foreground">
                        Tidak ada rating pemain yang sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    sortedRatings.map((player, index) => (
                      <tr key={player.normalizedName} className="transition-colors hover:bg-muted/40">
                        <td className="p-3 text-center font-mono text-muted-foreground">{index + 1}</td>
                        <td className="p-3">
                          <div className="flex items-center gap-2 font-medium">
                            <span>{player.playerName}</span>
                            <PlayerCategoryBadge category={player.category} />
                          </div>
                        </td>
                        <td className="p-3 text-center font-mono font-semibold" title={player.teamCodes.join(", ")}>
                          {player.teamCode}
                        </td>
                        <td className="p-3 text-right font-mono">{player.gamesPlayed}</td>
                        <td className="p-3 text-right font-mono">{player.minutes.toFixed(1)}</td>
                        <td className="p-3 text-center"><ReliabilityLabel level={player.reliability} /></td>
                        <td className="p-3 text-right font-mono font-semibold text-orange-600 dark:text-orange-400">
                          {ratingNumber(player.offensiveRating)}
                        </td>
                        <td className="p-3 text-right font-mono font-semibold text-blue-600 dark:text-blue-400">
                          {ratingNumber(player.defensiveRating)}
                        </td>
                        <td className="p-3 text-right font-mono">{ratingPercent(player.floorPercent)}</td>
                        <td className="p-3 text-right font-mono">{ratingPercent(player.stopPercent)}</td>
                        <td className="p-3 text-center"><RatingStatusLabel player={player} /></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </TabsContent>

        {/* TAB 3: DASHBOARD BPM 2.0 */}
        <TabsContent value="bpm" className="mt-4 space-y-6">
          {/* KPI Summary Cards Grid */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Processed Games"
              value={String(dataset.totalGamesProcessed)}
              hint={`${dataset.bpmMethodVersion} · ORtg liga ${dataset.leagueOffensiveRating.toFixed(1)}`}
              icon={<Trophy className="size-4" />}
            />
            <KpiCard
              label="Filtered Players"
              value={`${filteredBpmPlayers.length} / ${dataset.totalQualifiedPlayers}`}
              hint="Qualifying dataset"
              icon={<SlidersHorizontal className="size-4" />}
            />
            <KpiCard
              label="League Leader (VORP)"
              value={bpmMode === "RAW" ? "Final BPM only" : topVorpPlayer?.playerName ?? "-"}
              hint={topVorpPlayer ? `VORP: ${topVorpPlayer.vorp > 0 ? "+" : ""}${topVorpPlayer.vorp.toFixed(2)} (${topVorpPlayer.teamCode})` : "Raw VORP tidak digunakan"}
              accent="positive"
            />
            <KpiCard
              label="League Leader (BPM)"
              value={topBpmPlayer ? topBpmPlayer.playerName : "-"}
              hint={topBpmPlayer ? `${bpmMode === "FINAL" ? "BPM" : "Raw BPM"}: ${(bpmMode === "FINAL" ? topBpmPlayer.bpm : topBpmPlayer.rawBpm) > 0 ? "+" : ""}${(bpmMode === "FINAL" ? topBpmPlayer.bpm : topBpmPlayer.rawBpm).toFixed(2)} (${topBpmPlayer.teamCode})` : ""}
              accent="info"
            />
          </div>

          {/* Controls Panel */}
          <Card className="border shadow-xs">
            <CardContent className="p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Mode Evaluasi:</span>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant={bpmMode === "FINAL" ? "default" : "outline"}
                      className="h-8 text-xs"
                      onClick={() => setBpmMode("FINAL")}
                    >
                      Final BPM (Team Adjusted)
                    </Button>
                    <Button
                      size="sm"
                      variant={bpmMode === "RAW" ? "default" : "outline"}
                      className="h-8 text-xs"
                      onClick={() => setBpmMode("RAW")}
                    >
                      Raw BPM (Pre Team Adjustment)
                    </Button>
                  </div>
                </div>

                <div className="text-xs font-medium text-muted-foreground">
                  Menampilkan <span className="font-semibold text-foreground">{filteredBpmPlayers.length}</span> pemain
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
                {/* Search */}
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Cari Pemain / Tim..."
                    value={bpmSearch}
                    onChange={(e) => setBpmSearch(e.target.value)}
                    className="h-8 w-full rounded-md border bg-background pl-8 pr-3 text-xs outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                {/* Team Filter */}
                <div>
                  <Select value={bpmTeam} onValueChange={(val) => setBpmTeam(val)}>
                    <SelectTrigger className="w-full h-8 text-xs">
                      <SelectValue placeholder="Filter Tim" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Semua Tim IBL</SelectItem>
                      {dataset.teams.map((t) => (
                        <SelectItem key={t} value={t}>
                          Tim {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Category Filter */}
                <div>
                  <Select value={bpmCategory} onValueChange={(val) => setBpmCategory(val as "ALL" | "LOCAL" | "IMPORT")}>
                    <SelectTrigger className="w-full h-8 text-xs">
                      <SelectValue placeholder="Kategori" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Semua Kategori</SelectItem>
                      <SelectItem value="LOCAL">Pemain Lokal</SelectItem>
                      <SelectItem value="IMPORT">Pemain Impor</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Min GP */}
                <div>
                  <Select value={String(bpmMinGp)} onValueChange={(val) => setBpmMinGp(Number(val))}>
                    <SelectTrigger className="w-full h-8 text-xs">
                      <SelectValue placeholder="Min GP" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">Semua GP (&gt; 0)</SelectItem>
                      <SelectItem value="5">Min 5 GP</SelectItem>
                      <SelectItem value="10">Min 10 GP</SelectItem>
                      <SelectItem value="15">Min 15 GP</SelectItem>
                      <SelectItem value="20">Min 20 GP</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Min MPG */}
                <div>
                  <Select value={String(bpmMinMpg)} onValueChange={(val) => setBpmMinMpg(Number(val))}>
                    <SelectTrigger className="w-full h-8 text-xs">
                      <SelectValue placeholder="Min MPG" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">Semua Menit (&gt; 0 MPG)</SelectItem>
                      <SelectItem value="10">Min 10 MPG</SelectItem>
                      <SelectItem value="15">Min 15 MPG</SelectItem>
                      <SelectItem value="20">Min 20 MPG</SelectItem>
                      <SelectItem value="30">Min 30 MPG</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Scatter Plot Chart */}
          <Card className="border shadow-xs">
            <CardHeader className="pb-2">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-base font-semibold">Matriks Dampak Pemain: OBPM (Offense) vs DBPM (Defense)</CardTitle>
                  <CardDescription className="text-xs">
                    Sebaran dampak per perbandingan kuadran penyerangan dan pertahanan.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
                  <div className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-emerald-500 inline-block" />
                    <span>Positif Dua Arah</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-orange-500 inline-block" />
                    <span>Offense Positif</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-blue-500 inline-block" />
                    <span>Defense Positif</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-slate-400 inline-block" />
                    <span>Di Bawah Baseline</span>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-[420px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis
                      type="number"
                      dataKey="x"
                      name="OBPM"
                      unit=""
                      label={{ value: "OBPM (Offense)", position: "insideBottom", offset: -10, fontSize: 11 }}
                      tick={{ fontSize: 10 }}
                    />
                    <YAxis
                      type="number"
                      dataKey="y"
                      name="DBPM"
                      unit=""
                      label={{ value: "DBPM (Defense)", angle: -90, position: "insideLeft", offset: 10, fontSize: 11 }}
                      tick={{ fontSize: 10 }}
                    />
                    <ZAxis type="number" dataKey="z" range={[40, 250]} />
                    <ReferenceLine x={0} stroke="#94a3b8" strokeWidth={1.5} strokeDasharray="4 4" />
                    <ReferenceLine y={0} stroke="#94a3b8" strokeWidth={1.5} strokeDasharray="4 4" />
                    <Tooltip
                      content={({ payload }) => {
                        if (!payload || payload.length === 0) return null;
                        const data = payload[0].payload;
                        return (
                          <div className="rounded-lg border bg-popover p-3 text-popover-foreground shadow-md text-xs space-y-1.5">
                            <div className="font-bold text-sm flex items-center justify-between gap-3">
                              <span>{data.name}</span>
                              <span className="text-emerald-500 font-mono">{data.team}</span>
                            </div>
                            <div className="text-[11px] text-muted-foreground flex justify-between gap-4 border-b pb-1">
                              <span>{data.category === "import" ? "Pemain Impor" : "Pemain Lokal"}</span>
                              <span>MPG: {data.mpg.toFixed(1)}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px]">
                              <div>BPM: <span className="font-semibold">{data.bpm > 0 ? `+${data.bpm.toFixed(2)}` : data.bpm.toFixed(2)}</span></div>
                              <div>VORP: <span className="font-semibold">{data.vorp === null ? "Final BPM only" : data.vorp > 0 ? `+${data.vorp.toFixed(2)}` : data.vorp.toFixed(2)}</span></div>
                              <div>OBPM: <span className="font-semibold text-orange-500">{data.obpm > 0 ? `+${data.obpm.toFixed(2)}` : data.obpm.toFixed(2)}</span></div>
                              <div>DBPM: <span className="font-semibold text-blue-500">{data.dbpm > 0 ? `+${data.dbpm.toFixed(2)}` : data.dbpm.toFixed(2)}</span></div>
                              <div>PPG: <span className="font-semibold">{data.ppg.toFixed(1)}</span></div>
                              <div>RPG: <span className="font-semibold">{data.rpg.toFixed(1)}</span></div>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Scatter
                      data={scatterBpmData}
                      onClick={(node) => setHighlightedPlayer(node.name)}
                    >
                      {scatterBpmData.map((entry, index) => (
                        <Cell key={`bpm-cell-${index}`} fill={entry.color} />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Leaderboard Table */}
          <SectionCard
            title="Peringkat Dampak Pemain (IBL BPM 2.0 Adaptation)"
            description="Percentile dibandingkan seluruh pemain musim 2026; reliabilitas ditentukan dari total menit."
            bodyClassName="p-0"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/40 text-muted-foreground">
                    <th className="p-3 text-center w-12 cursor-pointer" onClick={() => toggleBpmSort("rank")}>
                      <div className="inline-flex items-center gap-1">Rank <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-left cursor-pointer" onClick={() => toggleBpmSort("playerName")}>
                      <div className="inline-flex items-center gap-1">Pemain <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-center cursor-pointer" onClick={() => toggleBpmSort("teamCode")}>
                      <div className="inline-flex items-center gap-1">Tim <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-center cursor-pointer" onClick={() => toggleBpmSort("gamesPlayed")}>
                      <div className="inline-flex items-center gap-1">GP <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-right cursor-pointer" onClick={() => toggleBpmSort("mpg")}>
                      <div className="inline-flex items-center justify-end gap-1">MPG <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-right cursor-pointer" onClick={() => toggleBpmSort("ppg")}>
                      <div className="inline-flex items-center justify-end gap-1">PPG <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-right cursor-pointer" onClick={() => toggleBpmSort("rpg")}>
                      <div className="inline-flex items-center justify-end gap-1">RPG <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-right cursor-pointer" onClick={() => toggleBpmSort("apg")}>
                      <div className="inline-flex items-center justify-end gap-1">APG <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-right cursor-pointer" onClick={() => toggleBpmSort("estimatedPos")}>
                      <div className="inline-flex items-center justify-end gap-1">POS <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-right cursor-pointer" onClick={() => toggleBpmSort("bpmPercentile")}>
                      <div className="inline-flex items-center justify-end gap-1">PCTL <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-center">Sampel</th>
                    <th className="p-3 text-right cursor-pointer" onClick={() => toggleBpmSort("obpm")}>
                      <div className="inline-flex items-center justify-end gap-1 text-orange-500 font-semibold">OBPM <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-right cursor-pointer" onClick={() => toggleBpmSort("dbpm")}>
                      <div className="inline-flex items-center justify-end gap-1 text-blue-500 font-semibold">DBPM <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-right cursor-pointer" onClick={() => toggleBpmSort("bpm")}>
                      <div className="inline-flex items-center justify-end gap-1 font-bold text-emerald-600 dark:text-emerald-400">BPM <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-right cursor-pointer" onClick={() => toggleBpmSort("vorp")}>
                      <div className="inline-flex items-center justify-end gap-1 font-bold text-emerald-600 dark:text-emerald-400">VORP <ArrowUpDown className="size-3" /></div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {sortedBpmPlayers.length === 0 ? (
                    <tr>
                      <td colSpan={15} className="py-6 text-center text-sm text-muted-foreground">
                        Tidak ada data pemain yang cocok dengan filter.
                      </td>
                    </tr>
                  ) : (
                    sortedBpmPlayers.map((p, idx) => {
                      const obpm = bpmMode === "FINAL" ? p.obpm : p.rawObpm;
                      const dbpm = bpmMode === "FINAL" ? p.dbpm : p.rawDbpm;
                      const bpm = bpmMode === "FINAL" ? p.bpm : p.rawBpm;
                      const vorp = bpmMode === "FINAL" ? p.vorp : null;
                      const isHighlight = highlightedPlayer === p.playerName;

                      return (
                        <tr
                          key={p.playerName}
                          className={`hover:bg-muted/40 transition-colors ${isHighlight ? "bg-emerald-500/10 font-medium" : ""}`}
                        >
                          <td className="p-3 text-center font-mono text-muted-foreground">
                            {idx + 1}
                          </td>
                          <td className="p-3 font-medium flex items-center gap-2">
                            <span>{p.playerName}</span>
                            <PlayerCategoryBadge category={p.category} />
                          </td>
                          <td className="p-3 text-center font-mono font-semibold">
                            {p.teamCode}
                          </td>
                          <td className="p-3 text-center font-mono">{p.gamesPlayed}</td>
                          <td className="p-3 text-right font-mono">{p.mpg.toFixed(1)}</td>
                          <td className="p-3 text-right font-mono">{p.ppg.toFixed(1)}</td>
                          <td className="p-3 text-right font-mono">{p.rpg.toFixed(1)}</td>
                          <td className="p-3 text-right font-mono">{p.apg.toFixed(1)}</td>
                          <td className="p-3 text-right font-mono text-muted-foreground">{p.estimatedPos.toFixed(1)}</td>
                          <td className="p-3 text-right font-mono font-semibold">P{p.bpmPercentile}</td>
                          <td className="p-3 text-center"><ReliabilityLabel level={p.bpmReliability} /></td>
                          <td className={`p-3 text-right font-mono ${obpm >= 0 ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-red-500"}`}>
                            {obpm > 0 ? `+${obpm.toFixed(2)}` : obpm.toFixed(2)}
                          </td>
                          <td className={`p-3 text-right font-mono ${dbpm >= 0 ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-red-500"}`}>
                            {dbpm > 0 ? `+${dbpm.toFixed(2)}` : dbpm.toFixed(2)}
                          </td>
                          <td className={`p-3 text-right font-mono font-bold ${bpm >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>
                            {bpm > 0 ? `+${bpm.toFixed(2)}` : bpm.toFixed(2)}
                          </td>
                          <td className={`p-3 text-right font-mono font-bold ${vorp === null ? "text-muted-foreground" : vorp >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>
                            {vorp === null ? "-" : vorp > 0 ? `+${vorp.toFixed(2)}` : vorp.toFixed(2)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </TabsContent>

        {/* TAB 4: DASHBOARD RAPM */}
        <TabsContent value="rapm" className="mt-4 space-y-6">
          {/* KPI Summary Cards Grid */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Lineup Intervals"
              value={dataset.rapmStints.toLocaleString("id-ID")}
              hint={`${dataset.rapmGamesAccepted} pertandingan lolos validasi strict`}
              icon={<Activity className="size-4" />}
            />
            <KpiCard
              label="Input RAPM"
              value={`${dataset.rapmGamesAccepted} / ${dataset.totalGamesProcessed}`}
              hint={`${dataset.rapmGamesExcluded} pertandingan tidak lengkap`}
              icon={<Info className="size-4" />}
            />
            <KpiCard
              label="Regularisasi"
              value="Ridge L2"
              hint={`Lambda ${dataset.rapmLambda.toLocaleString("id-ID")} dari validasi silang`}
              icon={<SlidersHorizontal className="size-4" />}
            />
            <KpiCard
              label="Top RAPM Player"
              value={topRapmPlayer?.playerName ?? "-"}
              hint={topRapmPlayer ? `RAPM ${topRapmPlayer.rapm > 0 ? "+" : ""}${topRapmPlayer.rapm.toFixed(2)} (${topRapmPlayer.teamCode})` : "Tidak ada pemain sesuai filter"}
              accent="positive"
            />
          </div>

          {/* Info Callout Banner */}
          <div className="rounded-lg border bg-muted/30 p-4 text-xs space-y-1">
            <div className="font-semibold flex items-center gap-1.5 text-foreground">
              <Info className="size-4 text-blue-500 shrink-0" />
              <span>Cara Membaca Rotation RAPM Estimate</span>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              Model mengestimasi dampak rotasi 5v5 dari timeline Rotation Summary dan perubahan skor Play-by-Play. Possession pertandingan dihitung dari box score lalu dialokasikan berdasarkan durasi interval, sehingga hasil ini <strong>bukan possession-exact RAPM</strong>.
            </p>
            <div className="grid gap-1 sm:grid-cols-3 pt-1 font-mono text-[11px]">
              <div>• <strong>ORAPM (Offense):</strong> Tambahan poin tim per 100 penguasaan bola saat main.</div>
              <div>• <strong>DRAPM (Defense):</strong> Poin lawan yang berhasil dicegah (skor positif = pertahanan bagus).</div>
              <div>• <strong>Total RAPM:</strong> Dampak bersih penyerangan + pertahanan.</div>
            </div>
          </div>

          <div className="border-y bg-muted/20 px-4 py-3 text-xs">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="font-semibold">Kualitas input RAPM</p>
                <p className="mt-1 text-muted-foreground">
                  {dataset.rapmPlayersInRegression} pemain masuk fitting; {dataset.rapmLeaderboardPlayers} memenuhi minimum 15 menit untuk leaderboard.
                </p>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-muted-foreground">
                {Object.entries(dataset.rapmExclusionReasons).map(([reason, count]) => (
                  <span key={reason}>{reason}: <strong className="text-foreground">{count}</strong></span>
                ))}
              </div>
            </div>
          </div>

          {/* RAPM Filter Control Panel */}
          <Card className="border shadow-xs">
            <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Cari Pemain / Tim..."
                    value={rapmSearch}
                    onChange={(e) => setRapmSearch(e.target.value)}
                    className="h-8 w-full rounded-md border bg-background pl-8 pr-3 text-xs outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                <div>
                  <Select value={rapmTeam} onValueChange={(val) => setRapmTeam(val)}>
                    <SelectTrigger className="w-full h-8 text-xs">
                      <SelectValue placeholder="Filter Tim" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Semua Tim IBL</SelectItem>
                      {dataset.teams.map((t) => (
                        <SelectItem key={t} value={t}>
                          Tim {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Select
                    value={rapmCategory}
                    onValueChange={(val) => setRapmCategory(val as "ALL" | "LOCAL" | "IMPORT")}
                  >
                    <SelectTrigger className="w-full h-8 text-xs">
                      <SelectValue placeholder="Kategori" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Semua Kategori</SelectItem>
                      <SelectItem value="LOCAL">Pemain Lokal</SelectItem>
                      <SelectItem value="IMPORT">Pemain Impor</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Select value={String(rapmMinStint)} onValueChange={(val) => setRapmMinStint(Number(val))}>
                    <SelectTrigger className="w-full h-8 text-xs">
                      <SelectValue placeholder="Min Stint" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="15">Min 15 Menit Stint</SelectItem>
                      <SelectItem value="50">Min 50 Menit Stint</SelectItem>
                      <SelectItem value="100">Min 100 Menit Stint</SelectItem>
                      <SelectItem value="200">Min 200 Menit Stint</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="text-xs font-medium text-muted-foreground">
                Menampilkan <span className="font-semibold text-foreground">{filteredRapmPlayers.length}</span> pemain
              </div>
            </CardContent>
          </Card>

          {/* RAPM Scatter Chart */}
          <Card className="border shadow-xs">
            <CardHeader className="pb-2">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-base font-semibold">Matriks RAPM: ORAPM (Offense) vs DRAPM (Defense)</CardTitle>
                  <CardDescription className="text-xs">
                    Estimasi dampak per 100 possession dari regresi interval rotasi 5v5; possession dialokasikan berdasarkan durasi.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block size-2.5 rounded-full bg-emerald-500" />
                    <span>Positif Dua Arah</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block size-2.5 rounded-full bg-orange-500" />
                    <span>Offense Positif</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block size-2.5 rounded-full bg-blue-500" />
                    <span>Defense Positif</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block size-2.5 rounded-full bg-slate-400" />
                    <span>Di Bawah Baseline</span>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-[420px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis
                      type="number"
                      dataKey="x"
                      name="ORAPM"
                      label={{ value: "ORAPM (Offensive Impact)", position: "insideBottom", offset: -10, fontSize: 11 }}
                      tick={{ fontSize: 10 }}
                    />
                    <YAxis
                      type="number"
                      dataKey="y"
                      name="DRAPM"
                      label={{ value: "DRAPM (Defensive Impact)", angle: -90, position: "insideLeft", offset: 10, fontSize: 11 }}
                      tick={{ fontSize: 10 }}
                    />
                    <ZAxis type="number" dataKey="z" range={[40, 250]} />
                    <ReferenceLine x={0} stroke="#94a3b8" strokeWidth={1.5} strokeDasharray="4 4" />
                    <ReferenceLine y={0} stroke="#94a3b8" strokeWidth={1.5} strokeDasharray="4 4" />
                    <Tooltip
                      content={({ payload }) => {
                        if (!payload || payload.length === 0) return null;
                        const data = payload[0].payload;
                        return (
                          <div className="rounded-lg border bg-popover p-3 text-popover-foreground shadow-md text-xs space-y-1.5">
                            <div className="font-bold text-sm flex items-center justify-between gap-3">
                              <span>{data.name}</span>
                              <span className="text-emerald-500 font-mono">{data.team}</span>
                            </div>
                            <div className="text-[11px] text-muted-foreground border-b pb-1">
                              Stint Mins: {data.stintMins.toFixed(1)} m
                            </div>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px]">
                              <div>Total RAPM: <span className="font-semibold">{data.rapm > 0 ? `+${data.rapm.toFixed(2)}` : data.rapm.toFixed(2)}</span></div>
                              <div>ORAPM: <span className="font-semibold text-orange-500">{data.orapm > 0 ? `+${data.orapm.toFixed(2)}` : data.orapm.toFixed(2)}</span></div>
                              <div>DRAPM: <span className="font-semibold text-blue-500">{data.drapm > 0 ? `+${data.drapm.toFixed(2)}` : data.drapm.toFixed(2)}</span></div>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Scatter data={scatterRapmData}>
                      {scatterRapmData.map((entry, index) => (
                        <Cell key={`rapm-cell-${index}`} fill={entry.color} />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* RAPM Leaderboard Table */}
          <SectionCard
            title="Peringkat Rotation RAPM Estimate"
            description="Percentile dibandingkan pemain yang masuk leaderboard RAPM; reliabilitas ditentukan dari menit interval."
            bodyClassName="p-0"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/40 text-muted-foreground">
                    <th className="p-3 text-center w-12 cursor-pointer" onClick={() => toggleRapmSort("rank")}>
                      <div className="inline-flex items-center gap-1">Rank <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-left cursor-pointer" onClick={() => toggleRapmSort("playerName")}>
                      <div className="inline-flex items-center gap-1">Pemain <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-center cursor-pointer" onClick={() => toggleRapmSort("teamCode")}>
                      <div className="inline-flex items-center gap-1">Tim <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-right cursor-pointer" onClick={() => toggleRapmSort("stintMinutes")}>
                      <div className="inline-flex items-center justify-end gap-1">Stint Mins <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-right cursor-pointer" onClick={() => toggleRapmSort("rapmPercentile")}>
                      <div className="inline-flex items-center justify-end gap-1">PCTL <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-center">Sampel</th>
                    <th className="p-3 text-right cursor-pointer" onClick={() => toggleRapmSort("orapm")}>
                      <div className="inline-flex items-center justify-end gap-1 text-orange-500 font-semibold">ORAPM <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-right cursor-pointer" onClick={() => toggleRapmSort("drapm")}>
                      <div className="inline-flex items-center justify-end gap-1 text-blue-500 font-semibold">DRAPM <ArrowUpDown className="size-3" /></div>
                    </th>
                    <th className="p-3 text-right cursor-pointer" onClick={() => toggleRapmSort("rapm")}>
                      <div className="inline-flex items-center justify-end gap-1 font-bold text-emerald-600 dark:text-emerald-400">Total RAPM <ArrowUpDown className="size-3" /></div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {sortedRapmPlayers.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-6 text-center text-sm text-muted-foreground">
                        Tidak ada data RAPM pemain yang cocok.
                      </td>
                    </tr>
                  ) : (
                    sortedRapmPlayers.map((p, idx) => (
                      <tr key={p.playerName} className="hover:bg-muted/40 transition-colors">
                        <td className="p-3 text-center font-mono text-muted-foreground">{idx + 1}</td>
                        <td className="p-3 font-medium flex items-center gap-2">
                          <span>{p.playerName}</span>
                          <PlayerCategoryBadge category={p.category} />
                        </td>
                        <td className="p-3 text-center font-mono font-semibold">{p.teamCode}</td>
                        <td className="p-3 text-right font-mono">{p.stintMinutes.toFixed(1)} m</td>
                        <td className="p-3 text-right font-mono font-semibold">P{p.rapmPercentile}</td>
                        <td className="p-3 text-center"><ReliabilityLabel level={p.rapmReliability} /></td>
                        <td className={`p-3 text-right font-mono ${p.orapm >= 0 ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-red-500"}`}>
                          {p.orapm > 0 ? `+${p.orapm.toFixed(2)}` : p.orapm.toFixed(2)}
                        </td>
                        <td className={`p-3 text-right font-mono ${p.drapm >= 0 ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-red-500"}`}>
                          {p.drapm > 0 ? `+${p.drapm.toFixed(2)}` : p.drapm.toFixed(2)}
                        </td>
                        <td className={`p-3 text-right font-mono font-bold ${p.rapm >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}`}>
                          {p.rapm > 0 ? `+${p.rapm.toFixed(2)}` : p.rapm.toFixed(2)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </TabsContent>

        {/* TAB 2: TEAM FOUR FACTORS */}
        <TabsContent value="four-factors" className="mt-4 space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {fourFactorLeaders.map(({ definition, team }) => {
              const Icon = factorIcons[definition.key];
              const value = team ? definition.value(team) : null;
              return (
                <KpiCard
                  key={definition.key}
                  label={`${definition.label} Leader · ${definition.weight}%`}
                  value={team?.teamCode ?? "-"}
                  hint={team && value !== null
                    ? `${team.teamName} · ${value.toFixed(1)}%`
                    : "Data tidak tersedia"}
                  icon={<Icon className="size-4" />}
                />
              );
            })}
          </div>

          <div className="border-y bg-muted/20 px-4 py-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <p className="text-sm font-semibold">Four Factors · Musim {dataset.seasonYear}</p>
                <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground">
                  Empat faktor keberhasilan tim: shooting 40%, turnover 25%, rebound 20%, dan free throw 15%. Bobot menunjukkan prioritas analisis, bukan skor komposit tambahan.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant={fourFactorMode === "offense" ? "default" : "outline"}
                    className="h-8 text-xs"
                    onClick={() => setFourFactorMode("offense")}
                  >
                    Offense
                  </Button>
                  <Button
                    size="sm"
                    variant={fourFactorMode === "defense" ? "default" : "outline"}
                    className="h-8 text-xs"
                    onClick={() => setFourFactorMode("defense")}
                  >
                    Defense
                  </Button>
                </div>
                <Button size="sm" variant="outline" className="h-8 text-xs" asChild>
                  <a
                    href="https://www.basketball-reference.com/about/factors.html"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Referensi
                    <ExternalLink className="size-3.5" />
                  </a>
                </Button>
              </div>
            </div>
          </div>

          <SectionCard
            title={fourFactorMode === "offense" ? "Four Factors Offense" : "Four Factors Defense"}
            description={fourFactorMode === "offense"
              ? "eFG%, ORB%, dan FT/FGA lebih tinggi lebih baik; TOV% lebih rendah lebih baik."
              : "Opp eFG% dan Opp FT/FGA lebih rendah lebih baik; forced TOV% dan DRB% lebih tinggi lebih baik."}
            bodyClassName="p-0"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-xs">
                <thead>
                  <tr className="border-b bg-muted/40 text-muted-foreground">
                    <th className="w-14 p-3 text-center">Rank</th>
                    <th className="p-3 text-left">Tim</th>
                    <th className="p-3 text-center">Game Valid</th>
                    {fourFactorDefinitions.map((definition) => (
                      <th
                        key={definition.key}
                        className="cursor-pointer p-3 text-right"
                        onClick={() => toggleFourFactorSort(definition.key)}
                      >
                        <div className="inline-flex items-center justify-end gap-1 font-semibold text-foreground">
                          {definition.label}
                          <ArrowUpDown className="size-3" />
                        </div>
                        <div className="mt-0.5 text-[10px] font-normal">
                          Bobot {definition.weight}% · {definition.higherIsBetter ? "tinggi" : "rendah"} lebih baik
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {sortedFourFactorTeams.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                        Data box score lengkap untuk Four Factors belum tersedia.
                      </td>
                    </tr>
                  ) : (
                    sortedFourFactorTeams.map((team, index) => (
                      <tr key={team.teamId} className="transition-colors hover:bg-muted/40">
                        <td className="p-3 text-center font-mono text-muted-foreground">{index + 1}</td>
                        <td className="p-3">
                          <div className="font-semibold">{team.teamCode}</div>
                          <div className="mt-0.5 text-[11px] text-muted-foreground">{team.teamName}</div>
                        </td>
                        <td className="p-3 text-center font-mono">
                          <span className={team.gamesIncluded < team.games ? "text-amber-600 dark:text-amber-400" : ""}>
                            {team.gamesIncluded}/{team.games}
                          </span>
                        </td>
                        {fourFactorDefinitions.map((definition) => {
                          const rank = fourFactorRanks.get(team.teamId)?.[definition.key] ?? 0;
                          return (
                            <td key={definition.key} className="p-3 text-right font-mono">
                              <span className={rank <= 3 ? "font-semibold text-emerald-600 dark:text-emerald-400" : ""}>
                                {definition.value(team).toFixed(1)}%
                              </span>
                              <span className="ml-2 text-[10px] text-muted-foreground">#{rank}</span>
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </TabsContent>

        {/* TAB 5: METODOLOGI & BUKU PANDUAN */}
        <TabsContent value="guide" className="mt-4 space-y-4">
          <Card className="border shadow-xs">
            <CardHeader>
              <CardTitle className="text-lg font-bold">Buku Panduan & Metodologi Analitik IBL</CardTitle>
              <CardDescription>
                Penjelasan metode Individual Ratings, Four Factors, IBL BPM 2.0 Adaptation, VORP, dan Rotation RAPM Estimate.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 text-sm leading-relaxed text-foreground">
              <div className="space-y-2">
                <h3 className="text-base font-semibold flex items-center gap-2 text-orange-600 dark:text-orange-400">
                  <Trophy className="size-4" />
                  1. Individual Offensive & Defensive Rating
                </h3>
                <p className="text-muted-foreground">
                  <strong>Individual ORtg</strong> mengestimasi points produced per 100 possession yang digunakan pemain, sedangkan <strong>Individual DRtg</strong> mengestimasi poin yang diizinkan per 100 defensive possession melalui Defensive Stops. ORtg lebih tinggi lebih baik; DRtg lebih rendah lebih baik.
                </p>
                <div className="rounded-md border bg-muted/30 p-3 space-y-1 text-xs font-mono">
                  <div>• <strong>ORtg:</strong> 100 × Points Produced / Individual Total Possessions.</div>
                  <div>• <strong>DRtg:</strong> Turunan Team DRtg, Stop%, defensive possessions, rebound, block, steal, dan foul.</div>
                  <div>• <strong>Floor%:</strong> Estimasi peluang possession pemain menghasilkan setidaknya satu poin.</div>
                  <div>• <strong>Stop%:</strong> Estimasi porsi defensive possessions yang berakhir sebagai stop pemain.</div>
                  <div>• <strong>Filter awal:</strong> Hanya status valid dan minimum 200 menit; data review tetap dapat ditampilkan dari filter.</div>
                  <div>• <strong>Batas metode:</strong> DRtg individu sangat dipengaruhi pertahanan tim dan bukan metrik on/off atau matchup.</div>
                </div>
              </div>

              <div className="space-y-2 border-t pt-4">
                <h3 className="text-base font-semibold flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                  <Activity className="size-4" />
                  2. IBL BPM 2.0 Adaptation & VORP
                </h3>
                <p className="text-muted-foreground">
                  <strong>IBL BPM 2.0 Adaptation</strong> adalah estimasi dampak pemain berbasis box score per 100 possession. Koefisien BPM 2.0 dipakai dengan durasi FIBA/IBL, lalu hasil disesuaikan agar agregat pemain tiap tim mengikuti performa offense dan net rating tim.
                </p>
                <div className="rounded-md border bg-muted/30 p-3 space-y-1 text-xs font-mono">
                  <div>• <strong>Raw BPM:</strong> Nilai sebelum penyesuaian agregat tim; tetap merupakan estimasi formula, bukan pengukuran dampak individu murni.</div>
                  <div>• <strong>Final BPM:</strong> Raw BPM ditambah penyesuaian tim berbasis offensive rating dan net rating musim.</div>
                  <div>• <strong>VORP:</strong> Nilai di atas replacement level dari Final BPM dan porsi menit musim. VORP tidak diterbitkan untuk mode Raw.</div>
                  <div>• <strong>Batas metode:</strong> Belum memakai strength of schedule, average lead, atau shrinkage BPM untuk sampel kecil.</div>
                </div>
              </div>

              <div className="space-y-2 border-t pt-4">
                <h3 className="text-base font-semibold flex items-center gap-2 text-blue-600 dark:text-blue-400">
                  <Flame className="size-4" />
                  3. Rotation RAPM Estimate
                </h3>
                <p className="text-muted-foreground">
                  <strong>Rotation RAPM Estimate</strong> mengisolasi pengaruh rekan dan lawan menggunakan weighted Ridge L2 dari {dataset.rapmStints.toLocaleString("id-ID")} interval rotasi 5v5 pada {dataset.rapmGamesAccepted} pertandingan yang lolos validasi strict.
                </p>
                <div className="rounded-md border bg-muted/30 p-3 space-y-1 text-xs font-mono">
                  <div>• <strong>ORAPM:</strong> Dampak penyerangan bersih per 100 penguasaan bola.</div>
                  <div>• <strong>DRAPM:</strong> Dampak pertahanan bersih per 100 penguasaan bola (koreksi pencegahan poin lawan).</div>
                  <div>• <strong>Lambda {dataset.rapmLambda.toLocaleString("id-ID")}:</strong> Dipilih dengan 3-fold cross-validation yang memisahkan pertandingan antara training dan validation.</div>
                  <div>• <strong>Possession exact:</strong> {dataset.rapmPossessionExact ? "Ya" : "Tidak"}; possession box score dialokasikan ke interval berdasarkan durasi.</div>
                  <div>• <strong>Kelengkapan:</strong> {dataset.rapmGamesAccepted} diterima dan {dataset.rapmGamesExcluded} berstatus `rapm_input_incomplete`; pertandingan yang dikecualikan tetap valid untuk BPM.</div>
                  <div>• <strong>Reliabilitas UI:</strong> Rendah &lt; 200 menit, sedang 200–499,9 menit, tinggi ≥ 500 menit. Label ini menunjukkan ukuran sampel, bukan confidence interval statistik.</div>
                </div>
              </div>

              <div className="space-y-2 border-t pt-4">
                <h3 className="flex items-center gap-2 text-base font-semibold text-orange-600 dark:text-orange-400">
                  <Target className="size-4" />
                  4. Four Factors
                </h3>
                <p className="text-muted-foreground">
                  <strong>Four Factors</strong> membandingkan efisiensi shooting, penguasaan bola, rebound, dan free throw pada level tim. Semua nilai dihitung dari agregat box score musim {dataset.seasonYear}, bukan rata-rata persentase per pertandingan.
                </p>
                <div className="space-y-1 rounded-md border bg-muted/30 p-3 font-mono text-xs">
                  <div>• <strong>eFG%:</strong> (FGM + 0,5 × 3PM) / FGA.</div>
                  <div>• <strong>TOV%:</strong> TOV / (FGA + 0,44 × FTA + TOV).</div>
                  <div>• <strong>ORB%:</strong> ORB / (ORB + opponent DRB); sisi defense memakai DRB / (DRB + opponent ORB).</div>
                  <div>• <strong>FT/FGA:</strong> FTM / FGA; bukan FTA/FGA.</div>
                  <div>• <strong>Defense:</strong> Opp eFG% dan Opp FT/FGA lebih rendah lebih baik; Opp TOV% dan DRB% lebih tinggi lebih baik.</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
