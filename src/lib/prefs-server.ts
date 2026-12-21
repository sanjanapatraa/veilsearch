import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_PREFERENCES, PREFS_COOKIE, decodePrefsCookie, encodePrefsCookie, type Preferences } from "@/lib/preferences";

/** Preferences for the current request (cookie-based; account-backed loading is layered on in prefs-store). */
export async function getCookiePreferences(): Promise<Preferences> {
  const store = await cookies();
  return decodePrefsCookie(store.get(PREFS_COOKIE)?.value);
}

export async function setCookiePreferences(prefs: Preferences): Promise<void> {
  const store = await cookies();
  store.set(PREFS_COOKIE, encodePrefsCookie(prefs), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  });
}

export { DEFAULT_PREFERENCES };
