import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Clock3,
  ExternalLink,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getInsightArticle, insightArticles } from "@/lib/insights";

interface InsightArticlePageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return insightArticles.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: InsightArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = getInsightArticle(slug);

  if (!article) return {};

  return {
    title: `${article.shortTitle} | IBL Analytics Insights`,
    description: article.summary,
  };
}

export default async function InsightArticlePage({ params }: InsightArticlePageProps) {
  const { slug } = await params;
  const article = getInsightArticle(slug);

  if (!article) notFound();

  const articleIndex = insightArticles.findIndex((candidate) => candidate.slug === article.slug);
  const previousArticle = insightArticles[articleIndex - 1];
  const nextArticle = insightArticles[articleIndex + 1];

  return (
    <div className="p-4 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <Button asChild variant="ghost" size="sm" className="-ml-3">
          <Link href="/insights">
            <ArrowLeft className="size-4" />
            Semua artikel
          </Link>
        </Button>

        <header className="space-y-5 border-b pb-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="rounded-md">{article.category}</Badge>
              {article.metrics.map((metric) => (
                <Badge key={metric} variant="secondary" className="rounded-md font-mono">
                  {metric}
                </Badge>
              ))}
            </div>
            <h1 className="max-w-4xl text-2xl font-bold leading-tight tracking-normal sm:text-3xl">
              {article.title}
            </h1>
            <p className="max-w-3xl text-base leading-relaxed text-muted-foreground">
              {article.summary}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-3.5" />
              {article.publishedAt}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="size-3.5" />
              {article.readingMinutes} menit baca
            </span>
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="size-3.5" />
              Metodologi IBL Analytics
            </span>
          </div>
        </header>

        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_240px]">
          <article className="min-w-0">
            <dl className="grid border-y sm:grid-cols-3">
              {article.facts.map((fact) => (
                <div key={fact.label} className="border-b px-4 py-3 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0">
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {fact.label}
                  </dt>
                  <dd className="mt-1 text-sm font-medium">{fact.value}</dd>
                </div>
              ))}
            </dl>

            <div className="divide-y">
              {article.sections.map((section, index) => (
                <section key={section.title} id={`bagian-${index + 1}`} className="scroll-mt-20 py-8 first:pt-7">
                  <div className="mb-4 flex items-baseline gap-3">
                    <span className="font-mono text-xs font-semibold text-muted-foreground">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h2 className="text-xl font-semibold tracking-normal">{section.title}</h2>
                  </div>

                  <div className="space-y-4 text-sm leading-7 text-muted-foreground">
                    {section.paragraphs.map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}

                    {section.formulas && (
                      <div className="overflow-x-auto rounded-md border bg-muted/35 p-4 font-mono text-xs leading-6 text-foreground">
                        {section.formulas.map((formula) => (
                          <div key={formula} className="whitespace-nowrap">{formula}</div>
                        ))}
                      </div>
                    )}

                    {section.bullets && (
                      <ul className="space-y-2 pl-5 text-foreground marker:text-muted-foreground">
                        {section.bullets.map((bullet) => (
                          <li key={bullet} className="list-disc pl-1">{bullet}</li>
                        ))}
                      </ul>
                    )}

                    {section.note && (
                      <p className="border-l-2 border-primary bg-muted/25 px-4 py-3 text-foreground">
                        {section.note}
                      </p>
                    )}
                  </div>
                </section>
              ))}
            </div>

            <section id="referensi" className="scroll-mt-20 border-t py-8">
              <div className="mb-4 flex items-baseline gap-3">
                <span className="font-mono text-xs font-semibold text-muted-foreground">REF</span>
                <h2 className="text-xl font-semibold tracking-normal">Referensi utama</h2>
              </div>
              <div className="divide-y border-y">
                {article.references.map((reference) => (
                  <a
                    key={reference.url}
                    href={reference.url}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-start justify-between gap-4 py-4 outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="space-y-1">
                      <span className="block text-sm font-semibold">{reference.title}</span>
                      <span className="block text-xs font-medium text-muted-foreground">{reference.publisher}</span>
                      <span className="block max-w-2xl text-xs leading-relaxed text-muted-foreground">
                        {reference.description}
                      </span>
                    </span>
                    <ExternalLink className="mt-1 size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                  </a>
                ))}
              </div>
            </section>

            <nav className="grid gap-3 border-t pt-6 sm:grid-cols-2" aria-label="Artikel lain">
              <div>
                {previousArticle && (
                  <Button asChild variant="outline" className="h-auto w-full justify-start whitespace-normal py-3 text-left">
                    <Link href={`/insights/${previousArticle.slug}`}>
                      <ArrowLeft className="size-4" />
                      <span>
                        <span className="block text-[10px] uppercase text-muted-foreground">Sebelumnya</span>
                        <span className="block">{previousArticle.shortTitle}</span>
                      </span>
                    </Link>
                  </Button>
                )}
              </div>
              <div>
                {nextArticle && (
                  <Button asChild variant="outline" className="h-auto w-full justify-end whitespace-normal py-3 text-right">
                    <Link href={`/insights/${nextArticle.slug}`}>
                      <span>
                        <span className="block text-[10px] uppercase text-muted-foreground">Berikutnya</span>
                        <span className="block">{nextArticle.shortTitle}</span>
                      </span>
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                )}
              </div>
            </nav>
          </article>

          <aside className="hidden lg:block">
            <div className="sticky top-20 space-y-3 border-l pl-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Dalam artikel</p>
              <nav className="space-y-1" aria-label="Daftar isi">
                {article.sections.map((section, index) => (
                  <a
                    key={section.title}
                    href={`#bagian-${index + 1}`}
                    className="block py-1.5 text-xs leading-snug text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {index + 1}. {section.title}
                  </a>
                ))}
                <a href="#referensi" className="block py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground">
                  Referensi utama
                </a>
              </nav>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
