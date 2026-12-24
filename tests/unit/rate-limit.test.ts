import { describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ io: async () => {} }));
process.env.SEARXNG_URL ??= "http://localhost:8080";

const { clientIp, clientId, rateLimit } = await import("@/lib/rate-limit");

describe("rate limiting", () => {
  it("uses the first X-Forwarded-For address", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientIp(new Headers())).toBe("unknown");
  });

  it("never exposes the raw IP in the client id", () => {
    const id = clientId(new Headers({ "x-forwarded-for": "203.0.113.7" }));
    expect(id).not.toContain("203");
    expect(id).toHaveLength(32);
    expect(clientId(new Headers({ "x-forwarded-for": "203.0.113.8" }))).not.toBe(id);
  });

  it("blocks after the bucket's limit (in-memory)", async () => {
    const h = new Headers({ "x-forwarded-for": "192.0.2.99" });
    let last;
    for (let i = 0; i < 20; i++) last = await rateLimit("summarize", h);
    expect(last!.ok).toBe(true);
    const over = await rateLimit("summarize", h);
    expect(over.ok).toBe(false);
    expect(over.retryAfter).toBeGreaterThan(0);
    // Other clients are unaffected.
    expect((await rateLimit("summarize", new Headers({ "x-forwarded-for": "192.0.2.100" }))).ok).toBe(true);
  });
});
