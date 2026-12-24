"use client";

import { motion } from "motion/react";
import { Clock, Newspaper } from "lucide-react";
import { FadeImage } from "@/components/fx/fade-image";
import { SpotlightCard } from "@/components/fx/spotlight-card";
import { SiteBadge } from "@/components/results/site-badge";
import { relativeDate } from "@/components/results/format";
import { fadeUp, staggerContainer, stagger } from "@/lib/motion";
import type { SearchResult } from "@/types/search";

type Props = { results: SearchResult[]; newTab: boolean; actionsFor: (r: SearchResult) => React.ReactNode };

/** News: a lead story, then a two-column grid of stories, newest-first signals already in the ranking. */
export function NewsGrid({ results, newTab, actionsFor }: Props) {
  const [lead, ...rest] = results;
  return (
    <motion.ol className="grid gap-4 sm:grid-cols-2" initial="hidden" animate="show" variants={staggerContainer(stagger.grid)} aria-label="Search results">
      <NewsCard result={lead} newTab={newTab} actions={actionsFor(lead)} lead />
      {rest.map((r) => (
        <NewsCard key={r.id} result={r} newTab={newTab} actions={actionsFor(r)} />
      ))}
    </motion.ol>
  );
}

function NewsCard({ result, newTab, actions, lead = false }: { result: SearchResult; newTab: boolean; actions: React.ReactNode; lead?: boolean }) {
  const linkProps = newTab ? { target: "_blank", rel: "noopener noreferrer" } : { rel: "noreferrer" };
  return (
    <motion.li variants={fadeUp} className={`relative list-none focus-within:z-20 hover:z-10 ${lead ? "sm:col-span-2" : ""}`}>
      <SpotlightCard
        as="article"
        className={`group h-full overflow-hidden rounded-2xl border border-border bg-card/40 transition-colors duration-300 hover:border-border-strong hover:bg-card ${lead ? "sm:grid sm:grid-cols-[1.1fr_1fr]" : ""}`}
      >
        {result.thumbnail ? (
          <FadeImage
            src={result.thumbnail}
            className={lead ? "aspect-[16/9] sm:aspect-auto sm:h-full sm:min-h-[260px]" : "aspect-[16/9]"}
            imgClassName="group-hover:scale-[1.05]"
          />
        ) : (
          lead && (
            <div className="hidden place-items-center bg-gradient-to-br from-accent-1/15 to-accent-2/10 sm:grid">
              <Newspaper className="h-10 w-10 text-fg-subtle" />
            </div>
          )
        )}
        <div className={lead ? "p-5 sm:p-7" : "p-4 sm:p-5"}>
          <div className="mb-2 flex items-center gap-2 text-[12.5px] text-fg-subtle">
            <SiteBadge host={result.host} />
            <span className="truncate font-medium text-fg-muted">{result.source ?? result.host}</span>
            {result.publishedAt && (
              <span className="inline-flex shrink-0 items-center gap-1">
                <Clock className="h-3 w-3" />
                <time dateTime={result.publishedAt}>{relativeDate(result.publishedAt)}</time>
              </span>
            )}
            {actions && <div className="relative z-10 ml-auto opacity-60 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">{actions}</div>}
          </div>
          <h3 className={`font-medium leading-snug ${lead ? "font-display text-2xl tracking-tight sm:text-[28px]" : "line-clamp-3 text-[17px]"}`}>
            <a href={result.url} {...linkProps} referrerPolicy="no-referrer" className="text-fg decoration-1 underline-offset-4 after:absolute after:inset-0 after:z-0 hover:underline">
              {result.title}
            </a>
          </h3>
          {result.snippet && <p className={`mt-2 text-[14.5px] leading-relaxed text-fg-muted ${lead ? "line-clamp-4" : "line-clamp-2"}`}>{result.snippet}</p>}
        </div>
      </SpotlightCard>
    </motion.li>
  );
}
