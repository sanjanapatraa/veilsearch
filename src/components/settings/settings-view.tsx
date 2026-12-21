"use client";

import { AnimatePresence, motion } from "motion/react";
import { Ban, Check, Cpu, Globe, Pin, Plus, ShieldCheck, Trash2, TrendingDown, TrendingUp, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { Segmented } from "@/components/ui/segmented";
import { Toggle } from "@/components/ui/toggle";
import { applyTheme } from "@/components/layout/theme-toggle";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { dur, ease, fadeUp, spring, staggerContainer } from "@/lib/motion";
import type { Preferences, SettingsPatch } from "@/lib/preferences";
import type { DomainAction, DomainRule } from "@/types/search";

interface EngineInfo {
  name: string;
  categories: string[];
}

const TABS = [
  { id: "general", label: "General", icon: Globe },
  { id: "engines", label: "Engines", icon: Cpu },
  { id: "rules", label: "Site rules", icon: Ban },
  { id: "account", label: "Account & privacy", icon: UserRound },
] as const;
type TabId = (typeof TABS)[number]["id"];

const LANGUAGES: { value: string; label: string }[] = [
  { value: "auto", label: "Automatic" },
  { value: "all", label: "All languages" },
  { value: "en", label: "English" },
  { value: "en-US", label: "English (US)" },
  { value: "en-GB", label: "English (UK)" },
  { value: "hi", label: "हिन्दी (Hindi)" },
  { value: "bn", label: "বাংলা (Bengali)" },
  { value: "es", label: "Español" },
  { value: "fr", label: "Français" },
  { value: "de", label: "Deutsch" },
  { value: "pt", label: "Português" },
  { value: "it", label: "Italiano" },
  { value: "nl", label: "Nederlands" },
  { value: "ja", label: "日本語" },
  { value: "zh", label: "中文" },
  { value: "ar", label: "العربية" },
];

const ACTION_META: Record<DomainAction, { label: string; icon: typeof Ban; tone: string }> = {
  pin: { label: "Pin", icon: Pin, tone: "text-accent-2" },
  raise: { label: "Raise", icon: TrendingUp, tone: "text-emerald-400" },
  lower: { label: "Lower", icon: TrendingDown, tone: "text-amber-400" },
  block: { label: "Block", icon: Ban, tone: "text-rose-400" },
};

export interface SettingsViewProps {
  initial: Preferences;
  engines: EngineInfo[];
  signedIn: boolean;
  accountsEnabled: boolean;
  aiAvailable: boolean;
  userEmail: string | null;
}

export function SettingsView({ initial, engines, signedIn, accountsEnabled, aiAvailable, userEmail }: SettingsViewProps) {
  const [tab, setTab] = useState<TabId>("general");
  const [prefs, setPrefs] = useState(initial);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const statusTimer = useRef<number | undefined>(undefined);

  const flash = (kind: "ok" | "error", text: string) => {
    setStatus({ kind, text });
    window.clearTimeout(statusTimer.current);
    statusTimer.current = window.setTimeout(() => setStatus(null), 2200);
  };

  async function patch(p: SettingsPatch) {
    const previous = prefs;
    setPrefs({ ...prefs, ...p });
    try {
      const res = await api<{ preferences: Preferences }>("/api/settings", { method: "PUT", body: p });
      setPrefs(res.preferences);
      flash("ok", "Saved");
    } catch (err) {
      setPrefs(previous);
      flash("error", (err as Error).message);
    }
  }

  return (
    <div className="grid gap-8 md:grid-cols-[220px_minmax(0,1fr)]">
      <nav aria-label="Settings sections" className="md:sticky md:top-28 md:self-start">
        <ul className="flex gap-1 overflow-x-auto md:flex-col">
          {TABS.map((t) => (
            <li key={t.id} className="relative">
              <button
                type="button"
                onClick={() => setTab(t.id)}
                aria-current={tab === t.id ? "page" : undefined}
                className={cn(
                  "relative z-10 flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm whitespace-nowrap transition-colors",
                  tab === t.id ? "text-fg" : "text-fg-muted hover:text-fg",
                )}
              >
                <t.icon className="h-4 w-4" />
                {t.label}
              </button>
              {tab === t.id && <motion.span layoutId="settings-tab" transition={spring.ui} className="absolute inset-0 rounded-xl border border-border bg-fg/[0.05]" />}
            </li>
          ))}
        </ul>
      </nav>

      <div className="relative min-w-0">
        <AnimatePresence mode="wait" initial={false}>
          <motion.section
            key={tab}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10, transition: { duration: dur.xs } }}
            transition={{ duration: dur.md, ease: ease.out }}
            className="glass rounded-3xl p-6 sm:p-8"
          >
            {tab === "general" && <GeneralPanel prefs={prefs} patch={patch} aiAvailable={aiAvailable} />}
            {tab === "engines" && <EnginesPanel engines={engines} initial={prefs.engineWeights} onSaved={(w) => setPrefs({ ...prefs, engineWeights: w })} flash={flash} />}
            {tab === "rules" && <RulesPanel rules={prefs.domainRules} onChange={(r) => setPrefs({ ...prefs, domainRules: r })} flash={flash} signedIn={signedIn} />}
            {tab === "account" && (
              <AccountPanel prefs={prefs} patch={patch} signedIn={signedIn} accountsEnabled={accountsEnabled} userEmail={userEmail} />
            )}
          </motion.section>
        </AnimatePresence>

        <AnimatePresence>
          {status && (
            <motion.div
              role="status"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={spring.ui}
              className={cn(
                "glass fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-sm shadow-xl",
                status.kind === "error" ? "text-rose-400" : "text-fg",
              )}
            >
              <span className="inline-flex items-center gap-2">
                {status.kind === "ok" && <Check className="h-4 w-4 text-emerald-400" />}
                {status.text}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function PanelTitle({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-6">
      <h2 className="font-display text-2xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 text-sm text-fg-muted">{description}</p>
    </div>
  );
}

function GeneralPanel({ prefs, patch, aiAvailable }: { prefs: Preferences; patch: (p: SettingsPatch) => void; aiAvailable: boolean }) {
  return (
    <>
      <PanelTitle title="General" description="How results look and which content is allowed." />
      <div className="divide-y divide-border">
        <div className="flex flex-wrap items-center justify-between gap-4 py-3">
          <div>
            <p className="font-medium">Safe search</p>
            <p className="text-sm text-fg-muted">Filters explicit results.</p>
          </div>
          <Segmented
            label="Safe search"
            value={prefs.safeSearch}
            onChange={(v) => patch({ safeSearch: v })}
            options={[
              { value: "off", label: "Off" },
              { value: "moderate", label: "Moderate" },
              { value: "strict", label: "Strict" },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 py-3">
          <div>
            <p className="font-medium">Theme</p>
            <p className="text-sm text-fg-muted">Dark is the default.</p>
          </div>
          <Segmented
            label="Theme"
            value={prefs.theme}
            onChange={(v) => {
              applyTheme(v);
              patch({ theme: v });
            }}
            options={[
              { value: "dark", label: "Dark" },
              { value: "light", label: "Light" },
              { value: "system", label: "System" },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 py-3">
          <label htmlFor="language" className="block">
            <span className="block font-medium">Search language</span>
            <span className="block text-sm text-fg-muted">Preferred language for results.</span>
          </label>
          <select
            id="language"
            value={prefs.language}
            onChange={(e) => patch({ language: e.target.value })}
            className="rounded-xl border border-border bg-bg-elevated px-3 py-2 text-sm outline-none focus:border-border-strong"
          >
            {LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
        <Toggle label="Open results in a new tab" checked={prefs.openInNewTab} onChange={(v) => patch({ openInNewTab: v })} />
        <Toggle
          label="AI summaries"
          description={
            aiAvailable
              ? "Show a “Summarize” card above results. Sends only the query and result snippets to Anthropic."
              : "Not available on this instance (no AI key configured)."
          }
          checked={prefs.aiSummaryEnabled}
          disabled={!aiAvailable}
          onChange={(v) => patch({ aiSummaryEnabled: v, ...(v ? {} : { aiSummaryAuto: false }) })}
        />
        <AnimatePresence initial={false}>
          {prefs.aiSummaryEnabled && aiAvailable && (
            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: dur.sm, ease: ease.out }}>
              <Toggle
                label="Summarize automatically"
                description="Generate the summary on every search instead of on request."
                checked={prefs.aiSummaryAuto}
                onChange={(v) => patch({ aiSummaryAuto: v })}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

function EnginesPanel({
  engines,
  initial,
  onSaved,
  flash,
}: {
  engines: EngineInfo[];
  initial: Record<string, number>;
  onSaved: (w: Record<string, number>) => void;
  flash: (k: "ok" | "error", t: string) => void;
}) {
  const [weights, setWeights] = useState(initial);
  const [saving, startSaving] = useTransition();
  const dirty = useMemo(() => JSON.stringify(weights) !== JSON.stringify(initial), [weights, initial]);
  const groups = useMemo(() => {
    const order = ["general", "news", "images", "videos"];
    return order
      .map((cat) => ({ cat, list: engines.filter((e) => e.categories[0] === cat) }))
      .filter((g) => g.list.length > 0);
  }, [engines]);

  const save = () =>
    startSaving(async () => {
      try {
        const res = await api<{ weights: Record<string, number> }>("/api/engines", { method: "PUT", body: { weights } });
        onSaved(res.weights);
        setWeights(res.weights);
        flash("ok", "Engine weights saved");
      } catch (err) {
        flash("error", (err as Error).message);
      }
    });

  return (
    <>
      <PanelTitle title="Engines" description="Give engines you trust more weight. 0 turns an engine off for you; 1 is normal." />
      {engines.length === 0 ? (
        <p className="text-sm text-fg-muted">The engine list couldn&apos;t be loaded from the search backend. Try again later.</p>
      ) : (
        <div className="space-y-8">
          {groups.map((g) => (
            <div key={g.cat}>
              <h3 className="mb-3 font-mono text-xs tracking-[0.18em] text-fg-subtle uppercase">{g.cat === "general" ? "Web" : g.cat}</h3>
              <motion.ul className="space-y-1" initial="hidden" animate="show" variants={staggerContainer(0.03)}>
                {g.list.map((e) => {
                  const w = weights[e.name] ?? 1;
                  return (
                    <motion.li key={e.name} variants={fadeUp} className="flex items-center gap-4 rounded-xl px-2 py-2 hover:bg-fg/[0.03]">
                      <label htmlFor={`w-${e.name}`} className={cn("w-40 shrink-0 truncate text-sm capitalize", w === 0 && "text-fg-subtle line-through")}>
                        {e.name}
                      </label>
                      <input
                        id={`w-${e.name}`}
                        type="range"
                        min={0}
                        max={3}
                        step={0.25}
                        value={w}
                        onChange={(ev) => setWeights({ ...weights, [e.name]: Number(ev.target.value) })}
                        className="h-1.5 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-fg/10 accent-[var(--accent-1)]"
                        aria-valuetext={w === 0 ? "off" : `${w} times`}
                      />
                      <span className="w-12 text-right font-mono text-xs text-fg-muted tabular-nums">{w === 0 ? "off" : `${w.toFixed(2)}×`}</span>
                    </motion.li>
                  );
                })}
              </motion.ul>
            </div>
          ))}
          <div className="flex items-center justify-end gap-3 border-t border-border pt-5">
            <button
              type="button"
              onClick={() => setWeights({})}
              className="rounded-full px-4 py-2 text-sm text-fg-muted transition-colors hover:text-fg"
            >
              Reset all
            </button>
            <button
              type="button"
              onClick={save}
              disabled={!dirty || saving}
              className="shine rounded-full px-5 py-2 text-sm font-medium text-white transition-opacity disabled:opacity-40"
              style={{ backgroundImage: "linear-gradient(135deg, var(--accent-1), var(--accent-2))" }}
            >
              {saving ? "Saving…" : "Save weights"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function RulesPanel({
  rules,
  onChange,
  flash,
  signedIn,
}: {
  rules: DomainRule[];
  onChange: (r: DomainRule[]) => void;
  flash: (k: "ok" | "error", t: string) => void;
  signedIn: boolean;
}) {
  const router = useRouter();
  const [domain, setDomain] = useState("");
  const [action, setAction] = useState<DomainAction>("block");
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!domain.trim()) return;
    setBusy(true);
    try {
      const res = await api<{ rules: DomainRule[] }>("/api/rules", { method: "POST", body: { domain, action } });
      onChange(res.rules);
      setDomain("");
      flash("ok", "Rule saved");
      router.refresh();
    } catch (err) {
      flash("error", (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(d: string) {
    const previous = rules;
    onChange(rules.filter((r) => r.domain !== d));
    try {
      const res = await api<{ rules: DomainRule[] }>(`/api/rules?domain=${encodeURIComponent(d)}`, { method: "DELETE" });
      onChange(res.rules);
    } catch (err) {
      onChange(previous);
      flash("error", (err as Error).message);
    }
  }

  async function change(d: string, a: DomainAction) {
    try {
      const res = await api<{ rules: DomainRule[] }>("/api/rules", { method: "POST", body: { domain: d, action: a } });
      onChange(res.rules);
    } catch (err) {
      flash("error", (err as Error).message);
    }
  }

  return (
    <>
      <PanelTitle
        title="Site rules"
        description={`Block, lower, raise or pin sites in your results. Subdomains are included. ${signedIn ? "Synced to your account." : "Stored in this browser."}`}
      />
      <form onSubmit={add} className="flex flex-wrap gap-2">
        <input
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          placeholder="example.com"
          aria-label="Domain"
          maxLength={300}
          className="min-w-0 flex-1 rounded-xl border border-border bg-bg-elevated px-4 py-2.5 text-sm outline-none focus:border-border-strong"
        />
        <select
          value={action}
          onChange={(e) => setAction(e.target.value as DomainAction)}
          aria-label="Action"
          className="rounded-xl border border-border bg-bg-elevated px-3 py-2.5 text-sm outline-none focus:border-border-strong"
        >
          {(Object.keys(ACTION_META) as DomainAction[]).map((a) => (
            <option key={a} value={a}>
              {ACTION_META[a].label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={busy || !domain.trim()}
          className="shine inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-medium text-white disabled:opacity-40"
          style={{ backgroundImage: "linear-gradient(135deg, var(--accent-1), var(--accent-2))" }}
        >
          <Plus className="h-4 w-4" /> Add
        </button>
      </form>

      <ul className="mt-6 space-y-1.5">
        <AnimatePresence initial={false}>
          {rules.length === 0 && (
            <motion.li key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="py-6 text-center text-sm text-fg-muted">
              No rules yet. Use the ••• menu on any result, or add a site above.
            </motion.li>
          )}
          {rules.map((r) => {
            const meta = ACTION_META[r.action];
            return (
              <motion.li
                key={r.domain}
                layout
                initial={{ opacity: 0, y: -8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 24, transition: { duration: dur.sm } }}
                transition={spring.layout}
                className="flex items-center gap-3 rounded-2xl border border-border bg-bg-elevated/60 px-4 py-2.5"
              >
                <meta.icon className={cn("h-4 w-4 shrink-0", meta.tone)} />
                <span className="min-w-0 flex-1 truncate font-mono text-sm">{r.domain}</span>
                <select
                  value={r.action}
                  onChange={(e) => change(r.domain, e.target.value as DomainAction)}
                  aria-label={`Action for ${r.domain}`}
                  className="rounded-lg border border-border bg-transparent px-2 py-1 text-xs outline-none"
                >
                  {(Object.keys(ACTION_META) as DomainAction[]).map((a) => (
                    <option key={a} value={a}>
                      {ACTION_META[a].label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => remove(r.domain)}
                  aria-label={`Remove rule for ${r.domain}`}
                  className="grid h-8 w-8 place-items-center rounded-full text-fg-subtle transition-colors hover:bg-rose-500/10 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </>
  );
}

function AccountPanel({
  prefs,
  patch,
  signedIn,
  accountsEnabled,
  userEmail,
}: {
  prefs: Preferences;
  patch: (p: SettingsPatch) => void;
  signedIn: boolean;
  accountsEnabled: boolean;
  userEmail: string | null;
}) {
  if (!signedIn) {
    return (
      <>
        <PanelTitle title="Account & privacy" description="Accounts are optional." />
        <div className="rounded-2xl border border-border p-5">
          <p className="flex items-center gap-2 font-medium">
            <ShieldCheck className="h-4 w-4 text-emerald-400" /> You&apos;re searching without an account
          </p>
          <p className="mt-1.5 text-sm text-fg-muted">
            Your settings live in a cookie in this browser. {accountsEnabled ? "Sign in to sync them across devices and to save searches or keep an optional history." : "Accounts aren't enabled on this instance."}
          </p>
          {accountsEnabled && (
            <Link
              href="/signin?callbackUrl=/settings"
              className="shine mt-4 inline-flex rounded-full px-5 py-2 text-sm font-medium text-white"
              style={{ backgroundImage: "linear-gradient(135deg, var(--accent-1), var(--accent-2))" }}
            >
              Sign in
            </Link>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      <PanelTitle title="Account & privacy" description={userEmail ? `Signed in as ${userEmail}.` : "Signed in."} />
      <div className="divide-y divide-border">
        <Toggle
          label="Search history"
          description="Off by default. When on, your searches are kept so you can find them again. Turning it off deletes all saved history."
          checked={prefs.historyEnabled}
          onChange={(v) => patch({ historyEnabled: v })}
        />
        <AnimatePresence initial={false}>
          {prefs.historyEnabled && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: dur.sm, ease: ease.out }}
              className="flex flex-wrap items-center justify-between gap-4 py-3"
            >
              <label htmlFor="retention">
                <span className="block font-medium">Delete history after</span>
                <span className="block text-sm text-fg-muted">Older entries are removed automatically every day.</span>
              </label>
              <select
                id="retention"
                value={prefs.historyRetentionDays}
                onChange={(e) => patch({ historyRetentionDays: Number(e.target.value) })}
                className="rounded-xl border border-border bg-bg-elevated px-3 py-2 text-sm outline-none focus:border-border-strong"
              >
                {[1, 7, 14, 30, 60, 90].map((d) => (
                  <option key={d} value={d}>
                    {d === 1 ? "1 day" : `${d} days`}
                  </option>
                ))}
              </select>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="flex flex-wrap gap-2 pt-5">
          <Link href="/history" className="rounded-full border border-border px-4 py-2 text-sm text-fg-muted transition-colors hover:border-border-strong hover:text-fg">
            View history
          </Link>
          <Link href="/saved" className="rounded-full border border-border px-4 py-2 text-sm text-fg-muted transition-colors hover:border-border-strong hover:text-fg">
            Saved searches
          </Link>
        </div>
      </div>
    </>
  );
}
