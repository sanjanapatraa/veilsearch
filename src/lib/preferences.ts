import { z } from "zod";
import { DOMAIN_ACTIONS, SAFE_SEARCH } from "@/types/search";
import { normalizeDomainInput } from "@/lib/ranking/domain-rules";

/** Shared (client + server) preference schema. Stored in a cookie when signed out, in Postgres when signed in. */

export const THEMES = ["system", "dark", "light"] as const;
export type Theme = (typeof THEMES)[number];

export const MAX_COOKIE_RULES = 50;
export const MAX_ENGINE_WEIGHTS = 60;

export const domainSchema = z
  .string()
  .max(300)
  .transform((v, ctx) => {
    const d = normalizeDomainInput(v);
    if (!d) {
      ctx.addIssue({ code: "custom", message: "Enter a valid domain, like example.com" });
      return z.NEVER;
    }
    return d;
  });

export const domainRuleSchema = z.object({
  domain: domainSchema,
  action: z.enum(DOMAIN_ACTIONS),
});

export const engineNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9 ._-]+$/i, "Invalid engine name");

export const engineWeightsSchema = z
  .record(engineNameSchema, z.number().min(0).max(3))
  .refine((r) => Object.keys(r).length <= MAX_ENGINE_WEIGHTS, "Too many engines");

export const languageSchema = z
  .string()
  .trim()
  .regex(/^(auto|all|[a-z]{2,3}(-[A-Za-z]{2,4})?)$/, "Invalid language")
  .default("auto");

export const preferencesSchema = z.object({
  safeSearch: z.enum(SAFE_SEARCH).default("moderate"),
  language: languageSchema,
  theme: z.enum(THEMES).default("dark"),
  openInNewTab: z.boolean().default(false),
  aiSummaryEnabled: z.boolean().default(false),
  aiSummaryAuto: z.boolean().default(false),
  historyEnabled: z.boolean().default(false),
  historyRetentionDays: z.number().int().min(1).max(90).default(30),
  engineWeights: engineWeightsSchema.default({}),
  domainRules: z.array(domainRuleSchema).max(500).default([]),
});

export type Preferences = z.infer<typeof preferencesSchema>;
export type DomainRuleInput = z.infer<typeof domainRuleSchema>;

export const DEFAULT_PREFERENCES: Preferences = preferencesSchema.parse({});

/** Partial update accepted by PUT /api/settings (rules and weights have their own endpoints). */
export const settingsPatchSchema = preferencesSchema
  .omit({ engineWeights: true, domainRules: true })
  .partial()
  .strict();
export type SettingsPatch = z.infer<typeof settingsPatchSchema>;

export const PREFS_COOKIE = "vs_prefs";

export function encodePrefsCookie(p: Preferences): string {
  const compact = { ...p, domainRules: p.domainRules.slice(0, MAX_COOKIE_RULES) };
  return Buffer.from(JSON.stringify(compact), "utf8").toString("base64url");
}

/** Never throws: malformed or tampered cookies fall back to defaults. */
export function decodePrefsCookie(value: string | undefined): Preferences {
  if (!value || value.length > 6000) return DEFAULT_PREFERENCES;
  try {
    const json: unknown = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    const parsed = preferencesSchema.safeParse(json);
    return parsed.success ? parsed.data : DEFAULT_PREFERENCES;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}
