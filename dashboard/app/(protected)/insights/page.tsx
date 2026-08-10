import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Clock3,
  Gauge,
  Network,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { insightArticles, type InsightAccent } from "@/lib/insights";

export const metadata = {
  title: "Insights | IBL Analytics",
  description: "Artikel metodologi untuk metrik Advanced IBL Analytics.",
};

const accentStyles: Record<
  InsightAccent,
  { icon: string; line: string; Icon: typeof Activity }
> = {
  orange: {
    icon: "bg-orange-500/10 text-orange-600 dark:text-orange-400",
    line: "bg-orange-500",
    Icon: Gauge,
  },
  emerald: {
    icon: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    line: "bg-emerald-500",
    Icon: BarChart3,
  },
  blue: {
    icon: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    line: "bg-blue-500",
    Icon: Activity,
  },
  violet: {
    icon: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
    line: "bg-violet-500",
    Icon: Network,
  },
};

export default function InsightsPage() {
  return (
    <div className="space-y-6 p-4 sm:p-6">
      <header className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <BookOpen className="size-4" />
            IBL Analytics Insights
          </div>
          <h1 className="text-2xl font-bold tracking-normal">Metodologi Advanced</h1>
          <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
            Penjelasan metode, adaptasi untuk data IBL, cara membaca hasil, dan batas penggunaan setiap metrik.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/advanced">
            Buka Advanced
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      </header>

      <section className="grid gap-4 md:grid-cols-2" aria-label="Daftar artikel metodologi">
        {insightArticles.map((article) => {
          const accent = accentStyles[article.accent];
          const Icon = accent.Icon;

          return (
            <Card key={article.slug} className="relative gap-4 overflow-hidden rounded-lg py-5 shadow-xs">
              <div className={`absolute inset-y-0 left-0 w-1 ${accent.line}`} aria-hidden="true" />
              <CardHeader className="gap-3 px-5">
                <div className="flex items-start justify-between gap-3">
                  <div className={`flex size-9 shrink-0 items-center justify-center rounded-md ${accent.icon}`}>
                    <Icon className="size-4.5" />
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">
                    {String(article.order).padStart(2, "0")}
                  </span>
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">{article.category}</p>
                  <CardTitle className="text-base leading-snug">{article.title}</CardTitle>
                  <p className="text-sm leading-relaxed text-muted-foreground">{article.summary}</p>
                </div>
              </CardHeader>
              <CardContent className="mt-auto space-y-4 px-5">
                <div className="flex flex-wrap gap-1.5">
                  {article.metrics.map((metric) => (
                    <Badge key={metric} variant="outline" className="rounded-md font-mono text-[11px]">
                      {metric}
                    </Badge>
                  ))}
                </div>
                <div className="flex items-center justify-between gap-3 border-t pt-4">
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock3 className="size-3.5" />
                    {article.readingMinutes} menit
                  </span>
                  <Button asChild variant="ghost" size="sm" className="-mr-2">
                    <Link href={`/insights/${article.slug}`}>
                      Baca artikel
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <section className="border-y bg-muted/20 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        Artikel menjelaskan implementasi aktif IBL Analytics. Setiap adaptasi, asumsi possession, dan batas kualitas data dinyatakan terpisah dari metode referensi aslinya.
      </section>
    </div>
  );
}
