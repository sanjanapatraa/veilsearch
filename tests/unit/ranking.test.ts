import { describe, expect, it } from "vitest";
import { engineWeight, rankResults, type RawResult } from "@/lib/ranking";

const proxyImage = (u: string) => `https://proxy.test/image_proxy?url=${encodeURIComponent(u)}`;
const base = { category: "general" as const, engineWeights: {}, userRules: [], proxyImage };

const raw: RawResult[] = [
  { url: "https://en.wikipedia.org/wiki/Privacy", title: "Privacy - Wikipedia", content: "About <b>privacy</b>", engines: ["wikipedia"], score: 5 },
  { url: "https://example.com/a", title: "Example A", content: "a", engines: ["duckduckgo"], score: 4 },
  { url: "https://www.example.com/a/?utm_source=x", title: "Example A dup", content: "", engines: ["mojeek"], score: 1 },
  { url: "https://answerbag.com/q", title: "Spam", content: "spam", engines: ["duckduckgo"], score: 9 },
  { url: "javascript:alert(1)", title: "<script>", engines: ["x"], score: 10 },
  { url: "https://www.pinterest.com/pin/1", title: "Pin", engines: ["startpage"], score: 4.5 },
];

describe("rankResults", () => {
  it("drops unsafe URLs and globally blocked domains, and counts blocks", () => {
    const { results, blockedCount } = rankResults(raw, base);
    expect(results.map((r) => r.host)).not.toContain("answerbag.com");
    expect(results.some((r) => r.url.startsWith("javascript"))).toBe(false);
    expect(blockedCount).toBe(1);
  });

  it("merges duplicates, unions engines and adds scores", () => {
    const { results } = rankResults(raw, base);
    const a = results.filter((r) => r.host === "example.com");
    expect(a).toHaveLength(1);
    expect(a[0].engines.sort()).toEqual(["duckduckgo", "mojeek"]);
    expect(a[0].score).toBe(5);
  });

  it("cleans HTML from snippets", () => {
    const { results } = rankResults(raw, base);
    expect(results.find((r) => r.host === "en.wikipedia.org")?.snippet).toBe("About privacy");
  });

  it("lowers globally lowered domains in web results", () => {
    const { results } = rankResults(raw, base);
    const pin = results.find((r) => r.host === "pinterest.com");
    expect(pin?.score).toBeCloseTo(1.35);
    expect(pin?.rule).toBe("lower");
  });

  it("applies personal pin, raise and block rules", () => {
    const { results, blockedCount } = rankResults(raw, {
      ...base,
      userRules: [
        { domain: "pinterest.com", action: "pin" },
        { domain: "example.com", action: "raise" },
        { domain: "wikipedia.org", action: "block" },
      ],
    });
    expect(results[0].host).toBe("pinterest.com");
    expect(results[0].pinned).toBe(true);
    expect(results.find((r) => r.host === "example.com")?.score).toBe(10);
    expect(results.some((r) => r.host.endsWith("wikipedia.org"))).toBe(false);
    expect(blockedCount).toBe(2);
  });

  it("lets users unblock a globally blocked domain", () => {
    const { results } = rankResults(raw, { ...base, userRules: [{ domain: "answerbag.com", action: "raise" }] });
    expect(results.some((r) => r.host === "answerbag.com")).toBe(true);
  });

  it("applies engine weights and drops results only found by disabled engines", () => {
    const { results } = rankResults(raw, { ...base, engineWeights: { wikipedia: 0, duckduckgo: 2 } });
    expect(results.some((r) => r.host === "en.wikipedia.org")).toBe(false);
    // duckduckgo (2) + mojeek (1) => mean 1.5, base 5
    expect(results.find((r) => r.host === "example.com")?.score).toBe(7.5);
  });

  it("proxies thumbnails and never exposes direct image URLs", () => {
    const { results } = rankResults(
      [{ url: "https://news.test/a", title: "N", thumbnail: "//cdn.test/t.png", engines: ["x"], score: 1 }],
      base,
    );
    expect(results[0].thumbnail).toBe(proxyImage("https://cdn.test/t.png"));
  });
});

describe("engineWeight", () => {
  it("defaults unknown engines to 1 and clamps", () => {
    expect(engineWeight(["a", "b"], { a: 9 })).toBe(2);
    expect(engineWeight([], {})).toBe(1);
  });
});
