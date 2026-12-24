"use client";

import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { useCallback, useRef } from "react";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/motion";

interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Max tilt in degrees (0 disables 3D tilt). Keep small (≤ 8) for readability. */
  tilt?: number;
  as?: "div" | "article" | "li";
}

/**
 * Card with a cursor-following border glow (CSS vars, no re-renders) and optional
 * subtle 3D tilt driven by springs. Styles for the glow live in globals.css (.spotlight).
 */
export function SpotlightCard({ tilt = 0, className, children, as = "div", ...rest }: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(py, [0, 1], [tilt, -tilt]), spring.soft);
  const rotateY = useSpring(useTransform(px, [0, 1], [-tilt, tilt]), spring.soft);

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      el.style.setProperty("--x", `${x}px`);
      el.style.setProperty("--y", `${y}px`);
      if (tilt && !reduced) {
        px.set(x / r.width);
        py.set(y / r.height);
      }
    },
    [px, py, tilt, reduced],
  );

  const onPointerLeave = useCallback(() => {
    px.set(0.5);
    py.set(0.5);
  }, [px, py]);

  const Comp = motion[as] as typeof motion.div;
  const useTilt = tilt > 0 && !reduced;

  return (
    <Comp
      ref={ref}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      style={useTilt ? { rotateX, rotateY, transformPerspective: 900 } : undefined}
      className={cn("spotlight", className)}
      {...(rest as React.ComponentProps<typeof motion.div>)}
    >
      {children}
    </Comp>
  );
}
