import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { proxyImageUrl, verifyImageSignature } from "@/lib/image-proxy";
import { resetEnvForTests } from "@/lib/env";

describe("proxyImageUrl", () => {
  beforeEach(() => {
    process.env.SEARXNG_URL = "http://searxng.internal:8080";
    process.env.SEARXNG_PUBLIC_URL = "https://search.example.org/";
    process.env.SEARXNG_SECRET = "s3cret";
    resetEnvForTests();
  });
  afterEach(() => {
    delete process.env.SEARXNG_PUBLIC_URL;
    delete process.env.SEARXNG_SECRET;
    delete process.env.IMAGE_PROXY_VIA_APP;
    resetEnvForTests();
  });

  it("signs URLs exactly like SearXNG (HMAC-SHA256 hex)", () => {
    const url = "https://images.example.com/cat.jpg?w=200";
    const h = createHmac("sha256", "s3cret").update(url).digest("hex");
    expect(proxyImageUrl(url)).toBe(`https://search.example.org/image_proxy?url=${encodeURIComponent(url)}&h=${h}`);
  });

  it.each([
    "http://127.0.0.1/x.png",
    "http://[::1]/x.png",
    "http://10.0.0.5/x.png",
    "http://localhost/x.png",
    "http://printer.local/x.png",
    "http://metadata/x.png",
    "javascript:alert(1)",
    "data:image/png;base64,AAAA",
    "not a url",
  ])("refuses %s", (url) => {
    expect(proxyImageUrl(url)).toBeUndefined();
  });

  it("returns undefined when the proxy is not configured", () => {
    delete process.env.SEARXNG_SECRET;
    resetEnvForTests();
    expect(proxyImageUrl("https://images.example.com/a.png")).toBeUndefined();
  });

  it("uses a same-origin path when proxying through the app", () => {
    process.env.IMAGE_PROXY_VIA_APP = "true";
    resetEnvForTests();
    expect(proxyImageUrl("https://images.example.com/a.png")).toMatch(/^\/image_proxy\?url=https%3A%2F%2Fimages\.example\.com%2Fa\.png&h=[0-9a-f]{64}$/);
  });

  it("verifies only signatures it produced", () => {
    const url = "https://images.example.com/a.png";
    const h = createHmac("sha256", "s3cret").update(url).digest("hex");
    expect(verifyImageSignature(url, h)).toBe(true);
    expect(verifyImageSignature(url + "?x", h)).toBe(false);
    expect(verifyImageSignature(url, "0".repeat(64))).toBe(false);
    expect(verifyImageSignature(url, "not-hex")).toBe(false);
  });
});
