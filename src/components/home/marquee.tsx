"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";

const ENGINES = ["DuckDuckGo", "Startpage", "Mojeek", "Wikipedia", "Wikidata", "arXiv", "GitHub", "Stack Overflow", "YouTube", "MDN", "PyPI", "Google Scholar", "Openverse", "Bing News"];

/** Horizontal row tied to vertical scroll: engine names slide sideways as the page moves. */
export function EngineMarquee() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const x1 = useTransform(scrollYProgress, [0, 1], reduced ? ["0%", "0%"] : ["0%", "-30%"]);
  const x2 = useTransform(scrollYProgress, [0, 1], reduced ? ["-30%", "-30%"] : ["-30%", "0%"]);

  const row = (
    <>
      {[...ENGINES, ...ENGINES].map((e, i) => (
        <span key={`${e}-${i}`} className="font-display text-3xl font-semibold tracking-tight text-fg/15 sm:text-5xl">
          {e}
          <span className="mx-6 text-accent-1/40 sm:mx-10">✦</span>
        </span>
      ))}
    </>
  );

  return (
    <div ref={ref} aria-label="Engines VeilSearch can query" className="relative overflow-hidden py-10 [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
      <motion.div style={{ x: x1 }} className="flex whitespace-nowrap">
        {row}
      </motion.div>
      <motion.div style={{ x: x2 }} className="mt-3 flex whitespace-nowrap" aria-hidden>
        {row}
      </motion.div>
    </div>
  );
}
