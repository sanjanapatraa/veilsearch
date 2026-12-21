"use client";

import { motion } from "motion/react";
import { Play, Video } from "lucide-react";
import { FadeImage } from "@/components/fx/fade-image";
import { relativeDate } from "@/components/results/format";
import { fadeUp, staggerContainer, stagger } from "@/lib/motion";
import type { SearchResult } from "@/types/search";

type Props = { results: SearchResult[]; newTab: boolean; actionsFor: (r: SearchResult) => React.ReactNode };

/** Videos: 16:9 thumbnails with duration, a play button that blooms on hover, and the channel. */
export function VideoGrid({ results, newTab, actionsFor }: Props) {
  const linkProps = newTab ? { target: "_blank", rel: "noopener noreferrer" } : { rel: "noreferrer" };
  return (
    <motion.ol
      className="grid gap-x-4 gap-y-7 sm:grid-cols-2 lg:grid-cols-3"
      initial="hidden"
      animate="show"
      variants={staggerContainer(stagger.grid)}
      aria-label="Search results"
    >
      {results.map((r) => (
        <motion.li key={r.id} variants={fadeUp} className="group relative list-none focus-within:z-20 hover:z-10">
          <div className="relative aspect-video overflow-hidden rounded-2xl border border-border">
            {r.thumbnail ? (
              <FadeImage src={r.thumbnail} className="absolute inset-0" imgClassName="group-hover:scale-[1.06]" />
            ) : (
              <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-accent-1/15 to-accent-2/10">
                <Video className="h-9 w-9 text-fg-subtle" />
              </div>
            )}
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/0 to-black/0 opacity-70 transition-opacity duration-500 group-hover:opacity-100" />
            <div aria-hidden className="absolute inset-0 grid place-items-center">
              <span className="grid h-14 w-14 scale-75 place-items-center rounded-full bg-white/90 text-black opacity-0 shadow-xl transition-[opacity,transform] duration-500 ease-[var(--ease-snap)] group-focus-within:scale-100 group-focus-within:opacity-100 group-hover:scale-100 group-hover:opacity-100">
                <Play className="ml-0.5 h-6 w-6 fill-current" />
              </span>
            </div>
            {r.duration && (
              <span className="absolute right-2 bottom-2 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[11.5px] text-white">{r.duration}</span>
            )}
          </div>
          <div className="mt-3 flex gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="line-clamp-2 text-[15.5px] leading-snug font-medium">
                <a href={r.url} {...linkProps} referrerPolicy="no-referrer" className="text-fg decoration-1 underline-offset-4 after:absolute after:inset-0 after:z-0 hover:underline">
                  {r.title}
                </a>
              </h3>
              <p className="mt-1 truncate text-[12.5px] text-fg-subtle">
                {[r.author, r.host, r.publishedAt ? relativeDate(r.publishedAt) : undefined].filter(Boolean).join(" · ")}
              </p>
            </div>
            <div className="relative z-10 shrink-0 opacity-60 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">{actionsFor(r)}</div>
          </div>
        </motion.li>
      ))}
    </motion.ol>
  );
}
