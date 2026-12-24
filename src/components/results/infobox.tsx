"use client";

import { motion } from "motion/react";
import { ExternalLink } from "lucide-react";
import { SpotlightCard } from "@/components/fx/spotlight-card";
import { dur, ease } from "@/lib/motion";
import type { Infobox as InfoboxData } from "@/types/search";

/** Knowledge panel (Wikipedia/Wikidata) with a clip-path reveal. */
export function Infobox({ data }: { data: InfoboxData }) {
  return (
    <motion.aside
      initial={{ opacity: 0, clipPath: "inset(0 0 100% 0 round 24px)" }}
      animate={{ opacity: 1, clipPath: "inset(0 0 0% 0 round 24px)" }}
      transition={{ duration: dur.lg, ease: ease.out, delay: 0.1 }}
      aria-label={`About ${data.title}`}
    >
      <SpotlightCard className="glass overflow-hidden rounded-3xl">
        {data.image && (
          <div className="relative h-40 overflow-hidden border-b border-border">
            {/* eslint-disable-next-line @next/next/no-img-element -- proxied third-party image */}
            <img src={data.image} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-bg-elevated/80 to-transparent" />
          </div>
        )}
        <div className="p-5">
          <h2 className="font-display text-xl font-semibold tracking-tight">{data.title}</h2>
          {data.content && <p className="mt-2 text-sm leading-relaxed text-fg-muted">{data.content}</p>}
          {data.attributes.length > 0 && (
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              {data.attributes.map((a) => (
                <div key={a.label} className="contents">
                  <dt className="text-fg-subtle">{a.label}</dt>
                  <dd className="text-fg">{a.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {data.urls.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {data.urls.map((u) => (
                <li key={u.url}>
                  <a
                    href={u.url}
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
                  >
                    {u.title} <ExternalLink className="h-3 w-3" />
                  </a>
                </li>
              ))}
            </ul>
          )}
          {data.engines.length > 0 && <p className="mt-4 text-[11px] text-fg-subtle">Source: {data.engines.join(", ")}</p>}
        </div>
      </SpotlightCard>
    </motion.aside>
  );
}
