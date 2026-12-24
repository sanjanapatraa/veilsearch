"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, CornerDownLeft, Loader2, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, useTransition, ViewTransition } from "react";
import { cn } from "@/lib/cn";
import { dur, ease, spring } from "@/lib/motion";
import type { Category } from "@/types/search";

const EXAMPLES = [
  "how does end-to-end encryption work",
  "best open-source password manager",
  "rust vs go for web servers",
  "!!w history of the internet",
  "self-host a search engine",
  "quantum computing explained simply",
];

interface SearchBoxProps {
  initialQuery?: string;
  category?: Category;
  size?: "hero" | "compact";
  autoFocus?: boolean;
}

/**
 * Search input with live suggestions, keyboard navigation, an animated placeholder,
 * a focus glow and a pending indicator. Works without JavaScript (plain GET form).
 * Morphs between the home hero and the results header via a shared view transition.
 * Give it a `key` that changes with the query so it resets when results change.
 */
export function SearchBox({ initialQuery = "", category = "general", size = "compact", autoFocus = false }: SearchBoxProps) {
  const router = useRouter();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(initialQuery);
  const [focused, setFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const [exampleIndex, setExampleIndex] = useState(0);
  const [pending, startTransition] = useTransition();
  const hero = size === "hero";

  // "/" focuses the search box from anywhere (unless typing in another field).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      e.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Cycling placeholder on the hero (paused while focused or typing).
  useEffect(() => {
    if (!hero || focused || query) return;
    const id = window.setInterval(() => setExampleIndex((i) => (i + 1) % EXAMPLES.length), 3200);
    return () => window.clearInterval(id);
  }, [hero, focused, query]);

  // Debounced suggestions with cancellation.
  const trimmed = query.trim();
  const wantsSuggestions = focused && trimmed.length >= 2 && trimmed !== initialQuery.trim();

  useEffect(() => {
    if (!wantsSuggestions) return;
    const q = trimmed;
    const controller = new AbortController();
    const id = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/suggest?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        if (!res.ok) return;
        const data = (await res.json()) as { suggestions?: unknown };
        const list = Array.isArray(data.suggestions) ? data.suggestions.filter((s): s is string => typeof s === "string") : [];
        setSuggestions(list.filter((s) => s.toLowerCase() !== q.toLowerCase()).slice(0, 7));
        setActive(-1);
        setOpen(true);
      } catch {
        // aborted or offline: keep previous suggestions
      }
    }, 140);
    return () => {
      controller.abort();
      window.clearTimeout(id);
    };
  }, [trimmed, wantsSuggestions]);

  const submit = useCallback(
    (value: string) => {
      const q = value.trim();
      if (!q) {
        inputRef.current?.focus();
        return;
      }
      setOpen(false);
      setSuggestions([]);
      inputRef.current?.blur();
      const params = new URLSearchParams({ q });
      if (category !== "general") params.set("category", category);
      startTransition(() => router.push(`/search?${params.toString()}`));
    },
    [category, router],
  );

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const showing = open && wantsSuggestions && suggestions.length > 0;
    if (e.key === "ArrowDown" && showing) {
      e.preventDefault();
      setActive((i) => (i + 1) % suggestions.length);
    } else if (e.key === "ArrowUp" && showing) {
      e.preventDefault();
      setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === "Tab" && showing && active >= 0) {
      e.preventDefault();
      setQuery(suggestions[active]);
    } else if (e.key === "Escape") {
      if (showing) setOpen(false);
      else inputRef.current?.blur();
    } else if (e.key === "Enter") {
      e.preventDefault();
      submit(showing && active >= 0 ? suggestions[active] : query);
    }
  };

  const showList = open && wantsSuggestions && suggestions.length > 0;

  return (
    <ViewTransition name="vs-searchbox" share="morph" default="none">
      <form
        role="search"
        action="/search"
        method="get"
        onSubmit={(e) => {
          e.preventDefault();
          submit(query);
        }}
        className={cn("relative w-full", hero ? "max-w-2xl" : "max-w-xl")}
      >
        {category !== "general" && <input type="hidden" name="category" value={category} />}

        {/* Gradient focus glow: opacity-only animation on a static gradient layer. */}
        <motion.div
          aria-hidden
          className="pointer-events-none absolute -inset-px rounded-[inherit]"
          style={{
            borderRadius: hero ? 22 : 16,
            background: "linear-gradient(120deg, var(--accent-1), var(--accent-2), var(--accent-3), var(--accent-1))",
            backgroundSize: "200% 100%",
          }}
          initial={false}
          animate={{ opacity: focused || pending ? 1 : 0 }}
          transition={{ duration: dur.sm, ease: ease.out }}
        >
          <div className={cn("animate-gradient-pan h-full w-full", pending ? "opacity-100" : "opacity-0")} />
        </motion.div>
        {hero && (
          <motion.div
            aria-hidden
            className="pointer-events-none absolute -inset-6 -z-10 rounded-[40px]"
            style={{ background: "radial-gradient(closest-side, color-mix(in oklab, var(--accent-1) 28%, transparent), transparent)" }}
            initial={false}
            animate={{ opacity: focused ? 1 : 0.35, scale: focused ? 1.02 : 0.98 }}
            transition={{ duration: dur.md, ease: ease.out }}
          />
        )}

        <div
          className={cn(
            "relative flex items-center gap-3 bg-bg-elevated/90 shadow-[0_8px_40px_-12px_rgb(0_0_0/0.35)] backdrop-blur-xl",
            "border border-border transition-colors",
            focused ? "border-transparent" : "hover:border-border-strong",
            hero ? "h-16 rounded-[22px] pr-2 pl-5" : "h-12 rounded-2xl pr-1.5 pl-4",
          )}
        >
          <span className="relative grid h-5 w-5 shrink-0 place-items-center text-fg-subtle">
            <AnimatePresence mode="popLayout" initial={false}>
              {pending ? (
                <motion.span key="spin" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }}>
                  <Loader2 className="h-5 w-5 animate-spin text-accent-1" />
                </motion.span>
              ) : (
                <motion.span key="icon" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }}>
                  <Search className="h-5 w-5" />
                </motion.span>
              )}
            </AnimatePresence>
          </span>

          <div className="relative min-w-0 flex-1">
            <input
              ref={inputRef}
              name="q"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                // Typing implies focus: an autofocused input can be focused before hydration,
                // in which case React never sees the focus event.
                setFocused(true);
                setOpen(true);
              }}
              onFocus={() => setFocused(true)}
              onBlur={() => window.setTimeout(() => setFocused(false), 120)}
              onKeyDown={onKeyDown}
              autoFocus={autoFocus}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="search"
              maxLength={500}
              role="combobox"
              aria-label="Search the web privately"
              aria-expanded={showList}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
              className={cn(
                "w-full bg-transparent text-fg outline-none placeholder:text-transparent",
                hero ? "text-lg" : "text-[15px]",
              )}
              placeholder="Search privately"
            />
            {/* Animated placeholder (decorative; the input has an aria-label). */}
            {!query && (
              <div aria-hidden className={cn("pointer-events-none absolute inset-0 flex items-center overflow-hidden text-fg-subtle", hero ? "text-lg" : "text-[15px]")}>
                {hero && !focused ? (
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={exampleIndex}
                      initial={{ y: "70%", opacity: 0 }}
                      animate={{ y: "0%", opacity: 1 }}
                      exit={{ y: "-70%", opacity: 0 }}
                      transition={{ duration: dur.md, ease: ease.out }}
                      className="truncate"
                    >
                      {EXAMPLES[exampleIndex]}
                    </motion.span>
                  </AnimatePresence>
                ) : (
                  <span className="truncate">Search privately…</span>
                )}
              </div>
            )}
          </div>

          <AnimatePresence initial={false}>
            {query && (
              <motion.button
                type="button"
                key="clear"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={spring.ui}
                onClick={() => {
                  setQuery("");
                  setSuggestions([]);
                  inputRef.current?.focus();
                }}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-fg-subtle transition-colors hover:bg-fg/5 hover:text-fg"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </motion.button>
            )}
          </AnimatePresence>

          {hero ? (
            <motion.button
              type="submit"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              transition={spring.ui}
              className="shine grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-white shadow-[0_6px_24px_-6px_var(--accent-1)]"
              style={{ backgroundImage: "linear-gradient(135deg, var(--accent-1), var(--accent-2))" }}
              aria-label="Search"
            >
              <ArrowRight className="h-5 w-5" />
            </motion.button>
          ) : (
            <kbd className="mr-2 hidden h-6 shrink-0 items-center rounded-md border border-border px-1.5 font-mono text-[11px] text-fg-subtle sm:inline-flex">/</kbd>
          )}
        </div>

        {/* Suggestions dropdown */}
        <AnimatePresence>
          {showList && (
            <motion.ul
              id={listId}
              role="listbox"
              aria-label="Suggestions"
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: dur.xs } }}
              transition={spring.ui}
              style={{ transformOrigin: "top center" }}
              className="menu-surface absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl p-1.5 shadow-2xl"
              data-lenis-prevent
            >
              {suggestions.map((s, i) => (
                <motion.li
                  key={s}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.025, duration: dur.sm, ease: ease.out }}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => submit(s)}
                  onPointerEnter={() => setActive(i)}
                  className="relative flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] text-fg"
                >
                  {i === active && (
                    <motion.span layoutId={`${listId}-hl`} transition={spring.ui} className="absolute inset-0 -z-10 rounded-xl bg-fg/[0.06]" />
                  )}
                  <Search className="h-4 w-4 shrink-0 text-fg-subtle" />
                  <span className="min-w-0 flex-1 truncate">{s}</span>
                  {i === active && <CornerDownLeft className="h-3.5 w-3.5 text-fg-subtle" />}
                </motion.li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
      </form>
    </ViewTransition>
  );
}
