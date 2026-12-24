"use client";

import { AnimatePresence, motion } from "motion/react";
import { Star } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { spring } from "@/lib/motion";

/** Star toggle that saves the current search to the account, with a small particle burst. */
export function SaveSearchButton({ query, category, initialSaved }: { query: string; category: string; initialSaved: boolean }) {
  const [saved, setSaved] = useState(initialSaved);
  const [busy, setBusy] = useState(false);
  const [burst, setBurst] = useState(0);

  async function toggle() {
    if (busy) return;
    setBusy(true);
    const next = !saved;
    setSaved(next);
    if (next) setBurst((b) => b + 1);
    try {
      if (next) await api("/api/saved", { method: "POST", body: { query, category } });
      else await api(`/api/saved?query=${encodeURIComponent(query)}&category=${encodeURIComponent(category)}`, { method: "DELETE" });
    } catch {
      setSaved(!next);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={saved}
      className="relative inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-[12.5px] text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
    >
      <span className="relative grid place-items-center">
        <motion.span animate={{ scale: saved ? [1, 1.35, 1] : 1, rotate: saved ? [0, -15, 0] : 0 }} transition={{ duration: 0.45 }}>
          <Star className="h-3.5 w-3.5" fill={saved ? "var(--accent-1)" : "none"} stroke={saved ? "var(--accent-1)" : "currentColor"} />
        </motion.span>
        <AnimatePresence>
          {burst > 0 && saved && (
            <motion.span key={burst} className="pointer-events-none absolute inset-0" aria-hidden>
              {Array.from({ length: 6 }, (_, i) => {
                const angle = (i / 6) * Math.PI * 2;
                return (
                  <motion.span
                    key={i}
                    className="absolute top-1/2 left-1/2 h-1 w-1 rounded-full bg-accent-1"
                    initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                    animate={{ x: Math.cos(angle) * 14, y: Math.sin(angle) * 14, opacity: 0, scale: 0.4 }}
                    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                  />
                );
              })}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={saved ? "saved" : "save"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={spring.ui}>
          {saved ? "Saved" : "Save search"}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
