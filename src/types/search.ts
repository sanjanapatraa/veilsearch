/** Shared search types used by the API, the ranking pipeline and the UI. */

export const CATEGORIES = ["general", "images", "news", "videos"] as const;
export type Category = (typeof CATEGORIES)[number];

export const TIME_RANGES = ["", "day", "week", "month", "year"] as const;
export type TimeRange = (typeof TIME_RANGES)[number];

export const SAFE_SEARCH = ["off", "moderate", "strict"] as const;
export type SafeSearch = (typeof SAFE_SEARCH)[number];

export const DOMAIN_ACTIONS = ["block", "lower", "raise", "pin"] as const;
export type DomainAction = (typeof DOMAIN_ACTIONS)[number];

export interface DomainRule {
  domain: string;
  action: DomainAction;
}

export interface SearchResult {
  /** Stable id derived from the normalised URL (used as React key and for layout animations). */
  id: string;
  url: string;
  /** Host without "www.", for display. */
  host: string;
  /** Breadcrumb-style path for display, e.g. "wiki › Privacy". */
  displayPath: string;
  title: string;
  snippet: string;
  engines: string[];
  score: number;
  pinned: boolean;
  /** Domain rule that affected this result, if any (shown as a badge). */
  rule?: DomainAction;
  publishedAt?: string;
  /** Proxied thumbnail URL (never a direct third-party URL). */
  thumbnail?: string;
  /** Proxied full image URL (images category). */
  image?: string;
  resolution?: string;
  source?: string;
  duration?: string;
  author?: string;
}

export interface Infobox {
  title: string;
  content: string;
  image?: string;
  urls: { title: string; url: string }[];
  attributes: { label: string; value: string }[];
  engines: string[];
}

export interface SearchResponse {
  query: string;
  category: Category;
  page: number;
  results: SearchResult[];
  infobox?: Infobox;
  answers: string[];
  corrections: string[];
  suggestions: string[];
  unresponsiveEngines: string[];
  /** Number of results removed by block rules. */
  blockedCount: number;
  /** Set when the query was an external bang (e.g. "!!w privacy"). */
  redirect?: string;
  tookMs: number;
}
