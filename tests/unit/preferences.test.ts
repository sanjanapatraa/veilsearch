import { describe, expect, it } from "vitest";
import { DEFAULT_PREFERENCES, decodePrefsCookie, encodePrefsCookie, preferencesSchema, settingsPatchSchema } from "@/lib/preferences";
import { searchParamsSchema } from "@/lib/validation";

describe("preferences cookie", () => {
  it("round-trips", () => {
    const p = preferencesSchema.parse({ safeSearch: "strict", domainRules: [{ domain: "https://www.Spam.com/x", action: "block" }] });
    expect(p.domainRules[0].domain).toBe("spam.com");
    expect(decodePrefsCookie(encodePrefsCookie(p))).toEqual(p);
  });

  it("falls back to defaults for tampered values", () => {
    expect(decodePrefsCookie("not-base64-json")).toEqual(DEFAULT_PREFERENCES);
    const bad = Buffer.from(JSON.stringify({ safeSearch: "nope" })).toString("base64url");
    expect(decodePrefsCookie(bad)).toEqual(DEFAULT_PREFERENCES);
  });

  it("rejects unknown keys in settings patches", () => {
    expect(settingsPatchSchema.safeParse({ theme: "dark", isAdmin: true }).success).toBe(false);
  });

  it("rejects out-of-range engine weights", () => {
    expect(preferencesSchema.safeParse({ engineWeights: { google: 10 } }).success).toBe(false);
  });
});

describe("searchParamsSchema", () => {
  it("normalises whitespace and control characters", () => {
    expect(searchParamsSchema.parse({ q: "  hello\u0000  world " }).q).toBe("hello world");
  });

  it("falls back on invalid category/page/time", () => {
    const p = searchParamsSchema.parse({ q: "x", category: "evil", page: "-3", time: "decade" });
    expect(p).toEqual({ q: "x", category: "general", page: 1, time: "" });
  });

  it("rejects empty and overlong queries", () => {
    expect(searchParamsSchema.safeParse({ q: "   " }).success).toBe(false);
    expect(searchParamsSchema.safeParse({ q: "a".repeat(501) }).success).toBe(false);
  });
});
