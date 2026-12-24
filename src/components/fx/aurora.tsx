"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";

/**
 * Ambient background: radial-gradient blobs (no filter blur, cheap to composite)
 * that drift slowly via CSS transform and parallax with scroll.
 * Change colours with --aurora-1/2/3 in globals.css.
 */
export function Aurora({ intensity = 1 }: { intensity?: number }) {
  const reduced = useReducedMotion();
  const { scrollY } = useScroll();
  const y1 = useTransform(scrollY, [0, 800], [0, reduced ? 0 : -140]);
  const y2 = useTransform(scrollY, [0, 800], [0, reduced ? 0 : -60]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" style={{ opacity: intensity }}>
      <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" />
      <motion.div style={{ y: y1 }} className="absolute -top-[30%] left-1/2 h-[90vh] w-[110vw] -translate-x-1/2">
        <div
          className="animate-drift h-full w-full will-change-transform"
          style={{ background: "radial-gradient(closest-side, var(--aurora-1), transparent)" }}
        />
      </motion.div>
      <motion.div style={{ y: y2 }} className="absolute -top-[10%] -right-[20%] h-[70vh] w-[70vw]">
        <div
          className="animate-drift-slow h-full w-full will-change-transform"
          style={{ background: "radial-gradient(closest-side, var(--aurora-2), transparent)" }}
        />
      </motion.div>
      <div
        className="absolute top-[30%] -left-[25%] h-[60vh] w-[60vw]"
        style={{ background: "radial-gradient(closest-side, var(--aurora-3), transparent)" }}
      />
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-bg to-transparent" />
    </div>
  );
}
