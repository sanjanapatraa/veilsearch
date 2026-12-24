import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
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
  const { SEARXNG_SECRET, SEARXNG_PUBLIC_URL, SEARXNG_URL, IMAGE_PROXY_VIA_APP } = env();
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
  const h = signImageUrl(url, SEARXNG_SECRET);
  // Via the app: same-origin relative URL, served by src/app/image_proxy/route.ts.
  const base = IMAGE_PROXY_VIA_APP ? "" : (SEARXNG_PUBLIC_URL ?? SEARXNG_URL).replace(/\/+$/, "");
  return `${base}/image_proxy?url=${encodeURIComponent(url)}&h=${h}`;
}

function signImageUrl(url: string, secret: string): string {
  return createHmac("sha256", secret).update(url).digest("hex");
}

/** True when `h` is the signature this server would produce for `url` (constant-time). */
export function verifyImageSignature(url: string, h: string): boolean {
  const { SEARXNG_SECRET } = env();
  if (!SEARXNG_SECRET || !/^[0-9a-f]{64}$/.test(h)) return false;
  return timingSafeEqual(Buffer.from(signImageUrl(url, SEARXNG_SECRET), "hex"), Buffer.from(h, "hex"));
}
