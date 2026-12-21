import { expect, test } from "@playwright/test";

test("suggestions are keyboard navigable", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Search the web privately" });
  await box.pressSequentially("next", { delay: 20 });
  const list = page.getByRole("listbox", { name: "Suggestions" });
  await expect(list).toBeVisible();
  await expect(list.getByRole("option").first()).toContainText("next");
  await box.press("ArrowDown");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=next/);
});

test("category tabs switch to image results", async ({ page }) => {
  await page.goto("/search?q=aurora");
  await page.getByRole("navigation", { name: "Result categories" }).getByRole("link", { name: /images/i }).click();
  await expect(page).toHaveURL(/category=images/);
  // Thumbnails are served through the signed SearXNG image proxy, never directly.
  const img = page.locator("main img").first();
  await expect(img).toBeVisible();
  await expect(img).toHaveAttribute("src", /\/image_proxy\?url=.+&h=[0-9a-f]{64}/);
  // It actually loads (signed, proxied through the app) and fades in.
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  await expect(img).toHaveCSS("opacity", "1");
});

test("instant answers, spelling corrections and pagination", async ({ page }) => {
  await page.goto("/search?q=javasript");
  await expect(page.getByRole("link", { name: "javascript" }).first()).toBeVisible();

  await page.goto("/search?q=web+privacy");
  await page.getByRole("navigation", { name: "Pagination" }).getByRole("link", { name: /next/i }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByText(/\(page 2\)/).first()).toBeVisible();
});

test("blocking a site from the result menu removes it", async ({ page }) => {
  await page.goto("/search?q=privacy+tools");
  const results = page.getByRole("list", { name: "Search results" });
  await expect(results.locator('a[href*="www.reddit.com"]').first()).toBeVisible();

  await page.getByRole("button", { name: "Ranking options for reddit.com" }).first().click();
  await page.getByRole("menuitem", { name: /block/i }).click();
  await expect(results.locator('a[href*="www.reddit.com"]')).toHaveCount(0);

  // The rule is listed in settings and can be removed again.
  const res = await page.request.delete("/api/rules?domain=reddit.com", { headers: { origin: new URL(page.url()).origin } });
  expect(res.ok()).toBeTruthy();
});

test("empty query goes home and unknown pages 404", async ({ page }) => {
  await page.goto("/search?q=");
  await expect(page).toHaveURL(/\/$/);
  const res = await page.goto("/definitely-not-here");
  expect(res?.status()).toBe(404);
});

test("news and video tabs use their own layouts", async ({ page }) => {
  await page.goto("/search?q=coffee&category=news");
  const news = page.getByRole("list", { name: "Search results" });
  await expect(news.getByRole("listitem").first().locator("time")).toBeVisible();

  await page.goto("/search?q=coffee&category=videos");
  const videos = page.getByRole("list", { name: "Search results" });
  await expect(videos.getByText(/^\d+:\d{2}$/).first()).toBeVisible();
  await expect(videos.locator('a[href*="youtube.com"]').first()).toHaveAttribute("rel", /noreferrer/);
});
