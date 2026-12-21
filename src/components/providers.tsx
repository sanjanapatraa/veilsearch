"use client";

import { MotionConfig } from "motion/react";
import { SmoothScroll } from "@/components/fx/smooth-scroll";

/** Client-side providers: global motion config and smooth scrolling. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    // reducedMotion="user": transforms are skipped when the OS asks for reduced motion;
    // opacity fades still run so state changes remain visible.
    <MotionConfig reducedMotion="user" transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
      <SmoothScroll>{children}</SmoothScroll>
    </MotionConfig>
  );
}
