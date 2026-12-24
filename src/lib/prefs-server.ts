import "server-only";
import { cookies, headers } from "next/headers";
import { env } from "@/lib/env";
import { DEFAULT_PREFERENCES, PREFS_COOKIE, decodePrefsCookie, encodePrefsCookie, type Preferences } from "@/lib/preferences";

/** Preferences for the current request (cookie-based; account-backed loading is layered on in prefs-store). */
export async function getCookiePreferences(): Promise<Preferences> {
  const store = await cookies();
  const raw = store.get(PREFS_COOKIE)?.value;
  if (!raw) {
    // First visit: apply the instance owner's defaults.
    const safeSearch = env().DEFAULT_SAFE_SEARCH;
    return safeSearch ? { ...DEFAULT_PREFERENCES, safeSearch } : DEFAULT_PREFERENCES;
  }
  return decodePrefsCookie(raw);
}

export async function setCookiePreferences(prefs: Preferences): Promise<void> {
  const store = await cookies();
  store.set(PREFS_COOKIE, encodePrefsCookie(prefs), {
    httpOnly: true,
    secure: await isHttps(),
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  });
}

/**
 * Secure cookies only over HTTPS. Browsers drop `Secure` cookies set over plain HTTP,
 * which would break settings on a LAN install reached at http://192.168.x.x.
 * Vercel and Caddy send X-Forwarded-Proto; without it, assume HTTPS in production.
 */
async function isHttps(): Promise<boolean> {
  const proto = (await headers()).get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (proto) return proto === "https";
  return process.env.NODE_ENV === "production";
}

export { DEFAULT_PREFERENCES };
