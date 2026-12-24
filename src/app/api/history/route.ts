import type { NextRequest } from "next/server";
import { z } from "zod";
import { clearHistory, deleteHistoryEntry, listHistory } from "@/lib/history";
import { getSessionUser } from "@/lib/session";
import { json, jsonError, validationError } from "@/lib/http";
import { guardWrite } from "@/lib/api-guard";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return jsonError(401, "unauthorized", "Sign in to see history.");
  return json({ history: await listHistory(user.id) });
}

/** DELETE ?id=<uuid> removes one entry; without id, wipes all history. */
export async function DELETE(req: NextRequest) {
  const blocked = await guardWrite(req);
  if (blocked) return blocked;
  const user = await getSessionUser();
  if (!user) return jsonError(401, "unauthorized", "Sign in to manage history.");
  const id = req.nextUrl.searchParams.get("id");
  if (id) {
    const parsed = z.uuid().safeParse(id);
    if (!parsed.success) return validationError(parsed.error);
    await deleteHistoryEntry(user.id, parsed.data);
  } else {
    await clearHistory(user.id);
  }
  return json({ ok: true });
}
