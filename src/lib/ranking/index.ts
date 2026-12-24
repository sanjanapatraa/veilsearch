import type { Category, DomainAction, DomainRule, SearchResult } from "@/types/search";
import { cleanText } from "@/lib/text";
import { GLOBAL_RULES } from "./blocklist";
import { ACTION_MULTIPLIER, createRuleMatcher } from "./domain-rules";
import { displayPath, isMobileVariant, normalizeUrl, resultId } from "./normalize-url";
import { SAME_SITE_DECAY, freshnessMultiplier, queryTerms, relevanceMultiplier, termCoverage, titleKey } from "./relevance";

/** Raw result as returned by SearXNG's JSON API (fields we use; all optional/untrusted). */
export interface RawResult {
  url?: unknown;
  title?: unknown;
  content?: unknown;
  engine?: unknown;
  engines?: unknown;
  score?: unknown;
  publishedDate?: unknown;
  pubdate?: unknown;
  thumbnail?: unknown;
  thumbnail_src?: unknown;
  img_src?: unknown;
  resolution?: unknown;
  source?: unknown;
  length?: unknown;
  author?: unknown;
}

export interface RankOptions {
  category: Category;
  engineWeights: Readonly<Record<string, number>>;
  userRules: readonly DomainRule[];
  /** Maps a third-party image URL to a proxied URL, or undefined to drop it. */
  proxyImage: (url: string) => string | undefined;
  /** The user's query; enables the query-match signal. */
  query?: string;
  /** Current time in ms (news freshness). Defaults to Date.now(). */
  now?: number;
}

export interface RankOutput {
  results: SearchResult[];
  blockedCount: number;
}

const MAX_RESULTS = 60;

function str(v: unknown, max = 200): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = cleanText(v, max);
  return s || undefined;
}

function engineList(r: RawResult): string[] {
  const list = Array.isArray(r.engines) ? r.engines.filter((e): e is string => typeof e === "string") : [];
  if (list.length === 0 && typeof r.engine === "string") list.push(r.engine);
  return [...new Set(list.map((e) => e.slice(0, 40)))];
}

function publishedAt(r: RawResult): string | undefined {
  const v = typeof r.publishedDate === "string" ? r.publishedDate : typeof r.pubdate === "string" ? r.pubdate : undefined;
  if (!v) return undefined;
  const t = Date.parse(v);
  if (!Number.isFinite(t) || t < Date.UTC(1900, 0, 1)) return undefined;
  return new Date(t).toISOString();
}

/** Mean of the user's weights for the engines that found a result (default 1). */
export function engineWeight(engines: string[], weights: Readonly<Record<string, number>>): number {
  if (engines.length === 0) return 1;
  let sum = 0;
  for (const e of engines) {
    const w = weights[e];
    sum += typeof w === "number" && Number.isFinite(w) ? Math.min(3, Math.max(0, w)) : 1;
  }
  return sum / engines.length;
}

function proxied(v: unknown, opts: RankOptions): string | undefined {
  if (typeof v !== "string" || !v) return undefined;
  // Some engines return protocol-relative URLs.
  const url = v.startsWith("//") ? `https:${v}` : v;
  const n = normalizeUrl(url);
  return n ? opts.proxyImage(n.url) : undefined;
}

/**
 * Ranking pipeline:
 * 1. drop unsafe/invalid URLs, 2. strip tracking params and merge duplicates
 *    (including mobile/AMP variants and the same title on the same site),
 * 3. apply domain rules (global, then personal), 4. apply engine weights,
 * 5. boost results that actually contain the query terms, and fresh news,
 * 6. sort with pinned results first, then spread out repeated sites.
 */
export function rankResults(raw: readonly RawResult[], opts: RankOptions): RankOutput {
  const match = createRuleMatcher(GLOBAL_RULES, opts.userRules);
  const merged = new Map<string, SearchResult & { baseScore: number; rule?: DomainAction }>();
  const titleKeys = new Map<string, string>();
  let blockedCount = 0;

  for (const r of raw) {
    const n = normalizeUrl(r.url);
    if (!n) continue;

    const rule = match(n.hostname);
    // "lower" on Pinterest/Quora matters for web results; keep image results intact.
    const effectiveRule = rule === "lower" && opts.category === "images" ? undefined : rule;
    if (effectiveRule === "block") {
      blockedCount++;
      continue;
    }

    const engines = engineList(r);
    const baseScore = typeof r.score === "number" && Number.isFinite(r.score) && r.score > 0 ? r.score : 0.1;
    const title = str(r.title, 160) ?? n.hostname;
    const host = n.hostname.replace(/^www\./, "");
    const tKey = opts.category === "general" || opts.category === "news" ? titleKey(host, title) : undefined;
    const key = merged.has(n.key) ? n.key : (tKey && titleKeys.get(tKey)) || n.key;
    const existing = merged.get(key);

    if (existing) {
      // Prefer the desktop, non-AMP URL as the link.
      if (isMobileVariant(new URL(existing.url).hostname) && !isMobileVariant(n.hostname)) {
        existing.url = n.url;
        existing.host = host;
        existing.displayPath = displayPath(n.url);
      }
      existing.engines = [...new Set([...existing.engines, ...engines])];
      existing.baseScore += baseScore;
      existing.snippet ||= str(r.content, 320) ?? "";
      existing.publishedAt ??= publishedAt(r);
      existing.thumbnail ??= proxied(r.thumbnail ?? r.thumbnail_src, opts);
      continue;
    }

    if (tKey) titleKeys.set(tKey, n.key);
    merged.set(n.key, {
      id: resultId(n.key),
      url: n.url,
      host,
      displayPath: displayPath(n.url),
      title,
      snippet: str(r.content, 320) ?? "",
      engines,
      score: 0,
      baseScore,
      pinned: effectiveRule === "pin",
      rule: effectiveRule,
      publishedAt: publishedAt(r),
      thumbnail: proxied(r.thumbnail ?? r.thumbnail_src, opts),
      image: opts.category === "images" ? proxied(r.img_src, opts) : undefined,
      resolution: str(r.resolution, 40),
      source: str(r.source, 80),
      duration: typeof r.length === "string" ? str(r.length, 20) : undefined,
      author: str(r.author, 80),
    });
  }

  const terms = opts.query && opts.category !== "images" ? queryTerms(opts.query) : [];
  const now = opts.now ?? Date.now();
  const ranked: SearchResult[] = [];
  for (const item of merged.values()) {
    const ew = engineWeight(item.engines, opts.engineWeights);
    if (ew === 0) continue; // every engine that found it is disabled by the user
    const ruleMultiplier = item.rule ? ACTION_MULTIPLIER[item.rule] : 1;
    const relevance = terms.length ? relevanceMultiplier(termCoverage(terms, item.title, item.snippet, item.url)) : 1;
    const fresh = opts.category === "news" ? freshnessMultiplier(item.publishedAt, now) : 1;
    const { baseScore, ...result } = item;
    ranked.push({ ...result, score: Math.round(baseScore * ew * ruleMultiplier * relevance * fresh * 1000) / 1000 });
  }

  ranked.sort(byRank);
  return { results: diversify(ranked, opts.category).slice(0, MAX_RESULTS), blockedCount };
}

function byRank(a: SearchResult, b: SearchResult): number {
  return Number(b.pinned) - Number(a.pinned) || b.score - a.score;
}

/** Decays repeated results from one site (pinned results and image grids are left alone). */
function diversify(sorted: SearchResult[], category: Category): SearchResult[] {
  if (category === "images") return sorted;
  const seen = new Map<string, number>();
  const adjusted = sorted.map((r, index) => {
    const n = seen.get(r.host) ?? 0;
    seen.set(r.host, n + 1);
    return { r, index, rankScore: r.pinned ? Infinity : r.score * SAME_SITE_DECAY ** n };
  });
  adjusted.sort((a, b) => b.rankScore - a.rankScore || a.index - b.index);
  return adjusted.map((x) => x.r);
}
