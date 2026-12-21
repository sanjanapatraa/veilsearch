import { connection } from "next/server";
import { env } from "@/lib/env";
import { verifyImageSignature } from "@/lib/image-proxy";
import { searxngImage } from "@/lib/searxng";

/**
 * Same-origin image proxy for installs where SearXNG isn't reachable from browsers
 * (IMAGE_PROXY_VIA_APP=true). Only URLs this app signed are fetched, so the route
 * can't be used as an open proxy. Images still come through SearXNG, so image hosts
 * see the server, never the user.
 */

const MAX_BYTES = 5 * 1024 * 1024;
// SVG is excluded: it can carry script and would be served from our origin.
const ALLOWED_TYPES = /^image\/(avif|webp|png|jpeg|gif|bmp|x-icon|vnd\.microsoft\.icon)$/i;

function notFound(): Response {
  return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
}

export async function GET(req: Request): Promise<Response> {
  // Runtime only: the feature flag is read per request, never baked in at build time.
  await connection();
  if (!env().IMAGE_PROXY_VIA_APP) return notFound();

  const params = new URL(req.url).searchParams;
  const url = params.get("url") ?? "";
  const h = params.get("h") ?? "";
  if (url.length === 0 || url.length > 2048 || !verifyImageSignature(url, h)) return notFound();

  let upstream: Response;
  try {
    upstream = await searxngImage(url, h);
  } catch {
    return new Response(null, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
  const type = (upstream.headers.get("content-type") ?? "").split(";")[0].trim();
  const declared = Number(upstream.headers.get("content-length") ?? 0);
  if (!upstream.ok || !upstream.body || !ALLOWED_TYPES.test(type) || declared > MAX_BYTES) {
    await upstream.body?.cancel();
    return notFound();
  }

  // Stream through, stopping at the size cap even when no Content-Length was sent.
  let seen = 0;
  const limited = upstream.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        seen += chunk.byteLength;
        if (seen > MAX_BYTES) controller.error(new Error("image too large"));
        else controller.enqueue(chunk);
      },
    }),
  );

  return new Response(limited, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Content-Disposition": "inline",
    },
  });
}
