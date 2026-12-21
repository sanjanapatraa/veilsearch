import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/lib/db";
import { querySchema } from "@/lib/validation";
import { CATEGORIES } from "@/types/search";

export const MAX_SAVED = 200;

export const savedInputSchema = z
  .object({
    query: querySchema,
    category: z.enum(CATEGORIES).default("general"),
    label: z.string().trim().max(100).optional(),
  })
  .strict();

export type SavedInput = z.infer<typeof savedInputSchema>;

export async function listSaved(userId: string) {
  const db = getDb();
  if (!db) return [];
  return db
    .select({ id: schema.savedSearches.id, query: schema.savedSearches.query, category: schema.savedSearches.category, label: schema.savedSearches.label, createdAt: schema.savedSearches.createdAt })
    .from(schema.savedSearches)
    .where(eq(schema.savedSearches.userId, userId))
    .orderBy(desc(schema.savedSearches.createdAt))
    .limit(MAX_SAVED);
}

export async function isSaved(userId: string, query: string, category: string): Promise<boolean> {
  const db = getDb();
  if (!db) return false;
  const rows = await db
    .select({ id: schema.savedSearches.id })
    .from(schema.savedSearches)
    .where(and(eq(schema.savedSearches.userId, userId), eq(schema.savedSearches.query, query), eq(schema.savedSearches.category, category)))
    .limit(1);
  return rows.length > 0;
}

export class SavedLimitError extends Error {}

export async function addSaved(userId: string, input: SavedInput) {
  const db = getDb();
  if (!db) throw new Error("Database not configured");
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(schema.savedSearches).where(eq(schema.savedSearches.userId, userId));
  if (count >= MAX_SAVED) throw new SavedLimitError(`You can keep up to ${MAX_SAVED} saved searches.`);
  await db
    .insert(schema.savedSearches)
    .values({ userId, query: input.query, category: input.category, label: input.label || null })
    .onConflictDoUpdate({
      target: [schema.savedSearches.userId, schema.savedSearches.query, schema.savedSearches.category],
      set: { label: input.label || null },
    });
}

export async function removeSaved(userId: string, id: string) {
  const db = getDb();
  if (!db) return;
  await db.delete(schema.savedSearches).where(and(eq(schema.savedSearches.userId, userId), eq(schema.savedSearches.id, id)));
}

export async function removeSavedByQuery(userId: string, query: string, category: string) {
  const db = getDb();
  if (!db) return;
  await db
    .delete(schema.savedSearches)
    .where(and(eq(schema.savedSearches.userId, userId), eq(schema.savedSearches.query, query), eq(schema.savedSearches.category, category)));
}
