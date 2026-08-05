"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Users, GitCompare } from "lucide-react";
import { cn } from "@/lib/utils";

export function PlayerNavTabs() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Preserve existing season/phase params when navigating
  const paramsString = searchParams.toString();
  const queryString = paramsString ? `?${paramsString}` : "";

  const isList = pathname === "/players";
  const isCompare = pathname === "/players/compare";

  return (
    <div className="flex items-center gap-1 border-b border-border mb-6">
      <Link
        href={`/players${queryString}`}
        className={cn(
          "flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors",
          isList
            ? "border-primary text-primary font-semibold"
            : "border-transparent text-muted-foreground hover:text-foreground"
        )}
      >
        <Users className="h-4 w-4" />
        Daftar Pemain
      </Link>

      <Link
        href={`/players/compare${queryString}`}
        className={cn(
          "flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors",
          isCompare
            ? "border-primary text-primary font-semibold"
            : "border-transparent text-muted-foreground hover:text-foreground"
        )}
      >
        <GitCompare className="h-4 w-4" />
        Perbandingan Pemain
      </Link>
    </div>
  );
}
