import type { NextRequest } from "next/server";
import { z } from "zod";
import { searxngSuggest } from "@/lib/searxng";
import { rateLimit } from "@/lib/rate-limit";
import { json } from "@/lib/http";

const schema = z.string().trim().min(1).max(200);

export async function GET(req: NextRequest) {
  const q = schema.safeParse(req.nextUrl.searchParams.get("q") ?? "");
  if (!q.success) return json({ suggestions: [] });

  const limit = await rateLimit("suggest", req.headers);
  if (!limit.ok) return json({ suggestions: [] }, { status: 429, headers: { "Retry-After": String(limit.retryAfter) } });

  const suggestions = await searxngSuggest(q.data);
  // Browser address bars expect the OpenSearch suggestions format: [query, [suggestions]].
  if (req.nextUrl.searchParams.get("format") === "opensearch") {
    return new Response(JSON.stringify([q.data, suggestions]), {
      headers: { "Content-Type": "application/x-suggestions+json", "Cache-Control": "no-store" },
    });
  }
  return json({ suggestions });
}
