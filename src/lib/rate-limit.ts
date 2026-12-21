import "server-only";
import { createHmac } from "node:crypto";
import { io } from "next/cache";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { env } from "@/lib/env";

/**
 * Per-client rate limits.
 *
 * Clients are identified by HMAC-SHA256(ip, salt + today's date): the raw IP is never
 * stored, and the identifier changes every day so it can't be used to track anyone.
 * Uses Upstash Redis when configured (shared across serverless instances), otherwise
 * an in-memory fixed window (fine for local development and single-instance hosting).
 */

export type Bucket = "search" | "suggest" | "summarize" | "write";

const LIMITS: Record<Bucket, { tokens: number; windowSec: number }> = {
  search: { tokens: 60, windowSec: 60 },
  suggest: { tokens: 180, windowSec: 60 },
  summarize: { tokens: 20, windowSec: 3600 },
  write: { tokens: 60, windowSec: 60 },
};

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  /** Seconds until the window resets. */
  retryAfter: number;
}

let upstash: Partial<Record<Bucket, Ratelimit>> | null | undefined;

function getUpstash(bucket: Bucket): Ratelimit | null {
  if (upstash === undefined) {
    const { UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN } = env();
    upstash = UPSTASH_REDIS_REST_URL && UPSTASH_REDIS_REST_TOKEN ? {} : null;
  }
  if (upstash === null) return null;
  if (!upstash[bucket]) {
    const { UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN } = env();
    const { tokens, windowSec } = LIMITS[bucket];
    upstash[bucket] = new Ratelimit({
      redis: new Redis({ url: UPSTASH_REDIS_REST_URL!, token: UPSTASH_REDIS_REST_TOKEN! }),
      limiter: Ratelimit.slidingWindow(tokens, `${windowSec} s`),
      prefix: `vs:rl:${bucket}`,
      analytics: false,
    });
  }
  return upstash[bucket]!;
}

const memory = new Map<string, { count: number; resetAt: number }>();

function memoryLimit(bucket: Bucket, id: string): RateLimitResult {
  const { tokens, windowSec } = LIMITS[bucket];
  const now = Date.now();
  const key = `${bucket}:${id}`;
  let entry = memory.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + windowSec * 1000 };
    memory.set(key, entry);
  }
  entry.count++;
  if (memory.size > 10_000) {
    for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k);
  }
  return {
    ok: entry.count <= tokens,
    remaining: Math.max(0, tokens - entry.count),
    retryAfter: Math.ceil((entry.resetAt - now) / 1000),
  };
}

/** First address in X-Forwarded-For (set by Vercel / the proxy), else X-Real-IP. */
export function clientIp(headers: Headers): string {
  const xff = headers.get("x-forwarded-for");
  const first = xff?.split(",")[0]?.trim();
  return first || headers.get("x-real-ip")?.trim() || "unknown";
}

export function clientId(headers: Headers): string {
  const salt = env().RATE_LIMIT_SALT ?? "veilsearch-dev-salt";
  const day = new Date().toISOString().slice(0, 10);
  return createHmac("sha256", `${salt}:${day}`).update(clientIp(headers)).digest("base64url").slice(0, 32);
}

export async function rateLimit(bucket: Bucket, headers: Headers): Promise<RateLimitResult> {
  // Time-dependent work: tell Next.js this runs per request, never in a prerender.
  await io();
  const id = clientId(headers);
  const limiter = getUpstash(bucket);
  if (!limiter) return memoryLimit(bucket, id);
  try {
    const r = await limiter.limit(id);
    return { ok: r.success, remaining: r.remaining, retryAfter: Math.max(1, Math.ceil((r.reset - Date.now()) / 1000)) };
  } catch {
    // Redis outage: degrade to the in-memory limiter rather than failing open or closed globally.
    return memoryLimit(bucket, id);
  }
}

export function rateLimitHeaders(r: RateLimitResult): Record<string, string> {
  return { "X-RateLimit-Remaining": String(r.remaining), ...(r.ok ? {} : { "Retry-After": String(r.retryAfter) }) };
}
