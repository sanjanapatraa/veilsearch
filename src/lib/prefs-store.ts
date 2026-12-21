import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb, schema, type Db } from "@/lib/db";
import {
  DEFAULT_PREFERENCES,
  MAX_COOKIE_RULES,
  preferencesSchema,
  type DomainRuleInput,
  type Preferences,
  type SettingsPatch,
} from "@/lib/preferences";
import { getCookiePreferences, setCookiePreferences } from "@/lib/prefs-server";
import { getSessionUser } from "@/lib/session";

/**
 * One place to read and write preferences:
 * - signed in  → Postgres (user_settings, engine_weights, domain_rules)
 * - signed out → the vs_prefs cookie
 * On a user's first visit after signing in, their cookie preferences are copied
 * into the database so nothing set before signing in is lost.
 */

export const MAX_ACCOUNT_RULES = 500;

async function context(): Promise<{ db: Db; userId: string } | null> {
  const user = await getSessionUser();
  const db = getDb();
  return user && db ? { db, userId: user.id } : null;
}

async function loadFromDb(db: Db, userId: string): Promise<Preferences | null> {
  const [settings] = await db.select().from(schema.userSettings).where(eq(schema.userSettings.userId, userId)).limit(1);
  if (!settings) return null;
  const [weights, rules] = await Promise.all([
    db.select().from(schema.engineWeights).where(eq(schema.engineWeights.userId, userId)),
    db.select().from(schema.domainRules).where(eq(schema.domainRules.userId, userId)).orderBy(schema.domainRules.createdAt),
  ]);
  const parsed = preferencesSchema.safeParse({
    safeSearch: settings.safeSearch,
    language: settings.language,
    theme: settings.theme,
    openInNewTab: settings.openInNewTab,
    aiSummaryEnabled: settings.aiSummaryEnabled,
    aiSummaryAuto: settings.aiSummaryAuto,
    historyEnabled: settings.historyEnabled,
    historyRetentionDays: settings.historyRetentionDays,
    engineWeights: Object.fromEntries(weights.map((w) => [w.engine, w.weight])),
    domainRules: rules.map((r) => ({ domain: r.domain, action: r.action })),
  });
  return parsed.success ? parsed.data : DEFAULT_PREFERENCES;
}

async function importCookieIntoDb(db: Db, userId: string): Promise<Preferences> {
  const cookie = await getCookiePreferences();
  await db
    .insert(schema.userSettings)
    .values({
      userId,
      safeSearch: cookie.safeSearch,
      language: cookie.language,
      theme: cookie.theme,
      openInNewTab: cookie.openInNewTab,
      aiSummaryEnabled: cookie.aiSummaryEnabled,
      aiSummaryAuto: cookie.aiSummaryAuto,
      historyEnabled: false, // history is always an explicit, signed-in choice
      historyRetentionDays: cookie.historyRetentionDays,
    })
    .onConflictDoNothing();
  const weights = Object.entries(cookie.engineWeights);
  if (weights.length) {
    await db
      .insert(schema.engineWeights)
      .values(weights.map(([engine, weight]) => ({ userId, engine, weight })))
      .onConflictDoNothing();
  }
  if (cookie.domainRules.length) {
    await db
      .insert(schema.domainRules)
      .values(cookie.domainRules.map((r) => ({ userId, domain: r.domain, action: r.action })))
      .onConflictDoNothing();
  }
  return (await loadFromDb(db, userId)) ?? { ...cookie, historyEnabled: false };
}

/** Preferences for the current request. */
export async function getPreferences(): Promise<Preferences> {
  const ctx = await context();
  if (!ctx) return getCookiePreferences();
  return (await loadFromDb(ctx.db, ctx.userId)) ?? importCookieIntoDb(ctx.db, ctx.userId);
}

export async function updateSettings(patch: SettingsPatch): Promise<Preferences> {
  const ctx = await context();
  if (!ctx) {
    const current = await getCookiePreferences();
    // History needs an account; ignore attempts to enable it in cookie mode.
    const next = preferencesSchema.parse({ ...current, ...patch, historyEnabled: false });
    await setCookiePreferences(next);
    return next;
  }
  await getPreferences(); // ensures the settings row exists
  await ctx.db
    .update(schema.userSettings)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(schema.userSettings.userId, ctx.userId));
  if (patch.historyEnabled === false) {
    await ctx.db.delete(schema.searchHistory).where(eq(schema.searchHistory.userId, ctx.userId));
  }
  return (await loadFromDb(ctx.db, ctx.userId)) ?? DEFAULT_PREFERENCES;
}

export class LimitError extends Error {}

/** Adds or replaces the rule for a domain. */
export async function upsertRule(rule: DomainRuleInput): Promise<Preferences> {
  const ctx = await context();
  if (!ctx) {
    const current = await getCookiePreferences();
    const others = current.domainRules.filter((r) => r.domain !== rule.domain);
    if (others.length >= MAX_COOKIE_RULES) throw new LimitError(`Without an account you can keep up to ${MAX_COOKIE_RULES} site rules. Sign in for more.`);
    const next = { ...current, domainRules: [...others, rule] };
    await setCookiePreferences(next);
    return next;
  }
  const prefs = await getPreferences();
  if (!prefs.domainRules.some((r) => r.domain === rule.domain) && prefs.domainRules.length >= MAX_ACCOUNT_RULES) {
    throw new LimitError(`You can keep up to ${MAX_ACCOUNT_RULES} site rules.`);
  }
  await ctx.db
    .insert(schema.domainRules)
    .values({ userId: ctx.userId, domain: rule.domain, action: rule.action })
    .onConflictDoUpdate({ target: [schema.domainRules.userId, schema.domainRules.domain], set: { action: rule.action } });
  return (await loadFromDb(ctx.db, ctx.userId)) ?? DEFAULT_PREFERENCES;
}

export async function deleteRule(domain: string): Promise<Preferences> {
  const ctx = await context();
  if (!ctx) {
    const current = await getCookiePreferences();
    const next = { ...current, domainRules: current.domainRules.filter((r) => r.domain !== domain) };
    await setCookiePreferences(next);
    return next;
  }
  await ctx.db.delete(schema.domainRules).where(and(eq(schema.domainRules.userId, ctx.userId), eq(schema.domainRules.domain, domain)));
  return (await loadFromDb(ctx.db, ctx.userId)) ?? DEFAULT_PREFERENCES;
}

/** Replaces all engine weights. Weight 1 is the default and isn't stored. */
export async function setEngineWeights(weights: Record<string, number>): Promise<Preferences> {
  const cleaned = Object.fromEntries(Object.entries(weights).filter(([, w]) => w !== 1));
  const ctx = await context();
  if (!ctx) {
    const current = await getCookiePreferences();
    const next = { ...current, engineWeights: cleaned };
    await setCookiePreferences(next);
    return next;
  }
  await getPreferences();
  await ctx.db.delete(schema.engineWeights).where(eq(schema.engineWeights.userId, ctx.userId));
  const rows = Object.entries(cleaned).map(([engine, weight]) => ({ userId: ctx.userId, engine, weight }));
  if (rows.length) await ctx.db.insert(schema.engineWeights).values(rows);
  return (await loadFromDb(ctx.db, ctx.userId)) ?? DEFAULT_PREFERENCES;
}
