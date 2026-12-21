"use client";

import { motion } from "motion/react";
import { ArrowUpRight, Clock, Pin, PlayCircle, TrendingDown, TrendingUp } from "lucide-react";
import { SpotlightCard } from "@/components/fx/spotlight-card";
import { SiteBadge } from "@/components/results/site-badge";
import { relativeDate } from "@/components/results/format";
import { fadeUp } from "@/lib/motion";
import type { SearchResult } from "@/types/search";

const RULE_BADGE = {
  pin: { icon: Pin, label: "Pinned" },
  raise: { icon: TrendingUp, label: "Raised" },
  lower: { icon: TrendingDown, label: "Lowered" },
} as const;

/** One web/news/video result. Rendered as text only (no HTML from engines). */
export function ResultCard({
  result,
  newTab,
  actions,
}: {
  result: SearchResult;
  newTab: boolean;
  actions?: React.ReactNode;
}) {
  const badge = result.rule && result.rule !== "block" ? RULE_BADGE[result.rule] : undefined;
  const linkProps = newTab ? { target: "_blank", rel: "noopener noreferrer" } : { rel: "noreferrer" };

  return (
    <motion.li variants={fadeUp} layout="position" className="relative list-none focus-within:z-20 hover:z-10">
      <SpotlightCard as="article" className="group rounded-2xl border border-transparent p-4 transition-colors duration-300 hover:border-border hover:bg-card sm:p-5">
        <div className="flex gap-4">
          <div className="min-w-0 flex-1">
            <div className="mb-1.5 flex items-center gap-2.5 text-[13px]">
              <SiteBadge host={result.host} />
              <div className="min-w-0 leading-tight">
                <div className="truncate font-medium text-fg">{result.host}</div>
                {result.displayPath && <div className="truncate text-fg-subtle">{result.displayPath}</div>}
              </div>
              {badge && (
                <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[11px] text-fg-muted">
                  <badge.icon className="h-3 w-3" />
                  {badge.label}
                </span>
              )}
              {actions && <div className="relative z-10 ml-auto opacity-60 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">{actions}</div>}
            </div>

            <h3 className="text-[17px] leading-snug font-medium sm:text-lg">
              <a
                href={result.url}
                {...linkProps}
                referrerPolicy="no-referrer"
                className="result-link text-link decoration-1 underline-offset-4 after:absolute after:inset-0 after:z-0 hover:underline"
              >
                {result.title}
                <ArrowUpRight className="ml-1 inline h-4 w-4 -translate-x-1 opacity-0 transition-all duration-300 ease-[var(--ease-out-expo)] group-hover:translate-x-0 group-hover:opacity-70" />
              </a>
            </h3>

            {result.snippet && <p className="mt-1.5 line-clamp-3 text-[14.5px] leading-relaxed text-fg-muted">{result.snippet}</p>}

            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-fg-subtle">
              {result.publishedAt && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  <time dateTime={result.publishedAt}>{relativeDate(result.publishedAt)}</time>
                </span>
              )}
              {result.duration && (
                <span className="inline-flex items-center gap-1">
                  <PlayCircle className="h-3 w-3" />
                  {result.duration}
                </span>
              )}
              {result.author && <span>{result.author}</span>}
              <span className="flex flex-wrap gap-1">
                {result.engines.slice(0, 4).map((e) => (
                  <span key={e} className="rounded-md bg-fg/[0.04] px-1.5 py-0.5 font-mono text-[10.5px]">
                    {e}
                  </span>
                ))}
              </span>
            </div>
          </div>

          {result.thumbnail && (
            <div className="relative hidden h-[84px] w-[128px] shrink-0 overflow-hidden rounded-xl border border-border sm:block">
              {/* eslint-disable-next-line @next/next/no-img-element -- proxied third-party image, dimensions unknown */}
              <img
                src={result.thumbnail}
                alt=""
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-[1.06]"
              />
            </div>
          )}
        </div>
      </SpotlightCard>
    </motion.li>
  );
}
