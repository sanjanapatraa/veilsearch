"use client";

import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, ChevronLeft, ChevronRight, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { ImageGrid } from "@/components/results/image-grid";
import { Infobox } from "@/components/results/infobox";
import { ResultCard } from "@/components/results/result-card";
import { NewsGrid } from "@/components/results/news-grid";
import { VideoGrid } from "@/components/results/video-grid";
import { ResultActions } from "@/components/results/result-actions";
import { AiSummary } from "@/components/results/ai-summary";
import { SaveSearchButton } from "@/components/results/save-search-button";
import { useState } from "react";
import { dur, ease, fadeUp, staggerContainer, stagger } from "@/lib/motion";
import { CATEGORIES, type SearchResponse } from "@/types/search";

/** Position of a view along the tabs and pages, so transitions can follow direction. */
function ordinal(category: string, page: number): number {
  return Math.max(0, CATEGORIES.indexOf(category as (typeof CATEGORIES)[number])) * 100 + page;
}

/** Slide toward the tab or page you moved to; a new query rises in from below. */
const viewVariants = {
  enter: (dir: number) => (dir ? { opacity: 0, x: dir * 48 } : { opacity: 0, y: 12 }),
  center: { opacity: 1, x: 0, y: 0 },
  exit: (dir: number) => (dir ? { opacity: 0, x: dir * -36, transition: { duration: dur.xs } } : { opacity: 0, y: -6, transition: { duration: dur.xs } }),
};

function hrefFor(q: string, category: string, page: number) {
  const p = new URLSearchParams({ q });
  if (category !== "general") p.set("category", category);
  if (page > 1) p.set("page", String(page));
  return `/search?${p.toString()}`;
}

export interface ResultsViewProps {
  data: SearchResponse;
  newTab: boolean;
  aiAvailable: boolean;
  aiAuto: boolean;
  signedIn: boolean;
  saved: boolean;
}

/** Client view of one results page. Keyed by query/category/page so changes cross-fade. */
export function ResultsView({ data, newTab, aiAvailable, aiAuto, signedIn, saved }: ResultsViewProps) {
  const viewKey = `${data.query}|${data.category}|${data.page}`;
  // Direction of travel, derived when the view changes (React's "adjust state on prop change").
  const [nav, setNav] = useState({ key: viewKey, query: data.query, pos: ordinal(data.category, data.page), dir: 0 });
  if (nav.key !== viewKey) {
    const pos = ordinal(data.category, data.page);
    setNav({ key: viewKey, query: data.query, pos, dir: nav.query === data.query ? Math.sign(pos - nav.pos) : 0 });
  }
  const isImages = data.category === "images";
  // Images, news and videos use the full width; web results keep the infobox column.
  const wide = data.category !== "general";
  const actionsFor = (r: SearchResponse["results"][number]) => <ResultActions host={r.host} signedIn={signedIn} />;

  return (
    <AnimatePresence mode="wait" initial={false} custom={nav.dir}>
      <motion.div
        key={viewKey}
        custom={nav.dir}
        variants={viewVariants}
        initial="enter"
        animate="center"
        exit="exit"
        transition={{ duration: dur.md, ease: ease.out }}
        className={wide ? "" : "grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]"}
      >
        <div className="min-w-0">
          <StatusLine data={data} action={signedIn ? <SaveSearchButton query={data.query} category={data.category} initialSaved={saved} /> : undefined} />

          {data.corrections.length > 0 && (
            <p className="mb-4 text-sm text-fg-muted">
              Did you mean{" "}
              <Link href={hrefFor(data.corrections[0], data.category, 1)} className="font-medium text-link hover:underline">
                {data.corrections[0]}
              </Link>
              ?
            </p>
          )}

          {data.answers.length > 0 && (
            <motion.div variants={fadeUp} initial="hidden" animate="show" className="glass mb-5 rounded-2xl p-5">
              {data.answers.map((a) => (
                <p key={a} className="font-display text-2xl font-semibold tracking-tight">
                  {a}
                </p>
              ))}
            </motion.div>
          )}

          {!isImages && data.page === 1 && aiAvailable && data.results.length > 0 && (
            <AiSummary query={data.query} results={data.results.slice(0, 8)} auto={aiAuto} />
          )}

          {data.results.length === 0 ? (
            <EmptyState query={data.query} blocked={data.blockedCount} />
          ) : isImages ? (
            <ImageGrid results={data.results} />
          ) : data.category === "news" ? (
            <NewsGrid results={data.results} newTab={newTab} actionsFor={actionsFor} />
          ) : data.category === "videos" ? (
            <VideoGrid results={data.results} newTab={newTab} actionsFor={actionsFor} />
          ) : (
            <motion.ol
              className="-mx-4 space-y-1 sm:-mx-5"
              initial="hidden"
              animate="show"
              variants={staggerContainer(stagger.results)}
              aria-label="Search results"
            >
              {data.results.map((r) => (
                <ResultCard key={r.id} result={r} newTab={newTab} actions={actionsFor(r)} />
              ))}
            </motion.ol>
          )}

          {data.results.length > 0 && <Pagination data={data} />}

          {data.suggestions.length > 0 && (
            <section className="mt-10" aria-labelledby="related-heading">
              <h2 id="related-heading" className="mb-3 text-sm font-medium text-fg-muted">
                Related searches
              </h2>
              <motion.ul className="flex flex-wrap gap-2" initial="hidden" animate="show" variants={staggerContainer(0.05, 0.2)}>
                {data.suggestions.map((s) => (
                  <motion.li key={s} variants={fadeUp}>
                    <Link
                      href={hrefFor(s, data.category, 1)}
                      className="inline-flex rounded-full border border-border px-3.5 py-1.5 text-sm text-fg-muted transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong hover:text-fg"
                    >
                      {s}
                    </Link>
                  </motion.li>
                ))}
              </motion.ul>
            </section>
          )}
        </div>

        {!wide && data.infobox && (
          <div className="hidden lg:block">
            <div className="sticky top-32">
              <Infobox data={data.infobox} />
            </div>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}

function StatusLine({ data, action }: { data: SearchResponse; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-fg-subtle">
      <span>
        {data.results.length} results · {(data.tookMs / 1000).toFixed(2)}s
      </span>
      <span className="inline-flex items-center gap-1 text-emerald-500/90">
        <ShieldCheck className="h-3.5 w-3.5" /> Private: not logged, not tracked
      </span>
      {data.blockedCount > 0 && (
        <span className="inline-flex items-center gap-1">
          <Sparkles className="h-3.5 w-3.5" /> {data.blockedCount} spam {data.blockedCount === 1 ? "site" : "sites"} filtered
        </span>
      )}
      {data.unresponsiveEngines.length > 0 && (
        <span className="inline-flex items-center gap-1" title={data.unresponsiveEngines.join(", ")}>
          <AlertTriangle className="h-3.5 w-3.5" /> {data.unresponsiveEngines.length} engine{data.unresponsiveEngines.length > 1 ? "s" : ""} slow
        </span>
      )}
      {action && <span className="ml-auto">{action}</span>}
    </div>
  );
}

function Pagination({ data }: { data: SearchResponse }) {
  const hasPrev = data.page > 1;
  const hasNext = data.page < 20 && data.results.length >= 8;
  if (!hasPrev && !hasNext) return null;
  const btn =
    "group inline-flex items-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm text-fg-muted transition-colors hover:border-border-strong hover:text-fg";
  return (
    <nav aria-label="Pagination" className="mt-8 flex items-center justify-between">
      {hasPrev ? (
        <Link href={hrefFor(data.query, data.category, data.page - 1)} className={btn}>
          <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" /> Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm text-fg-subtle">Page {data.page}</span>
      {hasNext ? (
        <Link href={hrefFor(data.query, data.category, data.page + 1)} className={btn}>
          Next <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

function EmptyState({ query, blocked }: { query: string; blocked: number }) {
  return (
    <motion.div variants={fadeUp} initial="hidden" animate="show" className="glass rounded-3xl px-6 py-14 text-center">
      <p className="font-display text-xl font-semibold">No results for “{query}”</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-fg-muted">
        Try different words, a broader search, or another category.
        {blocked > 0 && ` ${blocked} result${blocked > 1 ? "s were" : " was"} hidden by your block rules.`}
      </p>
    </motion.div>
  );
}
