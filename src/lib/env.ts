import "server-only";
import { z } from "zod";

/**
 * Server-side environment, validated once on first use.
 *
 * Validation is lazy so `next build` works without secrets present; the first
 * request that needs a value fails fast with a clear message instead of
 * misbehaving later. Nothing here is ever exposed to the browser.
 */

const optionalString = z
  .string()
  .trim()
  .transform((v) => (v === "" ? undefined : v))
  .optional();

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  // SearXNG backend (required for search)
  SEARXNG_URL: z.url({ protocol: /^https?$/ }),
  SEARXNG_SHARED_SECRET: optionalString,
  /** Same value as SEARXNG_SECRET on the backend; signs image-proxy URLs. */
  SEARXNG_SECRET: optionalString,
  /** Public base URL for the image proxy if it differs from SEARXNG_URL. */
  SEARXNG_PUBLIC_URL: optionalString.pipe(z.url({ protocol: /^https?$/ }).optional()),
  SEARXNG_TIMEOUT_MS: z.coerce.number().int().min(1000).max(20000).default(6000),
  /**
   * Serve result thumbnails through this app's /image_proxy route instead of linking
   * to SearXNG directly. Use it when SearXNG isn't reachable from browsers
   * (the all-in-one Docker setup for a home server, Raspberry Pi or laptop).
   */
  IMAGE_PROXY_VIA_APP: z
    .enum(["true", "false", "1", "0", ""])
    .optional()
    .transform((v) => v === "true" || v === "1"),

  /** Instance default for visitors who haven't chosen (e.g. "strict" on a family server). */
  DEFAULT_SAFE_SEARCH: z.enum(["off", "moderate", "strict", ""]).optional().transform((v) => (v ? v : undefined)),

  // Postgres (optional: only accounts need it)
  DATABASE_URL: optionalString,

  // Auth.js
  AUTH_SECRET: optionalString,
  AUTH_GITHUB_ID: optionalString,
  AUTH_GITHUB_SECRET: optionalString,
  AUTH_GOOGLE_ID: optionalString,
  AUTH_GOOGLE_SECRET: optionalString,

  // Rate limiting (optional: falls back to an in-memory limiter)
  UPSTASH_REDIS_REST_URL: optionalString,
  UPSTASH_REDIS_REST_TOKEN: optionalString,
  RATE_LIMIT_SALT: optionalString,

  // AI summaries (optional: feature hidden when missing)
  ANTHROPIC_API_KEY: optionalString,
  ANTHROPIC_MODEL: z.string().trim().min(1).default("claude-opus-5-5"),
  /** Optional API gateway / proxy in front of the Anthropic API. */
  ANTHROPIC_BASE_URL: optionalString.pipe(z.url({ protocol: /^https?$/ }).optional()),

  // Vercel Cron
  CRON_SECRET: optionalString,
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

export function env(): ServerEnv {
  if (cached) return cached;
  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid server environment variables:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}

/** Feature flags derived from which optional services are configured (no validation of other vars). */
export function features() {
  const e = process.env;
  return {
    accounts: Boolean(e.DATABASE_URL && e.AUTH_SECRET && (e.AUTH_GITHUB_ID || e.AUTH_GOOGLE_ID)),
    github: Boolean(e.AUTH_GITHUB_ID && e.AUTH_GITHUB_SECRET),
    google: Boolean(e.AUTH_GOOGLE_ID && e.AUTH_GOOGLE_SECRET),
    aiSummaries: Boolean(e.ANTHROPIC_API_KEY),
    sharedRateLimit: Boolean(e.UPSTASH_REDIS_REST_URL && e.UPSTASH_REDIS_REST_TOKEN),
  };
}

/** Test helper: clears the memoised env so tests can change process.env. */
export function resetEnvForTests() {
  cached = undefined;
}
