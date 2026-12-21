import "server-only";
import type { Category } from "@/types/search";
import type { Preferences } from "@/lib/preferences";

/** Records a search in the signed-in user's history when they opted in. Replaced in the accounts slice. */
export async function recordHistory(_query: string, _category: Category, _prefs: Preferences): Promise<void> {
  return;
}
