import type { NextRequest } from "next/server";
import { z } from "zod";
import { addSaved, listSaved, removeSaved, removeSavedByQuery, SavedLimitError, savedInputSchema } from "@/lib/saved";
import { getSessionUser } from "@/lib/session";
import { json, jsonError, readJson, validationError } from "@/lib/http";
import { guardWrite } from "@/lib/api-guard";
import { querySchema } from "@/lib/validation";
import { CATEGORIES } from "@/types/search";

function unauthorized() {
  return jsonError(401, "unauthorized", "Sign in to save searches.");
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  return json({ saved: await listSaved(user.id) });
}

export async function POST(req: Request) {
  const blocked = await guardWrite(req);
  if (blocked) return blocked;
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const body = await readJson(req, 2048);
  if (body === undefined) return jsonError(400, "invalid_json", "Invalid JSON body.");
  const parsed = savedInputSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  try {
    await addSaved(user.id, parsed.data);
  } catch (err) {
    if (err instanceof SavedLimitError) return jsonError(409, "limit_reached", err.message);
    throw err;
  }
  return json({ ok: true }, { status: 201 });
}

const deleteSchema = z.union([
  z.object({ id: z.uuid() }),
  z.object({ query: querySchema, category: z.enum(CATEGORIES).default("general") }),
]);

/** DELETE ?id=<uuid>  or  ?query=...&category=... */
export async function DELETE(req: NextRequest) {
  const blocked = await guardWrite(req);
  if (blocked) return blocked;
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const sp = req.nextUrl.searchParams;
  const parsed = deleteSchema.safeParse(sp.get("id") ? { id: sp.get("id") } : { query: sp.get("query") ?? "", category: sp.get("category") ?? undefined });
  if (!parsed.success) return validationError(parsed.error);
  if ("id" in parsed.data) await removeSaved(user.id, parsed.data.id);
  else await removeSavedByQuery(user.id, parsed.data.query, parsed.data.category);
  return json({ ok: true });
}
