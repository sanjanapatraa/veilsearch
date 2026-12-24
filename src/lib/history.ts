import "server-only";
import { and, desc, eq, lt, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import type { Category } from "@/types/search";
import type { Preferences } from "@/lib/preferences";

/** Records a search for a signed-in user who turned history on. Never throws (history is best-effort). */
export async function recordHistory(query: string, category: Category, prefs: Preferences): Promise<void> {
  if (!prefs.historyEnabled) return;
  try {
    const [user, db] = [await getSessionUser(), getDb()];
    if (!user || !db) return;
    await db.insert(schema.searchHistory).values({ userId: user.id, query, category });
  } catch {
    // ignore: a history write must never break search
  }
}

export async function listHistory(userId: string, limit = 200) {
  const db = getDb();
  if (!db) return [];
  return db
    .select({ id: schema.searchHistory.id, query: schema.searchHistory.query, category: schema.searchHistory.category, searchedAt: schema.searchHistory.searchedAt })
    .from(schema.searchHistory)
    .where(eq(schema.searchHistory.userId, userId))
    .orderBy(desc(schema.searchHistory.searchedAt))
    .limit(limit);
}

export async function deleteHistoryEntry(userId: string, id: string) {
  const db = getDb();
  if (!db) return;
  await db.delete(schema.searchHistory).where(and(eq(schema.searchHistory.userId, userId), eq(schema.searchHistory.id, id)));
}

export async function clearHistory(userId: string) {
  const db = getDb();
  if (!db) return;
  await db.delete(schema.searchHistory).where(eq(schema.searchHistory.userId, userId));
}

/** Deletes entries older than each user's retention period. Returns rows removed. */
export async function purgeExpiredHistory(): Promise<number> {
  const db = getDb();
  if (!db) return 0;
  const result = await db.execute(sql`
    DELETE FROM ${schema.searchHistory} h
    USING ${schema.userSettings} s
    WHERE h.user_id = s.user_id
      AND h.searched_at < now() - make_interval(days => s.history_retention_days)
  `);
  // Users without a settings row (shouldn't exist) fall back to 30 days.
  const orphan = await db
    .delete(schema.searchHistory)
    .where(
      and(
        lt(schema.searchHistory.searchedAt, sql`now() - interval '30 days'`),
        sql`NOT EXISTS (SELECT 1 FROM ${schema.userSettings} s WHERE s.user_id = ${schema.searchHistory.userId})`,
      ),
    );
  return (result.rowCount ?? 0) + (orphan.rowCount ?? 0);
}
