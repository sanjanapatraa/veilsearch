import "server-only";
import { rateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { isSameOrigin, jsonError } from "@/lib/http";

/** Common checks for state-changing endpoints. Returns an error response, or null to continue. */
export async function guardWrite(req: Request): Promise<Response | null> {
  if (!isSameOrigin(req)) return jsonError(403, "forbidden", "Cross-site requests are not allowed.");
  const ct = req.headers.get("content-type") ?? "";
  if (req.method !== "DELETE" && !ct.toLowerCase().startsWith("application/json")) {
    return jsonError(415, "unsupported_media_type", "Send JSON.");
  }
  const limit = await rateLimit("write", req.headers);
  if (!limit.ok) return jsonError(429, "rate_limited", "Too many changes. Try again shortly.", rateLimitHeaders(limit));
  return null;
}
