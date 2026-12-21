"use client";

import { motion } from "motion/react";
import { fadeUp, revealViewport, staggerContainer } from "@/lib/motion";

/** Fades/slides content up the first time it enters the viewport (never re-hides). */
export function Reveal({
  children,
  className,
  offset = 18,
  delay = 0,
  as = "div",
}: {
  children: React.ReactNode;
  className?: string;
  offset?: number;
  delay?: number;
  as?: "div" | "section" | "li" | "article";
}) {
  const Comp = motion[as] as typeof motion.div;
  return (
    <Comp
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={revealViewport}
      custom={offset}
      variants={fadeUp}
      transition={{ delay }}
    >
      {children}
    </Comp>
  );
}

/** Staggers direct <RevealItem> children as the group scrolls into view. */
export function RevealGroup({ children, className, gap }: { children: React.ReactNode; className?: string; gap?: number }) {
  return (
    <motion.div className={className} initial="hidden" whileInView="show" viewport={revealViewport} variants={staggerContainer(gap)}>
      {children}
    </motion.div>
  );
}

export function RevealItem({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div className={className} variants={fadeUp}>
      {children}
    </motion.div>
  );
}
