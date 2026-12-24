import { settingsPatchSchema } from "@/lib/preferences";
import { getPreferences, updateSettings } from "@/lib/prefs-store";
import { json, jsonError, readJson, validationError } from "@/lib/http";
import { guardWrite } from "@/lib/api-guard";

export async function GET() {
  return json({ preferences: await getPreferences() });
}

export async function PUT(req: Request) {
  const blocked = await guardWrite(req);
  if (blocked) return blocked;
  const body = await readJson(req);
  if (body === undefined) return jsonError(400, "invalid_json", "Invalid JSON body.");
  const parsed = settingsPatchSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  return json({ preferences: await updateSettings(parsed.data) });
}
