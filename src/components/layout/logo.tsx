import Link from "next/link";
import { ViewTransition } from "react";
import { cn } from "@/lib/cn";

/** VeilSearch mark: a lens partly covered by a veil arc. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("h-7 w-7", className)} aria-hidden>
      <defs>
        <linearGradient id="vs-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--accent-1)" />
          <stop offset="1" stopColor="var(--accent-2)" />
        </linearGradient>
      </defs>
      <circle cx="14" cy="14" r="9" fill="none" stroke="url(#vs-mark)" strokeWidth="2.6" />
      <path d="M21 21l6 6" stroke="url(#vs-mark)" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M6.5 11.5c3.8-4.2 11.2-4.2 15 0" fill="none" stroke="var(--fg)" strokeOpacity="0.85" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** `responsive` hides the wordmark on small screens. */
export function Logo({ compact = false, responsive = false, className }: { compact?: boolean; responsive?: boolean; className?: string }) {
  return (
    <Link href="/" aria-label="VeilSearch home" className={cn("group inline-flex items-center gap-2", className)} transitionTypes={["nav-back"]}>
      <ViewTransition name="vs-logo" share="morph" default="none">
        <span className="inline-flex items-center gap-2">
          <LogoMark className="transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:rotate-[-12deg]" />
          {!compact && (
            <span className={cn("font-display text-lg font-semibold tracking-tight text-fg", responsive && "hidden sm:inline")}>
              Veil<span className="text-gradient">Search</span>
            </span>
          )}
        </span>
      </ViewTransition>
    </Link>
  );
}
