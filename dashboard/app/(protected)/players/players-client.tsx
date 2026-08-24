"use client";

import { useMemo } from "react";
import Link from "next/link";
import { DataTable, type SortableColumn } from "@/components/ibl/data-table";
import { PaginationBar } from "@/components/ibl/pagination-bar";
import { GamePhaseFilter } from "@/components/ibl/game-phase-filter";
import { SectionCard } from "@/components/ibl/section-card";
import { EmptyState } from "@/components/ibl/states";
import { PlayersFilters } from "./players-filters";
import { PlayerCategoryFilter, type PlayerCategoryOption } from "@/components/ibl/player-category-filter";
import { PlayerCategoryBadge } from "@/components/ibl/badges";
import { TeamLogo } from "@/components/ibl/team-logo";
import { fmtNum, fmtPct, fmtSigned } from "@/lib/format";
import type { Pagination, PlayerLeaderRow, SeasonOption } from "@/lib/db/types";
import type { GamePhase } from "@/lib/game-phase";

interface PlayersClientProps {
  data: PlayerLeaderRow[];
  pagination: Pagination;
  seasons: SeasonOption[];
  teams: { value: string; label: string }[];
  currentSeason: number;
  currentTeam: string;
  currentQuery: string;
  category?: PlayerCategoryOption;
  sort: string;
  dir: "asc" | "desc";
  phase: GamePhase;
}

export function PlayersClient({
  data,
  pagination,
  teams,
  currentSeason,
  currentTeam,
  currentQuery,
  category = "all",
  sort,
  dir,
  phase,
}: PlayersClientProps) {
  const phaseQuery = phase === "regular" ? "" : `&phase=${phase}`;
  const seasonQuery = `?season=${currentSeason}${phaseQuery}`;
  const detailQuery = currentTeam
    ? `?season=${currentSeason}&team=${currentTeam}${phaseQuery}`
    : seasonQuery;
  const rankByPlayer = useMemo(
    () => new Map(
      data.map((player, index) => [
        player.playerId,
        (pagination.page - 1) * pagination.pageSize + index + 1,
      ])
    ),
    [data, pagination.page, pagination.pageSize]
  );

  const groupBorder = "border-r border-border/50 pr-3";

  const columns = useMemo<SortableColumn<PlayerLeaderRow>[]>(
    () => [
      {
        key: "rank",
        header: "#",
        align: "right",
        tooltip: "Peringkat mengikuti urutan tabel yang aktif",
        cell: (row) => (
          <span className="font-mono text-muted-foreground">
            {rankByPlayer.get(row.playerId) ?? "-"}
          </span>
        ),
      },
      {
        key: "player",
        header: "Pemain",
        className: groupBorder,
        cell: (row) => (
          <div className="flex items-center gap-2">
            <Link
              href={`/players/${row.playerId}${detailQuery}`}
              className="font-semibold text-primary hover:underline"
            >
              {row.displayName}
            </Link>
            <PlayerCategoryBadge category={row.category} />
          </div>
        ),
      },
      {
        key: "team",
        header: "Tim",
        className: groupBorder,
        cell: (row) =>
          row.teamId ? (
            <Link
              href={`/teams/${row.teamId}${seasonQuery}`}
              className="inline-flex items-center gap-1.5 text-muted-foreground hover:underline"
            >
              <TeamLogo code={row.teamCode} size={20} />
              <span>{row.teamCode}</span>
            </Link>
          ) : (
            "-"
          ),
      },
      { key: "games", header: "GP", align: "right", cell: (row) => row.gamesPlayed },
      {
        key: "min",
        header: "MPG",
        align: "right",
        className: groupBorder,
        cell: (row) => fmtNum(row.minutesPerGame),
        sortValue: "minutes",
      },
      {
        key: "pts",
        header: "PPG",
        align: "right",
        cell: (row) => <span className="font-semibold">{fmtNum(row.pointsPerGame)}</span>,
        sortValue: "points",
      },
      {
        key: "efg",
        header: "eFG%",
        align: "right",
        cell: (row) => fmtPct(row.efgPercent, 1),
        sortValue: "efg",
      },
      {
        key: "ts",
        header: "TS%",
        align: "right",
        className: groupBorder,
        cell: (row) => fmtPct(row.tsPercent, 1),
        sortValue: "ts",
      },
      {
        key: "reb",
        header: "RPG",
        align: "right",
        cell: (row) => <span className="font-semibold">{fmtNum(row.reboundsPerGame)}</span>,
        sortValue: "rebounds",
      },
      {
        key: "ast",
        header: "APG",
        align: "right",
        cell: (row) => fmtNum(row.assistsPerGame),
        sortValue: "assists",
      },
      {
        key: "stl",
        header: "SPG",
        align: "right",
        cell: (row) => fmtNum(row.stealsPerGame),
        sortValue: "steals",
      },
      {
        key: "blk",
        header: "BPG",
        align: "right",
        className: groupBorder,
        cell: (row) => fmtNum(row.blocksPerGame),
        sortValue: "blocks",
      },
      {
        key: "tov",
        header: "TOPG",
        align: "right",
        cell: (row) => fmtNum(row.turnoversPerGame),
        sortValue: "turnovers",
      },
      {
        key: "pf",
        header: "PFPG",
        align: "right",
        className: groupBorder,
        cell: (row) => fmtNum(row.personalFoulsPerGame),
        sortValue: "fouls",
      },
      {
        key: "ftPct",
        header: "FT%",
        align: "right",
        cell: (row) => fmtPct(row.ftPercent, 1),
        sortValue: "ft_pct",
      },
      {
        key: "twoPPct",
        header: "2P%",
        align: "right",
        cell: (row) => fmtPct(row.twoPtPercent, 1),
        sortValue: "two_pt_pct",
      },
      {
        key: "threePPct",
        header: "3P%",
        align: "right",
        className: groupBorder,
        cell: (row) => fmtPct(row.threePtPercent, 1),
        sortValue: "three_pt_pct",
      },
      {
        key: "eff",
        header: "EFF",
        align: "right",
        cell: (row) => fmtNum(row.efficiencyPerGame),
        sortValue: "efficiency",
      },
      {
        key: "pm",
        header: "+/-",
        align: "right",
        cell: (row) => fmtSigned(row.plusMinusPerGame),
        sortValue: "plus_minus",
      },
    ],
    [detailQuery, rankByPlayer, seasonQuery]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Players</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Musim {currentSeason} · {pagination.total.toLocaleString("en-US")} pemain
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PlayerCategoryFilter value={category} />
          <GamePhaseFilter value={phase} />
        </div>
      </div>

      <SectionCard bodyClassName="p-3">
        <PlayersFilters
          teams={teams}
          currentTeam={currentTeam}
          currentQuery={currentQuery}
        />
      </SectionCard>

      <SectionCard bodyClassName="p-0">
        {data.length === 0 ? (
          <EmptyState
            title="Tidak ada pemain"
            description="Filter saat ini tidak menghasilkan data. Coba ubah pencarian, tim, atau musim."
            resetHref="/players"
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={data}
              sortKey={sort}
              sortDir={dir}
              rowHref={(row) => `/players/${row.playerId}${detailQuery}`}
            />
            <div className="border-t p-4">
              <PaginationBar pagination={pagination} pageSizeOptions={[10, 25, 50]} />
            </div>
          </>
        )}
      </SectionCard>
    </div>
  );
}
