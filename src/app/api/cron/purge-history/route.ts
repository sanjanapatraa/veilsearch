import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { purgeExpiredHistory } from "@/lib/history";
import { json, jsonError } from "@/lib/http";

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Daily retention purge, called by Vercel Cron with `Authorization: Bearer $CRON_SECRET`. */
export async function GET(req: Request) {
  const secret = env().CRON_SECRET;
  const header = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(header, `Bearer ${secret}`)) return jsonError(401, "unauthorized", "Unauthorized");
  const removed = await purgeExpiredHistory();
  return json({ ok: true, removed });
}
