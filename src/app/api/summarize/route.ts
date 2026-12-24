import { features } from "@/lib/env";
import { getPreferences } from "@/lib/prefs-store";
import { rateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { streamSummary, summarizeInputSchema } from "@/lib/summarize";
import { isSameOrigin, jsonError, readJson, validationError } from "@/lib/http";

export async function POST(req: Request) {
  if (!features().aiSummaries) return jsonError(404, "not_available", "AI summaries are not enabled on this instance.");
  if (!isSameOrigin(req)) return jsonError(403, "forbidden", "Cross-site requests are not allowed.");

  const prefs = await getPreferences();
  if (!prefs.aiSummaryEnabled) return jsonError(403, "disabled", "Turn on AI summaries in settings first.");

  const limit = await rateLimit("summarize", req.headers);
  if (!limit.ok) {
    return jsonError(429, "rate_limited", `Summary limit reached. Try again in ${Math.ceil(limit.retryAfter / 60)} min.`, rateLimitHeaders(limit));
  }

  const body = await readJson(req, 16_384);
  if (body === undefined) return jsonError(400, "invalid_json", "Invalid JSON body.");
  const parsed = summarizeInputSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  return new Response(streamSummary(parsed.data, req.signal), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...rateLimitHeaders(limit),
    },
  });
}
