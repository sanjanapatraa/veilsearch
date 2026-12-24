import type { Transition, Variants } from "motion/react";

/**
 * VeilSearch motion system. Every animation pulls its timing from here,
 * so speeds and feel can be tuned in one place.
 *
 * Rules: animate only transform / opacity / clip-path; ease-out for things
 * arriving, springs for things the user touches; reduced motion is respected
 * globally via <MotionConfig reducedMotion="user"> in providers.tsx.
 */

/** Cubic-bezier curves. */
export const ease = {
  /** Smooth deceleration: reveals, entrances. */
  out: [0.22, 1, 0.36, 1],
  /** Symmetric: view and state transitions. */
  inOut: [0.65, 0, 0.35, 1],
  /** Slight overshoot: small pops (chips, badges, CTA). */
  snap: [0.34, 1.56, 0.64, 1],
} as const satisfies Record<string, readonly [number, number, number, number]>;

/** Durations in seconds. */
export const dur = {
  xs: 0.15, // hovers, colour changes
  sm: 0.25, // small UI (menus, tooltips)
  md: 0.45, // reveals
  lg: 0.7, // hero, large surfaces
} as const;

/** Stagger between children, in seconds. */
export const stagger = {
  results: 0.04,
  hero: 0.08,
  grid: 0.06,
} as const;

/** Spring presets for interactive elements. */
export const spring = {
  /** Tab pill, toggles, menus: fast, no wobble. */
  ui: { type: "spring", stiffness: 400, damping: 32, mass: 0.8 },
  /** Magnetic buttons, tilt: soft and physical. */
  soft: { type: "spring", stiffness: 160, damping: 22, mass: 0.8 },
  /** Layout changes (lists reordering, cards expanding). */
  layout: { type: "spring", stiffness: 260, damping: 30, mass: 0.9 },
} as const satisfies Record<string, Transition>;

/** Viewport options for scroll reveals: trigger once, slightly before fully in view. */
export const revealViewport = { once: true, amount: 0.2, margin: "0px 0px -8% 0px" } as const;

/** Fade-up reveal. Offset in px is the `custom` value (default 18). */
export const fadeUp: Variants = {
  hidden: (offset: number = 18) => ({ opacity: 0, y: offset }),
  show: { opacity: 1, y: 0, transition: { duration: dur.md, ease: ease.out } },
};

/** Clip-path mask reveal from the bottom (headlines). */
export const maskUp: Variants = {
  hidden: { clipPath: "inset(0 0 100% 0)", y: "35%" },
  show: { clipPath: "inset(0 0 0% 0)", y: "0%", transition: { duration: dur.lg, ease: ease.out } },
};

/** Container that staggers its children. */
export function staggerContainer(gap: number = stagger.results, delay = 0): Variants {
  return {
    hidden: {},
    show: { transition: { staggerChildren: gap, delayChildren: delay } },
  };
}

/** Small pop for chips and CTAs. */
export const pop: Variants = {
  hidden: { opacity: 0, scale: 0.85 },
  show: { opacity: 1, scale: 1, transition: { duration: dur.sm + 0.1, ease: ease.snap } },
};
