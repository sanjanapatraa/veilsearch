"use client";

import { motion } from "motion/react";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { SearchBox } from "@/components/search/search-box";
import { dur, ease, maskUp, pop, staggerContainer, stagger } from "@/lib/motion";

const CHIPS = ["privacy tools", "open source alternatives", "!!w encryption", "latest science news", "learn rust"];

/**
 * Above-the-fold entrance, choreographed to finish in ~1.1s:
 *  0.00s badge fades in → 0.05s headline lines mask-reveal (staggered)
 *  0.35s subtext fades up → 0.45s search box rises → 0.6s chips pop in sequence.
 * Change timings via the delays below or the tokens in lib/motion.ts.
 */
export function Hero() {
  return (
    <section className="relative mx-auto flex min-h-[78svh] max-w-4xl flex-col items-center justify-center px-4 pt-24 pb-16 text-center sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: dur.md, ease: ease.out }}
        className="glass mb-7 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12.5px] text-fg-muted"
      >
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
        Private metasearch · no tracking · no ads
      </motion.div>

      <motion.h1
        className="font-display text-[clamp(2.6rem,7.5vw,5.4rem)] leading-[0.98] font-semibold tracking-[-0.035em]"
        initial="hidden"
        animate="show"
        variants={staggerContainer(stagger.hero, 0.05)}
      >
        <span className="block overflow-hidden pb-[0.08em]">
          <motion.span className="block" variants={maskUp}>
            Search the web.
          </motion.span>
        </span>
        <span className="block overflow-hidden pb-[0.08em]">
          <motion.span className="text-gradient animate-gradient-pan block" variants={maskUp}>
            Leave no trace.
          </motion.span>
        </span>
      </motion.h1>

      <motion.p
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: dur.md, ease: ease.out, delay: 0.35 }}
        className="mt-6 max-w-xl text-[17px] leading-relaxed text-fg-muted"
      >
        VeilSearch asks dozens of search engines for you, removes spam, and shows clean results. Engines never see who you are.
      </motion.p>

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: dur.md, ease: ease.out, delay: 0.45 }}
        className="mt-10 flex w-full justify-center"
      >
        <SearchBox size="hero" autoFocus />
      </motion.div>

      <motion.ul
        className="mt-6 flex flex-wrap justify-center gap-2"
        initial="hidden"
        animate="show"
        variants={staggerContainer(0.04, 0.6)}
        aria-label="Example searches"
      >
        {CHIPS.map((c) => (
          <motion.li key={c} variants={pop}>
            <Link
              href={`/search?q=${encodeURIComponent(c)}`}
              className="inline-flex rounded-full border border-border bg-bg-elevated/40 px-3.5 py-1.5 text-[13px] text-fg-muted backdrop-blur transition-all duration-300 ease-[var(--ease-out-expo)] hover:-translate-y-0.5 hover:border-border-strong hover:text-fg"
            >
              {c}
            </Link>
          </motion.li>
        ))}
      </motion.ul>
    </section>
  );
}
