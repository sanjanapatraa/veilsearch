import "server-only";
import { io } from "next/cache";
import { z } from "zod";
import { env } from "@/lib/env";
import type { Category, SafeSearch, TimeRange } from "@/types/search";

export type SearxngErrorKind = "timeout" | "unavailable" | "bad_response";

export class SearxngError extends Error {
  constructor(
    public readonly kind: SearxngErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "SearxngError";
  }
}

const SAFE_SEARCH_LEVEL: Record<SafeSearch, string> = { off: "0", moderate: "1", strict: "2" };

/** Lenient schema: SearXNG fields vary by engine, so only the envelope is enforced. */
const searchSchema = z.object({
  query: z.string().optional(),
  results: z.array(z.record(z.string(), z.unknown())).default([]),
  answers: z.array(z.unknown()).default([]),
  corrections: z.array(z.unknown()).default([]),
  infoboxes: z.array(z.record(z.string(), z.unknown())).default([]),
  suggestions: z.array(z.unknown()).default([]),
  unresponsive_engines: z.array(z.unknown()).default([]),
});

export interface SearxngSearchParams {
  query: string;
  category: Category;
  page: number;
  safeSearch: SafeSearch;
  language: string;
  timeRange: TimeRange;
}

export type SearxngData = z.infer<typeof searchSchema>;

export type SearxngSearchResult =
  | { type: "results"; data: SearxngData }
  | { type: "redirect"; url: string };

function headers(): HeadersInit {
  const secret = env().SEARXNG_SHARED_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new SearxngError("unavailable", "SEARXNG_SHARED_SECRET is required in production");
  }
  return {
    Accept: "application/json",
    // Never forward anything about the user (IP, cookies, user agent) to the backend.
    "User-Agent": "VeilSearch/1.0",
    ...(secret ? { "X-VeilSearch-Key": secret } : {}),
  };
}

function endpoint(path: string, params: Record<string, string>): string {
  const url = new URL(path, env().SEARXNG_URL.replace(/\/?$/, "/"));
  for (const [k, v] of Object.entries(params)) if (v !== "") url.searchParams.set(k, v);
  return url.toString();
}

async function request(url: string, timeoutMs: number): Promise<Response> {
  try {
    return await fetch(url, {
      headers: headers(),
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError")) {
      throw new SearxngError("timeout", "Search backend timed out");
    }
    throw new SearxngError("unavailable", "Search backend is unreachable");
  }
}

export async function searxngSearch(p: SearxngSearchParams): Promise<SearxngSearchResult> {
  const url = endpoint("search", {
    q: p.query,
    format: "json",
    categories: p.category,
    pageno: String(p.page),
    safesearch: SAFE_SEARCH_LEVEL[p.safeSearch],
    language: p.language === "auto" ? "auto" : p.language,
    time_range: p.timeRange,
  });

  const res = await request(url, env().SEARXNG_TIMEOUT_MS);

  // External bangs ("!!w term") make SearXNG answer with a redirect.
  if (res.status >= 300 && res.status < 400) {
    const location = res.headers.get("location");
    if (location) {
      try {
        const target = new URL(location);
        if (target.protocol === "https:" || target.protocol === "http:") return { type: "redirect", url: target.toString() };
      } catch {
        // fall through to error
      }
    }
    throw new SearxngError("bad_response", "Unexpected redirect from search backend");
  }
  if (res.status === 404 || res.status === 403) {
    throw new SearxngError("unavailable", "Search backend refused the request (check SEARXNG_SHARED_SECRET and formats: json)");
  }
  if (!res.ok) throw new SearxngError("unavailable", `Search backend returned ${res.status}`);

  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new SearxngError("bad_response", "Search backend returned invalid JSON");
  }
  const parsed = searchSchema.safeParse(json);
  if (!parsed.success) throw new SearxngError("bad_response", "Search backend returned an unexpected shape");
  return { type: "results", data: parsed.data };
}

/** Autocomplete suggestions. Failures return [] (suggestions are best-effort). */
export async function searxngSuggest(query: string): Promise<string[]> {
  const url = endpoint("autocompleter", { q: query });
  try {
    const res = await fetch(url, {
      headers: { ...headers(), "X-Requested-With": "XMLHttpRequest" },
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return [];
    const json: unknown = await res.json();
    // XHR format is a plain list; the OpenSearch format is [query, list].
    const list = Array.isArray(json) && Array.isArray(json[1]) ? json[1] : json;
    if (!Array.isArray(list)) return [];
    return list
      .filter((s): s is string => typeof s === "string")
      .map((s) => s.trim().slice(0, 120))
      .filter(Boolean)
      .slice(0, 8);
  } catch {
    return [];
  }
}

export async function searxngHealthy(): Promise<boolean> {
  try {
    const res = await request(endpoint("healthz", {}), 2500);
    return res.ok;
  } catch {
    return false;
  }
}

export interface EngineInfo {
  name: string;
  categories: Category[];
  shortcut?: string;
}

const CATEGORY_SET = new Set<string>(["general", "images", "news", "videos"]);
let engineCache: { at: number; engines: EngineInfo[] } | null = null;

/** Enabled engines for the categories VeilSearch shows (cached for an hour). */
export async function searxngEngines(): Promise<EngineInfo[]> {
  await io();
  if (engineCache && Date.now() - engineCache.at < 3_600_000) return engineCache.engines;
  try {
    const res = await request(endpoint("config", {}), 4000);
    if (!res.ok) return engineCache?.engines ?? [];
    const json = (await res.json()) as { engines?: unknown };
    const list = Array.isArray(json.engines) ? json.engines : [];
    const engines: EngineInfo[] = [];
    for (const raw of list) {
      const e = raw as { name?: unknown; enabled?: unknown; categories?: unknown; shortcut?: unknown };
      if (typeof e.name !== "string" || e.enabled !== true || !Array.isArray(e.categories)) continue;
      const cats = e.categories.filter((c): c is Category => typeof c === "string" && CATEGORY_SET.has(c));
      if (cats.length === 0) continue;
      engines.push({ name: e.name.slice(0, 40), categories: cats, shortcut: typeof e.shortcut === "string" ? e.shortcut.slice(0, 12) : undefined });
    }
    engines.sort((a, b) => a.name.localeCompare(b.name));
    engineCache = { at: Date.now(), engines };
    return engines;
  } catch {
    return engineCache?.engines ?? [];
  }
}

/**
 * Fetches a thumbnail through SearXNG's own /image_proxy (which validates the HMAC,
 * the content type and the size). Used by the app's /image_proxy route.
 */
export async function searxngImage(url: string, h: string): Promise<Response> {
  return request(endpoint("image_proxy", { url, h }), 8000);
}
