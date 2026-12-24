import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/lib/env";
import * as schema from "./schema";

/**
 * Postgres via node-postgres. Works with Neon (use the pooled connection string),
 * Supabase, RDS or a self-hosted Postgres. Created lazily so builds need no database.
 */

export type Db = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as { __vsDb?: Db | null };

export function getDb(): Db | null {
  if (globalForDb.__vsDb !== undefined) return globalForDb.__vsDb;
  const url = env().DATABASE_URL;
  if (!url) {
    globalForDb.__vsDb = null;
    return null;
  }
  const local = /@(localhost|127\.0\.0\.1|postgres)(:|\/)/.test(url);
  const pool = new Pool({
    connectionString: url,
    // Serverless-friendly: few connections per instance, short idle time.
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
    ssl: local || /sslmode=disable/.test(url) ? undefined : { rejectUnauthorized: true },
  });
  globalForDb.__vsDb = drizzle(pool, { schema });
  return globalForDb.__vsDb;
}

export function requireDb(): Db {
  const d = getDb();
  if (!d) throw new Error("DATABASE_URL is not configured");
  return d;
}

export { schema };
