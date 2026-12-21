import "server-only";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { env } from "@/lib/env";

/** IPv4/IPv6 literals and internal names are never proxied (defence against SSRF on the backend). */
function isPublicHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (isIP(h) !== 0) return false;
  if (!h.includes(".")) return false;
  if (/(^|\.)(localhost|local|internal|intranet|lan|home|corp|localdomain)$/.test(h)) return false;
  return true;
}

/**
 * Returns a SearXNG image-proxy URL for a third-party image, signed exactly like
 * SearXNG's own `new_hmac(secret_key, url)` (HMAC-SHA256, hex). The browser then
 * loads the image from our backend, so image hosts never see the user's IP.
 * Returns undefined (no image) when the proxy is not configured.
 */
export function proxyImageUrl(url: string): string | undefined {
  const { SEARXNG_SECRET, SEARXNG_PUBLIC_URL, SEARXNG_URL } = env();
  if (!SEARXNG_SECRET) return undefined;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return undefined;
  }
  if ((parsed.protocol !== "https:" && parsed.protocol !== "http:") || !isPublicHostname(parsed.hostname)) {
    return undefined;
  }
  const h = createHmac("sha256", SEARXNG_SECRET).update(url).digest("hex");
  const base = (SEARXNG_PUBLIC_URL ?? SEARXNG_URL).replace(/\/+$/, "");
  return `${base}/image_proxy?url=${encodeURIComponent(url)}&h=${h}`;
}
