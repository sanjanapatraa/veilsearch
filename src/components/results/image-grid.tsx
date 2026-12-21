"use client";

import { AnimatePresence, motion } from "motion/react";
import { ExternalLink, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useLenis } from "lenis/react";
import { dur, ease, fadeUp, spring, staggerContainer, stagger } from "@/lib/motion";
import type { SearchResult } from "@/types/search";

/**
 * Image results: staggered grid, image scale inside overflow-hidden frames, and a
 * lightbox that grows out of the clicked tile (shared layoutId).
 */
export function ImageGrid({ results }: { results: SearchResult[] }) {
  const [selected, setSelected] = useState<SearchResult | null>(null);
  const lenis = useLenis();

  useEffect(() => {
    if (!selected) return;
    lenis?.stop();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSelected(null);
    window.addEventListener("keydown", onKey);
    return () => {
      lenis?.start();
      window.removeEventListener("keydown", onKey);
    };
  }, [selected, lenis]);

  const visible = results.filter((r) => r.thumbnail || r.image);

  if (visible.length === 0) {
    return <p className="py-10 text-center text-fg-muted">No images could be loaded privately for this search.</p>;
  }

  return (
    <>
      <motion.ul
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
        initial="hidden"
        animate="show"
        variants={staggerContainer(stagger.grid)}
      >
        {visible.map((r) => (
          <motion.li key={r.id} variants={fadeUp} className="list-none">
            <button
              type="button"
              onClick={() => setSelected(r)}
              className="group relative block aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border bg-card text-left"
              aria-label={`Open image: ${r.title}`}
            >
              <motion.div layoutId={`img-${r.id}`} className="absolute inset-0" transition={spring.layout}>
                {/* eslint-disable-next-line @next/next/no-img-element -- proxied third-party image */}
                <img
                  src={r.thumbnail ?? r.image}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-[1.08]"
                />
              </motion.div>
              <div className="absolute inset-x-0 bottom-0 translate-y-2 bg-gradient-to-t from-black/75 to-transparent p-3 opacity-0 transition-all duration-300 ease-[var(--ease-out-expo)] group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                <p className="line-clamp-1 text-[13px] font-medium text-white">{r.title}</p>
                <p className="text-[11px] text-white/70">{r.source ?? r.host}</p>
              </div>
            </button>
          </motion.li>
        ))}
      </motion.ul>

      <AnimatePresence>
        {selected && (
          <motion.div
            className="fixed inset-0 z-[70] grid place-items-center p-4 sm:p-10"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: dur.sm, ease: ease.out }}
            role="dialog"
            aria-modal="true"
            aria-label={selected.title}
          >
            <button type="button" aria-label="Close" className="absolute inset-0 bg-black/80" onClick={() => setSelected(null)} />
            <div className="relative z-10 flex max-h-full w-full max-w-4xl flex-col gap-3">
              <motion.div layoutId={`img-${selected.id}`} transition={spring.layout} className="relative overflow-hidden rounded-2xl bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element -- proxied third-party image */}
                <img
                  src={selected.image ?? selected.thumbnail}
                  alt={selected.title}
                  referrerPolicy="no-referrer"
                  className="mx-auto max-h-[72vh] w-auto object-contain"
                />
              </motion.div>
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0, transition: { delay: 0.15, duration: dur.md, ease: ease.out } }}
                exit={{ opacity: 0, y: 6 }}
                className="flex items-center gap-3 text-white"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{selected.title}</p>
                  <p className="text-sm text-white/60">
                    {selected.source ?? selected.host}
                    {selected.resolution ? ` · ${selected.resolution}` : ""}
                  </p>
                </div>
                <a
                  href={selected.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-sm transition-colors hover:bg-white/20"
                >
                  Visit page <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  autoFocus
                  onClick={() => setSelected(null)}
                  className="grid h-9 w-9 place-items-center rounded-full bg-white/10 transition-colors hover:bg-white/20"
                  aria-label="Close image"
                >
                  <X className="h-4 w-4" />
                </button>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
