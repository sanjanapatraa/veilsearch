"use client";

import { AnimatePresence, motion } from "motion/react";
import { Clock, Search, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { dur, spring } from "@/lib/motion";

export interface Entry {
  id: string;
  query: string;
  category: string;
  label?: string | null;
  at: string;
}

function href(e: Entry) {
  const p = new URLSearchParams({ q: e.query });
  if (e.category !== "general") p.set("category", e.category);
  return `/search?${p.toString()}`;
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en", { weekday: "long", month: "short", day: "numeric" });
}

/** Animated list for saved searches or history; entries slide out when removed. */
export function EntryList({ kind, initial }: { kind: "saved" | "history"; initial: Entry[] }) {
  const [entries, setEntries] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const endpoint = kind === "saved" ? "/api/saved" : "/api/history";

  async function remove(id: string) {
    const before = entries;
    setEntries(entries.filter((e) => e.id !== id));
    try {
      await api(`${endpoint}?id=${id}`, { method: "DELETE" });
    } catch (err) {
      setEntries(before);
      setError((err as Error).message);
    }
  }

  async function clearAll() {
    if (!window.confirm("Delete your entire search history? This can't be undone.")) return;
    const before = entries;
    setEntries([]);
    try {
      await api(endpoint, { method: "DELETE" });
    } catch (err) {
      setEntries(before);
      setError((err as Error).message);
    }
  }

  const groups: { label: string; items: Entry[] }[] = [];
  for (const e of entries) {
    const label = kind === "history" ? dayLabel(e.at) : "";
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(e);
    else groups.push({ label, items: [e] });
  }

  const Icon = kind === "saved" ? Star : Clock;

  return (
    <div>
      {kind === "history" && entries.length > 0 && (
        <div className="mb-4 flex justify-end">
          <button type="button" onClick={clearAll} className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm text-rose-400 transition-colors hover:bg-rose-500/10">
            <Trash2 className="h-4 w-4" /> Clear all history
          </button>
        </div>
      )}
      {error && <p className="mb-3 text-sm text-rose-400">{error}</p>}
      <AnimatePresence initial={false}>
        {entries.length === 0 && (
          <motion.p key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass rounded-3xl py-14 text-center text-fg-muted">
            {kind === "saved" ? "No saved searches yet. Use “Save search” on any results page." : "Nothing here. History is empty."}
          </motion.p>
        )}
      </AnimatePresence>
      <div className="space-y-8">
        {groups.map((g) => (
          <section key={g.label || "all"}>
            {g.label && <h2 className="mb-2 font-mono text-xs tracking-[0.16em] text-fg-subtle uppercase">{g.label}</h2>}
            <ul className="space-y-1.5">
              <AnimatePresence initial={false}>
                {g.items.map((e, i) => (
                  <motion.li
                    key={e.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 12) * 0.03, duration: dur.md } }}
                    exit={{ opacity: 0, x: 40, transition: { duration: dur.sm } }}
                    transition={spring.layout}
                    className="group flex items-center gap-3 rounded-2xl border border-transparent px-4 py-3 transition-colors hover:border-border hover:bg-card"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-fg-subtle" />
                    <Link href={href(e)} className="min-w-0 flex-1">
                      <span className="block truncate text-fg">{e.label || e.query}</span>
                      <span className="block truncate text-xs text-fg-subtle">
                        {e.label ? `${e.query} · ` : ""}
                        {e.category !== "general" ? `${e.category} · ` : ""}
                        {new Date(e.at).toLocaleString("en", { hour: "numeric", minute: "2-digit", ...(kind === "saved" ? { month: "short", day: "numeric" } : {}) })}
                      </span>
                    </Link>
                    <Link href={href(e)} aria-label={`Search again: ${e.query}`} className="grid h-8 w-8 place-items-center rounded-full text-fg-subtle opacity-0 transition-all group-hover:opacity-100 hover:bg-fg/[0.06] hover:text-fg focus:opacity-100">
                      <Search className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => remove(e.id)}
                      aria-label={`Remove ${e.query}`}
                      className="grid h-8 w-8 place-items-center rounded-full text-fg-subtle opacity-0 transition-all group-hover:opacity-100 hover:bg-rose-500/10 hover:text-rose-400 focus:opacity-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
