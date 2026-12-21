"use client";

import { motion } from "motion/react";
import { useId } from "react";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/motion";

/** Segmented control (radio group) with a sliding active pill. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full border border-border bg-fg/[0.03] p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn("relative rounded-full px-4 py-1.5 text-sm transition-colors", active ? "text-fg" : "text-fg-muted hover:text-fg")}
          >
            {active && <motion.span layoutId={`${id}-pill`} transition={spring.ui} className="absolute inset-0 rounded-full bg-fg/[0.09] shadow-sm" />}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
