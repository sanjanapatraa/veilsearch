import type { NextRequest } from "next/server";
import { domainRuleSchema, domainSchema } from "@/lib/preferences";
import { deleteRule, getPreferences, LimitError, upsertRule } from "@/lib/prefs-store";
import { json, jsonError, readJson, validationError } from "@/lib/http";
import { guardWrite } from "@/lib/api-guard";

export async function GET() {
  const prefs = await getPreferences();
  return json({ rules: prefs.domainRules });
}

/** Adds or updates the rule for a domain: { domain, action }. */
export async function POST(req: Request) {
  const blocked = await guardWrite(req);
  if (blocked) return blocked;
  const body = await readJson(req, 2048);
  if (body === undefined) return jsonError(400, "invalid_json", "Invalid JSON body.");
  const parsed = domainRuleSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  try {
    const prefs = await upsertRule(parsed.data);
    return json({ rules: prefs.domainRules }, { status: 201 });
  } catch (err) {
    if (err instanceof LimitError) return jsonError(409, "limit_reached", err.message);
    throw err;
  }
}

/** Removes the rule for ?domain=example.com */
export async function DELETE(req: NextRequest) {
  const blocked = await guardWrite(req);
  if (blocked) return blocked;
  const parsed = domainSchema.safeParse(req.nextUrl.searchParams.get("domain") ?? "");
  if (!parsed.success) return validationError(parsed.error);
  const prefs = await deleteRule(parsed.data);
  return json({ rules: prefs.domainRules });
}
