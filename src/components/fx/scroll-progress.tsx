"use client";

import { motion, useScroll, useSpring } from "motion/react";

/** Thin gradient bar at the top of the viewport showing page scroll progress (scaleX only). */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 32, restDelta: 0.001 });
  return (
    <motion.div
      aria-hidden
      className="fixed inset-x-0 top-0 z-[60] h-[2px] origin-left"
      style={{ scaleX, backgroundImage: "linear-gradient(90deg, var(--accent-1), var(--accent-2))" }}
    />
  );
}
