"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/motion";

/** Accessible switch with a spring-driven knob. */
export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <label className={cn("flex cursor-pointer items-start justify-between gap-6 py-3", disabled && "cursor-not-allowed opacity-50")}>
      <span>
        <span className="block font-medium">{label}</span>
        {description && <span className="mt-0.5 block text-sm text-fg-muted">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-300",
          checked ? "justify-end border-transparent" : "justify-start border-border-strong bg-fg/[0.06]",
        )}
        style={checked ? { backgroundImage: "linear-gradient(135deg, var(--accent-1), var(--accent-2))" } : undefined}
      >
        <motion.span layout transition={spring.ui} className="h-[22px] w-[22px] rounded-full bg-white shadow-md" />
      </button>
    </label>
  );
}
