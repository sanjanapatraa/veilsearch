/**
 * Ranking signals VeilSearch adds on top of SearXNG's cross-engine score.
 * All multipliers stay within a narrow band so engine agreement remains the main signal.
 */

const STOPWORDS = new Set(
  "a an and are as at be by for from how i in is it of on or that the this to what when where which who why with vs".split(" "),
);

/** Lowercased, de-duplicated query terms worth matching (letters/digits in any script). */
export function queryTerms(query: string): string[] {
  const words = query
    .toLowerCase()
    .normalize("NFKC")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
  return [...new Set(words)].slice(0, 12);
}

function fold(s: string): string {
  return s.toLowerCase().normalize("NFKC");
}

/**
 * How well a result covers the query, from 0 to 1. A term in the title counts fully,
 * in the URL 0.7, in the snippet 0.5; the result's coverage is the mean over terms.
 */
export function termCoverage(terms: readonly string[], title: string, snippet: string, url: string): number {
  if (terms.length === 0) return 1;
  const t = fold(title);
  const s = fold(snippet);
  let u = fold(url);
  try {
    u = fold(decodeURIComponent(url));
  } catch {
    // keep the raw URL
  }
  let total = 0;
  for (const term of terms) {
    total += t.includes(term) ? 1 : u.includes(term) ? 0.7 : s.includes(term) ? 0.5 : 0;
  }
  return total / terms.length;
}

/** 0.8 (no query term anywhere) to 1.2 (every term in the title). */
export function relevanceMultiplier(coverage: number): number {
  return 0.8 + 0.4 * Math.min(1, Math.max(0, coverage));
}

/** News: up to 1.6x for brand-new stories, fading with a ~1.5 day time constant. */
export function freshnessMultiplier(publishedAt: string | undefined, now: number): number {
  if (!publishedAt) return 1;
  const ageHours = (now - Date.parse(publishedAt)) / 3_600_000;
  if (!Number.isFinite(ageHours)) return 1;
  return 1 + 0.6 * Math.exp(-Math.max(0, ageHours) / 36);
}

/** Each further result from the same site is worth 20% less, so one site can't flood a page. */
export const SAME_SITE_DECAY = 0.8;

/** Normalised title used to spot the same page under two URLs on one site. */
export function titleKey(host: string, title: string): string | undefined {
  const norm = fold(title)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  return norm.length >= 20 ? `${host}|${norm}` : undefined;
}
