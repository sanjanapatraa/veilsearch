import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";

/**
 * End-to-end tests run a production build against the mock SearXNG backend
 * (scripts/mock-searxng.mjs), so they need no network and no real engines.
 *   npm run test:e2e
 */
const PORT = 3100;
const MOCK_PORT = 8090;
const SECRET = "e2e-shared-secret";
// Use the preinstalled Chromium when present (sandboxed dev boxes); CI installs its own.
const localChromium = "/opt/pw-browsers/chromium";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  timeout: 30_000,
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "off",
    reducedMotion: "reduce",
    launchOptions: existsSync(localChromium) && !process.env.CI ? { executablePath: localChromium } : {},
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /smoke\.spec\.ts/ },
  ],
  webServer: [
    {
      command: `node scripts/mock-searxng.mjs`,
      url: `http://127.0.0.1:${MOCK_PORT}/healthz`,
      env: { PORT: String(MOCK_PORT), MOCK_SHARED_SECRET: SECRET },
      reuseExistingServer: false,
    },
    {
      command: process.env.E2E_SKIP_BUILD ? `npx next start -p ${PORT}` : `npm run build && npx next start -p ${PORT}`,
      url: `http://127.0.0.1:${PORT}/api/health`,
      timeout: 240_000,
      reuseExistingServer: false,
      env: {
        SEARXNG_URL: `http://127.0.0.1:${MOCK_PORT}`,
        SEARXNG_SHARED_SECRET: SECRET,
        SEARXNG_SECRET: "e2e-image-secret",
        // Thumbnails through the app (same origin), as in the all-in-one Docker setup.
        IMAGE_PROXY_VIA_APP: "true",
        NEXT_PUBLIC_APP_URL: `http://127.0.0.1:${PORT}`,
        RATE_LIMIT_SALT: "e2e",
        // Empty values win over .env.local, so local runs match CI: no accounts, AI or Redis.
        DATABASE_URL: "",
        AUTH_SECRET: "",
        AUTH_GITHUB_ID: "",
        AUTH_GOOGLE_ID: "",
        ANTHROPIC_API_KEY: "",
        UPSTASH_REDIS_REST_URL: "",
        UPSTASH_REDIS_REST_TOKEN: "",
      },
    },
  ],
});
