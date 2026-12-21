import { expect, test } from "@playwright/test";

test("security headers are set on pages", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["referrer-policy"]).toBe("no-referrer");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("search API validates input and never echoes HTML", async ({ request }) => {
  expect((await request.get("/api/search")).status()).toBe(400);
  expect((await request.get(`/api/search?q=${"a".repeat(600)}`)).status()).toBe(400);

  const res = await request.get("/api/search?q=%3Cscript%3Ealert(1)%3C%2Fscript%3E");
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  for (const r of body.results) {
    expect(r.url).toMatch(/^https?:\/\//);
    expect(r.title).not.toContain("<script");
  }
});

test("write endpoints reject cross-site requests and bad payloads", async ({ request, baseURL }) => {
  const evil = await request.post("/api/rules", {
    headers: { origin: "https://evil.example", "content-type": "application/json" },
    data: { domain: "example.com", action: "block" },
  });
  expect(evil.status()).toBe(403);

  const origin = new URL(baseURL!).origin;
  const unknownKey = await request.put("/api/settings", {
    headers: { origin, "content-type": "application/json" },
    data: { isAdmin: true },
  });
  expect(unknownKey.status()).toBe(400);

  const badDomain = await request.post("/api/rules", {
    headers: { origin, "content-type": "application/json" },
    data: { domain: "javascript:alert(1)", action: "block" },
  });
  expect(badDomain.status()).toBe(400);
});

test("cron endpoint requires its secret", async ({ request }) => {
  const res = await request.get("/api/cron/purge-history");
  expect([401, 404]).toContain(res.status());
});

test("account routes are hidden when accounts are not configured", async ({ request }) => {
  const res = await request.get("/api/auth/session");
  expect(res.status()).toBe(404);
});
