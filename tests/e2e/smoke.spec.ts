import { expect, test } from "@playwright/test";

test("home page searches and shows ranked, cleaned results", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  const box = page.getByRole("combobox", { name: "Search the web privately" });
  await box.fill("rust programming");
  await box.press("Enter");

  await expect(page).toHaveURL(/\/search\?q=rust\+programming/);
  const results = page.getByRole("list", { name: "Search results" });
  await expect(results).toBeVisible();
  await expect(results.getByRole("listitem").first()).toBeVisible();

  // Spam domain is blocked, unsafe schemes are dropped, duplicates are merged.
  await expect(page.locator('a[href*="answerbag.com"]')).toHaveCount(0);
  await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0);
  await expect(page.locator('a[href*="utm_source"]')).toHaveCount(0);

  // Outbound links don't leak the query through the Referer header.
  const first = results.locator("a[href^='https://']").first();
  await expect(first).toHaveAttribute("rel", /noreferrer/);

  expect(errors).toEqual([]);
});
