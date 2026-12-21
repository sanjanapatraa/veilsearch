import "server-only";
import type { Preferences } from "@/lib/preferences";
import { getCookiePreferences } from "@/lib/prefs-server";

/** Preferences for the current request. */
export async function getPreferences(): Promise<Preferences> {
  return getCookiePreferences();
}
