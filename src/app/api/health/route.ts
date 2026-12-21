import { connection } from "next/server";
import { searxngHealthy } from "@/lib/searxng";
import { json } from "@/lib/http";

export async function GET() {
  await connection();
  const backend = await searxngHealthy();
  return json({ status: backend ? "ok" : "degraded", backend }, { status: backend ? 200 : 503 });
}
