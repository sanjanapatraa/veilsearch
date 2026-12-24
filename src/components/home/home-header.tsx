"use client";

import { motion, useScroll, useTransform } from "motion/react";

/** Fixed header whose glass background fades in once the page scrolls (opacity only). */
export function HomeHeader({ children }: { children: React.ReactNode }) {
  const { scrollY } = useScroll();
  const opacity = useTransform(scrollY, [0, 120], [0, 1]);
  return (
    <header style={{ viewTransitionName: "site-header" }} className="fixed inset-x-0 top-0 z-40">
      <motion.div aria-hidden style={{ opacity }} className="absolute inset-0 border-b border-border bg-bg/70 backdrop-blur-xl" />
      <div className="relative">{children}</div>
    </header>
  );
}
