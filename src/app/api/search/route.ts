import type { NextRequest } from "next/server";
import { searchParamsSchema, firstValues } from "@/lib/validation";
import { runSearch } from "@/lib/search";
import { SearxngError } from "@/lib/searxng";
import { getPreferences } from "@/lib/prefs-store";
import { rateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { json, jsonError, validationError } from "@/lib/http";
import { recordHistory } from "@/lib/history";

export async function GET(req: NextRequest) {
  const parsed = searchParamsSchema.safeParse(firstValues(req.nextUrl.searchParams));
  if (!parsed.success) return validationError(parsed.error);

  const limit = await rateLimit("search", req.headers);
  if (!limit.ok) return jsonError(429, "rate_limited", "Too many searches. Try again shortly.", rateLimitHeaders(limit));

  const prefs = await getPreferences();
  try {
    const data = await runSearch(parsed.data, prefs);
    if (!data.redirect) await recordHistory(parsed.data.q, parsed.data.category, prefs);
    return json(data, { headers: rateLimitHeaders(limit) });
  } catch (err) {
    if (err instanceof SearxngError) {
      const status = err.kind === "timeout" ? 504 : 502;
      return jsonError(status, `backend_${err.kind}`, "The search backend is not responding. Please try again.");
    }
    throw err;
  }
}
