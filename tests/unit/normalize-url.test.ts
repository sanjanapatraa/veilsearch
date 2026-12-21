import { describe, expect, it } from "vitest";
import { displayPath, normalizeUrl, resultId } from "@/lib/ranking/normalize-url";

describe("normalizeUrl", () => {
  it("rejects non-http schemes and junk", () => {
    expect(normalizeUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeUrl("data:text/html,<b>x</b>")).toBeNull();
    expect(normalizeUrl("ftp://example.com/file")).toBeNull();
    expect(normalizeUrl("not a url")).toBeNull();
    expect(normalizeUrl(42)).toBeNull();
    expect(normalizeUrl("https://user:pass@example.com/")).toBeNull();
  });

  it("strips tracking parameters but keeps meaningful ones", () => {
    const n = normalizeUrl("https://Example.com/a?utm_source=x&id=7&fbclid=abc&UTM_Medium=y");
    expect(n?.url).toBe("https://example.com/a?id=7");
  });

  it("produces the same key for www/non-www, trailing slash and fragments", () => {
    const a = normalizeUrl("https://www.example.com/docs/");
    const b = normalizeUrl("http://example.com/docs#intro");
    expect(a?.key).toBe(b?.key);
  });

  it("builds readable display paths", () => {
    expect(displayPath("https://en.wikipedia.org/wiki/Privacy_policy")).toBe("wiki › Privacy policy");
  });

  it("creates stable ids", () => {
    expect(resultId("example.com/a")).toBe(resultId("example.com/a"));
    expect(resultId("example.com/a")).not.toBe(resultId("example.com/b"));
  });
});
