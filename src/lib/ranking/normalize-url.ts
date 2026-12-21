/** URL normalisation: safe-scheme check, tracking-parameter removal and dedupe keys. */

const TRACKING_PARAMS = new Set([
  "fbclid",
  "gclid",
  "dclid",
  "gbraid",
  "wbraid",
  "msclkid",
  "yclid",
  "twclid",
  "igshid",
  "mc_cid",
  "mc_eid",
  "_hsenc",
  "_hsmi",
  "mkt_tok",
  "ref_src",
  "ref_url",
  "spm",
  "si",
  "oly_anon_id",
  "oly_enc_id",
  "vero_id",
  "rb_clickid",
  "s_cid",
]);

function isTrackingParam(name: string): boolean {
  const n = name.toLowerCase();
  return n.startsWith("utm_") || n.startsWith("pk_") || n.startsWith("mtm_") || TRACKING_PARAMS.has(n);
}

export interface NormalizedUrl {
  /** Clean URL to link to (tracking params removed, fragment kept). */
  url: string;
  /** Lowercase hostname without a trailing dot. */
  hostname: string;
  /** Key used to detect duplicates (scheme, "www.", fragment and trailing slash ignored). */
  key: string;
}

/** "www.", "m.", "mobile." and "amp." labels dropped: en.m.wikipedia.org -> en.wikipedia.org. */
export function canonicalHost(hostname: string): string {
  const labels = hostname.split(".");
  const kept = labels.filter((l, i) => !(i < labels.length - 2 && (l === "www" || l === "m" || l === "mobile" || l === "amp")));
  return kept.join(".");
}

/** True for a mobile or AMP host variant (used to prefer the desktop URL when merging). */
export function isMobileVariant(hostname: string): boolean {
  return canonicalHost(hostname) !== hostname.replace(/^www\./, "");
}

/** Returns null for anything that is not a well-formed http(s) URL. */
export function normalizeUrl(raw: unknown): NormalizedUrl | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 4096) return null;
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (!parsed.hostname || parsed.username || parsed.password) return null;

  for (const name of [...parsed.searchParams.keys()]) {
    if (isTrackingParam(name)) parsed.searchParams.delete(name);
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");

  // The dedupe key ignores mobile and AMP variants of the same page.
  const keyParams = new URLSearchParams(parsed.searchParams);
  keyParams.delete("amp");
  keyParams.delete("outputType");
  const path = parsed.pathname.replace(/\/amp\/?$/i, "").replace(/\/+$/, "") || "/";
  const query = keyParams.toString();
  const key = `${canonicalHost(hostname)}${path}${query ? `?${query}` : ""}`;

  return { url: parsed.toString(), hostname, key };
}

/** Short, readable path for display: "/wiki/Privacy_policy" -> "wiki › Privacy policy". */
export function displayPath(url: string): string {
  try {
    const { pathname } = new URL(url);
    const parts = pathname
      .split("/")
      .filter(Boolean)
      .slice(0, 3)
      .map((p) => {
        let s = p;
        try {
          s = decodeURIComponent(p);
        } catch {
          // keep the raw segment
        }
        return s.replace(/[_-]+/g, " ").slice(0, 32);
      });
    return parts.join(" › ");
  } catch {
    return "";
  }
}

/** Stable short id for a dedupe key (FNV-1a, hex). Not security-sensitive. */
export function resultId(key: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}
