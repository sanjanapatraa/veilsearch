import "server-only";
import { NextResponse } from "next/server";
import type { ZodError } from "zod";

/** JSON helpers that never cache and never leak internals. */

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

export function json<T>(data: T, init: { status?: number; headers?: Record<string, string> } = {}) {
  return NextResponse.json(data, { status: init.status ?? 200, headers: { ...NO_STORE, ...init.headers } });
}

export function jsonError(status: number, code: string, message: string, headers: Record<string, string> = {}) {
  return json({ error: { code, message } }, { status, headers });
}

export function validationError(err: ZodError) {
  const first = err.issues[0];
  return jsonError(400, "invalid_request", first ? `${first.path.join(".") || "input"}: ${first.message}` : "Invalid request");
}

/** Reads a JSON body with a size cap. Returns undefined on invalid JSON or oversize bodies. */
export async function readJson(req: Request, maxBytes = 16_384): Promise<unknown> {
  const len = Number(req.headers.get("content-length") ?? "0");
  if (len > maxBytes) return undefined;
  const text = await req.text();
  if (text.length > maxBytes) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Same-origin check for state-changing requests (defence in depth on top of SameSite cookies). */
export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  try {
    return new URL(origin).host === new URL(req.url).host || new URL(origin).host === req.headers.get("x-forwarded-host");
  } catch {
    return false;
  }
}
