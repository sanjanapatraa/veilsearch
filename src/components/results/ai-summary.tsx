"use client";

import { AnimatePresence, motion } from "motion/react";
import { RotateCw, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Magnetic } from "@/components/fx/magnetic";
import { dur, ease, spring } from "@/lib/motion";
import type { SearchResult } from "@/types/search";

type State = "idle" | "loading" | "streaming" | "done" | "error";

/** Splits "text [1] more [2,3]" into text and citation parts. */
function renderWithCitations(text: string, results: SearchResult[]) {
  const parts = text.split(/(\[\d+(?:\s*,\s*\d+)*\])/g);
  return parts.map((part, i) => {
    const m = part.match(/^\[(\d+(?:\s*,\s*\d+)*)\]$/);
    if (!m) return <span key={i}>{part}</span>;
    return (
      <span key={i} className="whitespace-nowrap">
        {m[1].split(/\s*,\s*/).map((n) => {
          const r = results[Number(n) - 1];
          return r ? (
            <a
              key={n}
              href={r.url}
              rel="noreferrer"
              title={r.title}
              className="mx-0.5 inline-grid h-[18px] min-w-[18px] -translate-y-0.5 place-items-center rounded-md bg-accent-1/15 px-1 align-middle font-mono text-[10.5px] font-medium text-accent-1 transition-colors hover:bg-accent-1/30"
            >
              {n}
            </a>
          ) : null;
        })}
      </span>
    );
  });
}

/**
 * Opt-in AI summary of the top results, streamed. Only the query and public result
 * titles/snippets/URLs are sent; nothing is stored.
 */
export function AiSummary({ query, results, auto }: { query: string; results: SearchResult[]; auto: boolean }) {
  const [state, setState] = useState<State>("idle");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [dismissed, setDismissed] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const run = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setState("loading");
    setText("");
    setError("");
    try {
      const res = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          query,
          results: results.map((r) => ({ title: r.title, url: r.url, snippet: r.snippet })),
        }),
      });
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        throw new Error(body?.error?.message ?? "The summary could not be generated.");
      }
      setState("streaming");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        setText((t) => t + decoder.decode(value, { stream: true }));
      }
      setState("done");
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setError((err as Error).message);
      setState("error");
    }
  }, [query, results]);

  useEffect(() => {
    // Deferred so the request starts after paint (keeps the results reveal smooth).
    const id = auto ? window.setTimeout(() => void run(), 0) : undefined;
    return () => {
      window.clearTimeout(id);
      controllerRef.current?.abort();
    };
  }, [auto, run]);

  if (dismissed) return null;

  return (
    <motion.section
      layout
      transition={spring.layout}
      aria-live="polite"
      aria-label="AI summary"
      className="relative mb-6 overflow-hidden rounded-3xl border border-border"
      style={{ background: "linear-gradient(135deg, color-mix(in oklab, var(--accent-1) 9%, var(--bg-elevated)), color-mix(in oklab, var(--accent-2) 6%, var(--bg-elevated)))" }}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {state === "idle" ? (
          <motion.div
            key="cta"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: dur.xs } }}
            className="flex flex-wrap items-center gap-4 p-4 sm:p-5"
          >
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-accent-1/15 text-accent-1">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-medium">Summarize these results</p>
              <p className="text-[13px] text-fg-muted">An AI overview with sources. Sends only the query and result snippets.</p>
            </div>
            <Magnetic>
              <button
                type="button"
                onClick={run}
                className="shine rounded-full px-5 py-2.5 text-sm font-medium text-white shadow-[0_6px_24px_-8px_var(--accent-1)]"
                style={{ backgroundImage: "linear-gradient(135deg, var(--accent-1), var(--accent-2))" }}
              >
                Summarize
              </button>
            </Magnetic>
          </motion.div>
        ) : (
          <motion.div key="body" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: dur.md, ease: ease.out }} className="p-5 sm:p-6">
            <div className="mb-3 flex items-center gap-2 text-[13px] font-medium text-fg-muted">
              <Sparkles className="h-4 w-4 text-accent-1" />
              AI summary
              <span className="ml-auto flex items-center gap-1">
                {(state === "done" || state === "error") && (
                  <button type="button" onClick={run} aria-label="Regenerate summary" className="grid h-7 w-7 place-items-center rounded-full hover:bg-fg/[0.06]">
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    controllerRef.current?.abort();
                    setDismissed(true);
                  }}
                  aria-label="Close summary"
                  className="grid h-7 w-7 place-items-center rounded-full hover:bg-fg/[0.06]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            </div>

            {state === "loading" && (
              <div className="space-y-2.5" aria-label="Generating summary">
                {[92, 100, 76].map((w, i) => (
                  <div key={i} className="relative h-3.5 overflow-hidden rounded bg-fg/[0.06]" style={{ width: `${w}%` }}>
                    <div className="animate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-accent-1/25 to-transparent" />
                  </div>
                ))}
              </div>
            )}

            {(state === "streaming" || state === "done") && (
              <p className="text-[15px] leading-relaxed whitespace-pre-line text-fg">
                {renderWithCitations(text, results)}
                {state === "streaming" && <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-pulse bg-accent-1" />}
              </p>
            )}

            {state === "error" && <p className="text-sm text-rose-400">{error}</p>}

            {state === "done" && <p className="mt-3 text-[11px] text-fg-subtle">AI can make mistakes. Check the cited sources.</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
