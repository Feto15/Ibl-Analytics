"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { GAME_PHASE_LABELS, type GamePhase } from "@/lib/game-phase";
import { cn } from "@/lib/utils";

const PHASE_OPTIONS: GamePhase[] = ["regular", "playoffs", "all"];

export function GamePhaseFilter({
  value,
  defaultPhase = "regular",
  resetPage = true,
}: {
  value: GamePhase;
  defaultPhase?: GamePhase;
  resetPage?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const updatePhase = (phase: GamePhase) => {
    const params = new URLSearchParams(searchParams.toString());
    if (phase === defaultPhase) params.delete("phase");
    else params.set("phase", phase);
    if (resetPage) params.set("page", "1");
    else params.delete("page");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  return (
    <div
      aria-label="Filter fase pertandingan"
      className="grid shrink-0 grid-cols-3 rounded-md border bg-muted/40 p-0.5 text-xs"
      role="group"
    >
      {PHASE_OPTIONS.map((phase) => (
        <button
          key={phase}
          type="button"
          aria-pressed={value === phase}
          onClick={() => updatePhase(phase)}
          className={cn(
            "h-7 whitespace-nowrap rounded px-1.5 sm:px-2 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            value === phase
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <span className="hidden sm:inline">{GAME_PHASE_LABELS[phase]}</span>
          <span className="sm:hidden">{phase === "regular" ? "Reguler" : GAME_PHASE_LABELS[phase]}</span>
        </button>
      ))}
    </div>
  );
}
