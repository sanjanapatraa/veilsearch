import { z } from "zod";
import { CATEGORIES, TIME_RANGES } from "@/types/search";

export const MAX_QUERY_LENGTH = 500;

export const querySchema = z
  .string()
  .transform((s) => s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1, "Enter a search term").max(MAX_QUERY_LENGTH, "Query is too long"));

/** Query-string parameters for /search and /api/search. Unknown values fall back to defaults. */
export const searchParamsSchema = z.object({
  q: querySchema,
  category: z.enum(CATEGORIES).catch("general"),
  page: z.coerce.number().int().min(1).max(20).catch(1),
  time: z.enum(TIME_RANGES).catch(""),
});

export type SearchParamsInput = z.infer<typeof searchParamsSchema>;

/** Reads the first value of each key from URLSearchParams or a Next.js searchParams object. */
export function firstValues(input: URLSearchParams | Record<string, string | string[] | undefined>): Record<string, string | undefined> {
  if (input instanceof URLSearchParams) {
    return Object.fromEntries([...new Set(input.keys())].map((k) => [k, input.get(k) ?? undefined]));
  }
  return Object.fromEntries(Object.entries(input).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
}
