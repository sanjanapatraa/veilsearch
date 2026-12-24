import "server-only";
import type { Infobox, SearchResponse } from "@/types/search";
import type { Preferences } from "@/lib/preferences";
import type { SearchParamsInput } from "@/lib/validation";
import { rankResults, type RawResult } from "@/lib/ranking";
import { searxngSearch } from "@/lib/searxng";
import { proxyImageUrl } from "@/lib/image-proxy";
import { cleanText } from "@/lib/text";
import { normalizeUrl } from "@/lib/ranking/normalize-url";

function strings(list: unknown[], max: number, limit: number): string[] {
  return [
    ...new Set(
      list
        .map((v) => (typeof v === "string" ? v : v && typeof v === "object" && "answer" in v ? (v as { answer: unknown }).answer : undefined))
        .map((v) => cleanText(v, max))
        .filter(Boolean),
    ),
  ].slice(0, limit);
}

function toInfobox(raw: Record<string, unknown> | undefined): Infobox | undefined {
  if (!raw) return undefined;
  const title = cleanText(raw.infobox, 120);
  if (!title) return undefined;
  const urls = (Array.isArray(raw.urls) ? raw.urls : [])
    .map((u) => {
      const o = (u ?? {}) as Record<string, unknown>;
      const n = normalizeUrl(o.url);
      const t = cleanText(o.title, 60);
      return n && t ? { title: t, url: n.url } : null;
    })
    .filter((u): u is { title: string; url: string } => u !== null)
    .slice(0, 6);
  const attributes = (Array.isArray(raw.attributes) ? raw.attributes : [])
    .map((a) => {
      const o = (a ?? {}) as Record<string, unknown>;
      const label = cleanText(o.label, 60);
      const value = cleanText(o.value, 160);
      return label && value ? { label, value } : null;
    })
    .filter((a): a is { label: string; value: string } => a !== null)
    .slice(0, 10);
  const img = typeof raw.img_src === "string" ? normalizeUrl(raw.img_src.startsWith("//") ? `https:${raw.img_src}` : raw.img_src) : null;
  return {
    title,
    content: cleanText(raw.content, 600),
    image: img ? proxyImageUrl(img.url) : undefined,
    urls,
    attributes,
    engines: Array.isArray(raw.engines) ? raw.engines.filter((e): e is string => typeof e === "string").slice(0, 6) : [],
  };
}

/** Runs one search: backend query, ranking, shaping. Throws SearxngError on backend failure. */
export async function runSearch(params: SearchParamsInput, prefs: Preferences): Promise<SearchResponse> {
  const started = performance.now();
  const res = await searxngSearch({
    query: params.q,
    category: params.category,
    page: params.page,
    safeSearch: prefs.safeSearch,
    language: prefs.language,
    timeRange: params.time,
  });

  if (res.type === "redirect") {
    return {
      query: params.q,
      category: params.category,
      page: params.page,
      results: [],
      answers: [],
      corrections: [],
      suggestions: [],
      unresponsiveEngines: [],
      blockedCount: 0,
      redirect: res.url,
      tookMs: Math.round(performance.now() - started),
    };
  }

  const { results, blockedCount } = rankResults(res.data.results as RawResult[], {
    category: params.category,
    engineWeights: prefs.engineWeights,
    userRules: prefs.domainRules,
    proxyImage: proxyImageUrl,
    query: params.q,
  });

  return {
    query: params.q,
    category: params.category,
    page: params.page,
    results,
    infobox: params.page === 1 ? toInfobox(res.data.infoboxes[0]) : undefined,
    answers: strings(res.data.answers, 300, 3),
    corrections: strings(res.data.corrections, 120, 3),
    suggestions: strings(res.data.suggestions, 120, 6),
    unresponsiveEngines: [
      ...new Set(
        res.data.unresponsive_engines
          .map((e) => (Array.isArray(e) ? e[0] : e))
          .filter((e): e is string => typeof e === "string")
          .map((e) => e.slice(0, 40)),
      ),
    ],
    blockedCount,
    tookMs: Math.round(performance.now() - started),
  };
}
