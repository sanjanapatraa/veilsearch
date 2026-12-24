import { z } from "zod";
import { engineWeightsSchema } from "@/lib/preferences";
import { getPreferences, setEngineWeights } from "@/lib/prefs-store";
import { searxngEngines } from "@/lib/searxng";
import { json, jsonError, readJson, validationError } from "@/lib/http";
import { guardWrite } from "@/lib/api-guard";

export async function GET() {
  const [engines, prefs] = await Promise.all([searxngEngines(), getPreferences()]);
  return json({ engines, weights: prefs.engineWeights });
}

const bodySchema = z.object({ weights: engineWeightsSchema }).strict();

/** Replaces all engine weights: { weights: { google: 1.5, bing: 0 } } */
export async function PUT(req: Request) {
  const blocked = await guardWrite(req);
  if (blocked) return blocked;
  const body = await readJson(req, 8192);
  if (body === undefined) return jsonError(400, "invalid_json", "Invalid JSON body.");
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  const prefs = await setEngineWeights(parsed.data.weights);
  return json({ weights: prefs.engineWeights });
}
