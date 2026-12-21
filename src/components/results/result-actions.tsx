"use client";

import { AnimatePresence, motion } from "motion/react";
import { Ban, Check, MoreHorizontal, Pin, TrendingDown, TrendingUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { dur, spring } from "@/lib/motion";
import type { DomainAction } from "@/types/search";

const ACTIONS: { action: DomainAction; label: string; icon: typeof Ban; tone?: string }[] = [
  { action: "pin", label: "Always show first", icon: Pin },
  { action: "raise", label: "Show more often", icon: TrendingUp },
  { action: "lower", label: "Show less often", icon: TrendingDown },
  { action: "block", label: "Block this site", icon: Ban, tone: "text-rose-400" },
];

/** Per-result menu to personalise ranking for a site. Saves to the account or the preferences cookie. */
export function ResultActions({ host, signedIn }: { host: string; signedIn: boolean }) {
  const router = useRouter();
  const menuId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<DomainAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function apply(action: DomainAction) {
    setError(null);
    const res = await fetch("/api/rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domain: host, action }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      setError(body?.error?.message ?? "Could not save the rule.");
      return;
    }
    setDone(action);
    window.setTimeout(() => {
      setOpen(false);
      setDone(null);
      startTransition(() => router.refresh());
    }, 650);
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Ranking options for ${host}`}
        disabled={pending}
        className="grid h-7 w-7 place-items-center rounded-full text-fg-subtle transition-colors hover:bg-fg/[0.06] hover:text-fg"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            role="menu"
            initial={{ opacity: 0, scale: 0.92, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, transition: { duration: dur.xs } }}
            transition={spring.ui}
            style={{ transformOrigin: "top right" }}
            className="menu-surface absolute top-9 right-0 z-30 w-60 rounded-2xl p-1.5 shadow-2xl"
          >
            <p className="truncate px-3 pt-1.5 pb-2 text-[11px] text-fg-subtle">
              {host} · {signedIn ? "saved to your account" : "saved in this browser"}
            </p>
            {ACTIONS.map(({ action, label, icon: Icon, tone }) => (
              <button
                key={action}
                type="button"
                role="menuitem"
                onClick={() => apply(action)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-fg/[0.06] ${tone ?? "text-fg"}`}
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {done === action ? (
                    <motion.span key="ok" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring.ui}>
                      <Check className="h-4 w-4 text-emerald-400" />
                    </motion.span>
                  ) : (
                    <motion.span key="icon" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring.ui}>
                      <Icon className="h-4 w-4" />
                    </motion.span>
                  )}
                </AnimatePresence>
                {label}
              </button>
            ))}
            {error && <p className="px-3 py-1.5 text-xs text-rose-400">{error}</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
