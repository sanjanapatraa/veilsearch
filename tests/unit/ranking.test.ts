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

describe("ranking quality signals", () => {
  it("merges mobile and AMP variants and keeps the desktop URL", () => {
    const { results } = rankResults(
      [
        { url: "https://en.m.wikipedia.org/wiki/Coffee", title: "Coffee", engines: ["duckduckgo"], score: 2 },
        { url: "https://en.wikipedia.org/wiki/Coffee", title: "Coffee", engines: ["wikipedia"], score: 3 },
        { url: "https://news.example.com/story/amp", title: "Story", engines: ["bing"], score: 1 },
        { url: "https://news.example.com/story", title: "Story", engines: ["google"], score: 1 },
      ],
      base,
    );
    expect(results).toHaveLength(2);
    expect(results[0].url).toBe("https://en.wikipedia.org/wiki/Coffee");
    expect(results[0].engines.sort()).toEqual(["duckduckgo", "wikipedia"]);
  });

  it("merges the same long title on the same site under different URLs", () => {
    const { results } = rankResults(
      [
        { url: "https://example.com/guide?id=1", title: "The complete guide to brewing coffee", engines: ["google"], score: 2 },
        { url: "https://example.com/guide-to-brewing", title: "The Complete Guide to Brewing Coffee!", engines: ["bing"], score: 2 },
      ],
      base,
    );
    expect(results).toHaveLength(1);
    expect(results[0].score).toBe(4);
  });

  it("prefers results that contain the query terms", () => {
    const { results } = rankResults(
      [
        { url: "https://a.example/x", title: "Unrelated page", content: "nothing here", engines: ["google"], score: 3 },
        { url: "https://b.example/rust-ownership", title: "Rust ownership explained", content: "borrowing", engines: ["bing"], score: 2.6 },
      ],
      { ...base, query: "rust ownership" },
    );
    expect(results[0].host).toBe("b.example");
  });

  it("spreads out repeated results from one site", () => {
    const many = [5, 4.9, 4.8, 4.7].map((score, i) => ({ url: `https://big.example/${i}`, title: `Big ${i}`, engines: ["google"], score }));
    const { results } = rankResults([...many, { url: "https://small.example/", title: "Small", engines: ["bing"], score: 3.5 }], base);
    const smallIndex = results.findIndex((r) => r.host === "small.example");
    expect(smallIndex).toBeLessThan(3);
  });

  it("boosts fresh news over old news", () => {
    const now = Date.parse("2026-12-21T12:00:00Z");
    const { results } = rankResults(
      [
        { url: "https://old.example/a", title: "Old", engines: ["bing news"], score: 3, publishedDate: "2026-11-01T00:00:00Z" },
        { url: "https://new.example/b", title: "New", engines: ["bing news"], score: 2.5, publishedDate: "2026-12-21T09:00:00Z" },
      ],
      { ...base, category: "news", now },
    );
    expect(results[0].host).toBe("new.example");
  });
});
