# VeilSearch Architecture Plan

Status: **Approved** (blanket approval given on 2026-12-21) and **built**: slices 0 to 8 are done in code. The production deploy needs the owner's own VPS, Vercel, Neon and OAuth accounts (see DEPLOYMENT.md). Where the code differs from the original plan, this document has been updated to match the code.

## 1. What we are building

VeilSearch is a private metasearch engine. It asks many search engines (Google, Bing, DuckDuckGo, Brave, Wikipedia, and more) on your behalf, merges the results, and shows them in a fast, clean interface. Upstream engines see the server, never you. Nothing about your searches is stored unless you sign in and explicitly turn history on.

### 1.1 What the NetworkChuck video does

The video ("ditch Google!! (build your own PRIVATE search engine)") sets up SearXNG like this:

1. Rent a ~$5/month Linode (Ubuntu), SSH in, optionally point a domain at it.
2. Install Docker and docker-compose, clone the SearXNG Docker repo.
3. Edit `.env` with the domain and a Let's Encrypt email, generate a secret key.
4. `docker-compose up -d` starts three containers: Caddy (TLS), SearXNG, Redis.
5. Tweak `settings.yml`: GET instead of POST (fixes back/refresh), instance name, metrics, strict safe search, DuckDuckGo autocomplete, enable or disable engines.
6. Use the instance in the browser; `/stats` shows engine health.

Its own stated limitations: the stock SearXNG UI is dated, it does not show how to set it as the browser's default search engine, a public instance can be abused or read by its operator, there is no personalisation beyond a cookie, and hosting at home exposes your home IP.

### 1.1a Every video step, reproduced

Checked against the video's full transcript, chapter by chapter.

| Video (chapter, time) | Where VeilSearch does it |
|---|---|
| Intro (0:00): Google and Microsoft profile you; incognito and DuckDuckGo aren't enough | No query logs, no analytics, no cookies sent to engines, opt-in history (section 3.4) |
| What is SearXNG (1:40): a metasearch engine querying Google, Bing, DuckDuckGo and more at once | SearXNG backend with Google, Bing, Brave, DuckDuckGo, Qwant, Yahoo and Wikipedia enabled and weighted |
| What you need (2:17): any machine with Docker, optional domain | `infra/selfhost/start.sh` runs on any Docker host (Linux, macOS, Windows, Raspberry Pi); a domain is optional |
| Why it's private (3:17): a random profile per search, no ads, results don't get your profile, engines see the server's IP | SearXNG does the first three; VeilSearch adds `no-referrer` links, proxied thumbnails, tracking-parameter removal and HMAC-hashed rate-limit ids |
| Public vs private instance (5:54): an instance owner could read logs | Caddy and SearXNG run without access logs; SearXNG is never public (shared-secret gate or no published port) |
| Build the server (7:00): Linode, Ubuntu, `apt update && apt upgrade` | `infra/searxng/setup.sh` (updates, firewall, automatic security updates); `docs/DEPLOYMENT.md` §1.1 |
| Install Docker and docker-compose (8:12) | `setup.sh` installs Docker and the Compose plugin |
| Domain A record (8:52) | `setup.sh` checks the A record points at the server before requesting certificates |
| Clone, edit `.env` with domain and Let's Encrypt email (9:25) | `setup.sh --domain --email` writes `.env`; no hand editing |
| Generate the secret key (10:52) | `setup.sh` / `start.sh` generate every secret with `openssl rand -hex 32` |
| `docker-compose up -d`, three containers: Caddy, SearXNG, Redis (11:05) | Caddy + SearXNG. Redis only backs SearXNG's public-instance limiter, which a private instance doesn't need |
| Test search, see the sources (12:08) | Results show the engines that found each result and which engines failed |
| Run it on your own computer at localhost (12:42) | `./start.sh` (localhost) or `./start.sh --lan` (whole home network) |
| Tear down with `docker-compose down` (13:23) | `./start.sh stop` / `destroy`; `docker compose down [-v]` documented |
| "Bringing it back up updates the containers" (13:42) | Corrected: `down`/`up` reuses cached images. `./start.sh update` and `setup.sh` pull the newest |
| `settings.yml`: POST breaks back/refresh, switch to GET (14:47) | `server.method: "GET"`; the app also uses `GET /search?q=` |
| Instance name, metrics (15:40) | `instance_name`, `enable_metrics: true` |
| Strict safe search for kids (15:54) | Per-user safe search plus an instance default: `./start.sh --safe-search strict` or `DEFAULT_SAFE_SEARCH=strict` |
| DuckDuckGo autocomplete (16:03) | `autocomplete: duckduckgo`, with keyboard-navigable suggestions in the app and the browser |
| 70+ engines to enable or disable (16:40) | `settings.yml` engines block; every user can turn engines off or reweight them in Settings |
| Tor and proxies (16:59) | Ready-to-uncomment `outgoing.proxies` / `using_tor_proxy` block; `DEPLOYMENT.md` §1.7 |
| Engine stats at `/stats` (17:14) | `/stats` behind the gate (§1.8) and the app's `/api/health` |
| "It's got an API" (17:22) | VeilSearch's own JSON API, `GET /api/search?q=` (ranked, deduplicated, rate-limited) |
| Share it with friends and family (17:47) | `--lan` for home, `--domain` for public HTTPS, optional accounts so each person keeps their own settings |
| Make it your browser's default (not shown in the video) | OpenSearch descriptor (works at any address) and the guide at `/privacy#default-search` |

### 1.2 How VeilSearch improves on it

| Area | Video (stock SearXNG) | VeilSearch |
|---|---|---|
| Interface | SearXNG's built-in theme | Modern Next.js UI: dark/light, keyboard shortcuts, mobile first, instant autocomplete, tabs for web/images/news/videos |
| Exposure | SearXNG is public on the internet | SearXNG is **private**: only the VeilSearch backend can query it (shared-secret header at Caddy). No open instance to abuse |
| Spam | No control | Built-in spam/SEO-farm blocklist plus per-user block, lower, raise and pin rules per domain |
| Ranking | SearXNG defaults | Per-user engine weights and domain rules applied on top of SearXNG's score, with de-duplication |
| AI | None | Opt-in AI summary of the top results with numbered citations, streamed, never stored |
| Accounts | Cookie only | Optional sign-in (GitHub/Google) to sync settings across devices, saved searches, opt-in history with auto-delete |
| Browser default | Not covered | OpenSearch descriptor, so "Add VeilSearch" appears in the browser and it can be the default engine; `!bangs` supported |
| Abuse | Public JSON API limited per IP | App-level rate limiting on hashed IPs; JSON API only reachable through the app |
| Images | Thumbnails load straight from third parties (leaks your IP) | Thumbnails go through SearXNG's signed image proxy |
| Ops | Manual `docker-compose` | Versioned compose file, health check endpoint, documented update and backup steps |

## 2. System overview

```
             Browser (you)
                 │  HTTPS
                 ▼
 ┌──────────────────────────────────┐        ┌───────────────────────────┐
 │  Vercel: Next.js app (VeilSearch)│        │  Neon Postgres            │
 │  - UI (App Router, RSC)          │◄──────►│  users, settings, rules,  │
 │  - /api/search, /api/suggest     │ Drizzle│  saved searches, history  │
 │  - /api/summarize (stream)       │        └───────────────────────────┘
 │  - /api/settings, /api/rules ... │        ┌───────────────────────────┐
 │  - Auth.js (GitHub, Google)      │◄──────►│  Upstash Redis            │
 └──────┬───────────────────┬───────┘        │  rate-limit counters only │
        │ HTTPS + secret    │ HTTPS          └───────────────────────────┘
        │ header            ▼
        │           Anthropic API (AI summaries; titles + snippets only)
        ▼
 ┌──────────────────────────────────┐
 │  VPS (Linode/any, Docker)        │
 │  Caddy :443  (TLS, header check) │
 │     └─► SearXNG :8080 (JSON API) │──► Google, Bing, DDG, Brave, Wikipedia, ...
 └──────────────────────────────────┘
```

### 2.1 Search request flow

1. Browser calls `GET /search?q=...` (server-rendered page) or `GET /api/search?q=...&page=...&category=...`.
2. Rate limiter checks `HMAC(ip, daily salt)` in Upstash (60 searches/min, 1,000/day per client). The raw IP is never stored.
3. App loads preferences: from the database if signed in, otherwise from the `vs_prefs` cookie (validated with Zod).
4. App calls `SEARXNG_URL/search?format=json&q=...&categories=...&pageno=...&safesearch=...&language=...` with header `X-VeilSearch-Key`, 6 s timeout.
5. Ranking pipeline (`lib/ranking`): normalise URLs, drop blocked domains (global list + user rules), merge duplicates, apply engine weights and domain multipliers, pin pinned domains, sort.
6. Response returns results, infobox, answers, suggestions, and unresponsive engines. No query is written anywhere unless the signed-in user has history on.
7. If the user clicks "Summarize" (or has auto-summary on), the browser calls `POST /api/summarize` with the query and the top 8 results; the answer streams back with `[1]`-style citations.

### 2.2 Privacy model

- **No query logs.** The app never logs queries, no log drains are configured, and SearXNG and Caddy run without access logs. Searches use `GET /search?q=` so URLs are shareable and back/refresh work (the same fix as the video); the hosting platform's own short-lived request logs can still include that URL, and the README and privacy page say so plainly. Anyone who wants zero third-party logs can use the all-on-VPS option in section 11.
- **Rate limiting** keys on `HMAC-SHA256(ip, salt rotated daily)`; counters expire within 24 h.
- **History** is off by default, opt-in per account, auto-deleted after 30 days (configurable 1 to 90), and can be wiped with one click.
- **AI summaries** send only the query and public result titles/snippets/URLs to Anthropic, with no user id. The feature is off until the user turns it on, and the UI says what is sent.
- **No third-party analytics, fonts or scripts.** Fonts are self-hosted via `next/font`. Strict Content-Security-Policy.
- **Outbound links** use `rel="noreferrer noopener"`; no click tracking redirects.

## 3. Components

### 3.1 SearXNG backend (VPS)

- Current upstream compose template from the SearXNG repo's `container/` directory (the old `searxng-docker` repo was archived in 2026), adapted into `infra/searxng/`.
- `settings.yml` highlights: `search.formats: [html, json]`, `server.method: GET`, `server.limiter: false` (the built-in limiter caps non-HTML formats at a few requests/hour per IP, which would break the app; our own limiter replaces it, and SearXNG is not public), `server.image_proxy: true`, `server.secret_key` from env, `general.enable_metrics: true`, `search.autocomplete: duckduckgo`, curated engine list with base `weight`s, `ui.query_in_title: false`.
- Caddy: TLS via Let's Encrypt. Requests to `/search`, `/autocompleter`, `/config`, `/stats` and `/healthz` must carry `X-VeilSearch-Key: <SEARXNG_SHARED_SECRET>` or get `404`. `/image_proxy` is public because SearXNG signs each URL with HMAC, so it cannot be used as an open proxy.
- Firewall: only 22 (SSH key only) and 443 open. Port 8080 is bound to the Docker network.

### 3.2 Next.js app (Vercel)

- Next.js App Router, TypeScript strict, Tailwind CSS, Lucide icons.
- Server components for the results page (fast first paint, works without JS); client components for autocomplete, settings, summaries.
- Validation with Zod at every API boundary.
- Drizzle ORM with node-postgres (`pg`). Works with Neon's pooled connection string and with any local or self-hosted Postgres, with no binary engine.
- Auth.js v5 with GitHub and Google OAuth, database sessions via `@auth/drizzle-adapter`. Accounts are optional: every search feature works signed out.
- Upstash Redis + `@upstash/ratelimit` for rate limits.

### 3.3 AI summaries

- `@anthropic-ai/sdk`, `client.messages.stream(...)` from a Node runtime route, streamed to the browser as text.
- Model from `ANTHROPIC_MODEL`, default `claude-opus-5-5` with `output_config.effort: "low"` to keep latency and cost down; `claude-haiku-5-5` is a cheaper option set by env if cost matters more than quality. Server-side refusal fallbacks enabled.
- Prompt: answer the query only from the supplied numbered results, cite with `[n]`, say so when results don't answer it, 120 words max. Result text is wrapped as untrusted data to blunt prompt injection from web pages.
- Output rendered as plain text with citation links built by the app (no HTML from the model).
- Limits: 20 summaries/hour per client, max 8 results, snippets trimmed to 400 chars each.

### 3.4 Ranking and spam blocking (`lib/ranking`)

For each result: `score = searxngScore × engineWeight(engines) × domainMultiplier(host)`

- `engineWeight` = mean of the user's weights (0 to 3, default 1) for the engines that returned the result.
- Domain rules match the registrable domain and its subdomains: `block` (removed), `lower` (×0.3), `raise` (×2), `pin` (always on top).
- Global blocklist: a curated list of SEO/content-farm and scraper domains in `data/blocklist.txt`, loaded at build time, user-overridable with `raise`.
- Duplicates (same normalised URL, tracking params like `utm_*` stripped) are merged, keeping all engine badges.

### 3.5 Motion system (frontend)

Aesthetic: **dark futuristic, sleek.** Near-black canvas (`#07080c`), a single violet-to-cyan accent gradient, glassy surfaces with 1 px hairline borders, a soft aurora glow behind the hero. Light theme available, dark is the default.

Libraries: **Framer Motion** (`motion/react`) for entrances, layout and shared-element transitions, springs; **Lenis** for inertia scrolling (disabled under reduced motion and on touch devices, where native scrolling is better).

Tokens (`src/lib/motion.ts`, the one place to tweak speeds):

| Token | Value | Use |
|---|---|---|
| `ease.out` | `cubic-bezier(0.22, 1, 0.36, 1)` | reveals, entrances |
| `ease.inOut` | `cubic-bezier(0.65, 0, 0.35, 1)` | view/page transitions |
| `ease.snap` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | small pops (CTA, badges) |
| `spring.ui` | stiffness 400, damping 32 | tab pill, toggles, menus |
| `spring.soft` | stiffness 160, damping 22, mass 0.8 | magnetic buttons, tilt |
| `dur.xs / sm / md / lg` | 0.15 / 0.25 / 0.45 / 0.7 s | hovers / UI / reveals / hero |
| `stagger` | 0.04 s (results), 0.08 s (hero) | children cascades |

Where each effect goes:

- **Hero (home):** headline mask reveal per line (clip-path), subtext fade-up, search box scale-in, CTA chips pop; whole sequence done by ~1.1 s. Aurora background drifts slowly and parallaxes with scroll.
- **Search box:** focus ring glow, animated placeholder cycling example queries, autocomplete dropdown that springs open with staggered rows.
- **Scroll:** Lenis smoothing; `whileInView` fade-up reveals with `once: true` on result cards and feature sections; top-of-page scroll progress bar on results; parallax depth on the home feature cards.
- **Buttons:** magnetic pull (springs back on leave), shine sweep on primary buttons.
- **Cards:** cursor-following spotlight border glow on result cards and feature cards; subtle 3D tilt on home feature cards only (results stay flat for readability); image scale inside overflow-hidden frames on the images tab.
- **Navigation:** category tabs with a sliding active pill (`layoutId`); settings tabs the same; mobile menu as a spring drawer.
- **Transitions:** home search box morphs into the results-page header (shared `layoutId`); results crossfade/slide between categories and pages (`AnimatePresence`, `mode="popLayout"`); domain-rule list items animate in/out with layout; settings drawer and modals scale+fade from their trigger; AI summary card expands with a layout animation while text streams.
- **Performance rules:** only `transform`, `opacity` and `clip-path` are animated; no blur animations on large areas (the aurora is a static blurred layer that only translates); `will-change` set only while animating.
- **Accessibility:** `prefers-reduced-motion` turns off Lenis, parallax, tilt, magnetic pull and the aurora drift, and replaces reveals with plain opacity fades (`MotionConfig reducedMotion="user"` plus checks in hooks). Every effect is decorative: content and focus order work with JS disabled.

## 4. File tree

```
veilsearch/
├── README.md
├── LICENSE
├── .env.example
├── .gitignore
├── docs/
│   ├── ARCHITECTURE.md          # this file
│   └── DEPLOYMENT.md            # VPS + Vercel + Neon step by step
├── infra/
│   └── searxng/
│       ├── docker-compose.yml   # caddy + searxng
│       ├── Caddyfile            # TLS + shared-secret gate
│       ├── .env.example         # SEARXNG_HOSTNAME, LETSENCRYPT_EMAIL, secrets
│       └── searxng/
│           └── settings.yml
├── data/
│   └── blocklist.txt            # global spam domains
├── drizzle/                     # generated SQL migrations
├── drizzle.config.ts
├── next.config.ts               # security headers, CSP
├── tailwind.config.ts
├── tsconfig.json
├── package.json
├── public/
│   ├── favicon.svg
│   └── robots.txt
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx                     # home: logo + search box
│   │   ├── search/page.tsx              # results (RSC)
│   │   ├── settings/page.tsx            # prefs, engines, domain rules
│   │   ├── saved/page.tsx               # saved searches (signed in)
│   │   ├── history/page.tsx             # history (signed in, opt-in)
│   │   ├── privacy/page.tsx             # plain-language privacy policy
│   │   ├── opensearch.xml/route.ts      # browser "add search engine"
│   │   └── api/
│   │       ├── auth/[...nextauth]/route.ts
│   │       ├── search/route.ts
│   │       ├── suggest/route.ts
│   │       ├── summarize/route.ts
│   │       ├── settings/route.ts
│   │       ├── rules/route.ts           # GET/POST
│   │       ├── rules/[id]/route.ts      # PATCH/DELETE
│   │       ├── engines/route.ts         # GET weights, PUT weights
│   │       ├── saved/route.ts
│   │       ├── saved/[id]/route.ts
│   │       ├── history/route.ts         # GET, DELETE (wipe all)
│   │       ├── cron/purge-history/route.ts  # Vercel Cron, secret-protected
│   │       └── health/route.ts
│   ├── components/
│   │   ├── search-box.tsx
│   │   ├── autocomplete.tsx
│   │   ├── category-tabs.tsx
│   │   ├── result-card.tsx
│   │   ├── result-actions.tsx   # block / lower / raise / pin this site
│   │   ├── image-grid.tsx
│   │   ├── infobox.tsx
│   │   ├── ai-summary.tsx
│   │   ├── pagination.tsx
│   │   ├── theme-toggle.tsx
│   │   ├── user-menu.tsx
│   │   └── settings/ (engine-weights.tsx, domain-rules.tsx, general-prefs.tsx)
│   ├── lib/
│   │   ├── env.ts               # Zod-validated env, fails fast
│   │   ├── searxng.ts           # typed client, timeout, errors
│   │   ├── ranking/
│   │   │   ├── index.ts
│   │   │   ├── normalize-url.ts
│   │   │   ├── domain-rules.ts
│   │   │   └── blocklist.ts
│   │   ├── prefs.ts             # cookie <-> DB preferences
│   │   ├── rate-limit.ts
│   │   ├── summarize.ts         # Anthropic client + prompt
│   │   ├── auth.ts              # Auth.js config
│   │   ├── motion.ts            # easing, spring and timing tokens
│   │   ├── validation.ts        # shared Zod schemas
│   │   └── db/
│   │       ├── index.ts
│   │       └── schema.ts
│   └── types/
│       └── search.ts
└── tests/
    ├── unit/ (ranking, normalize-url, prefs, validation)
    └── e2e/  (search flow, settings, auth-gated pages) — Playwright
```

## 5. Database schema (PostgreSQL, Drizzle)

Only signed-in users create rows. Signed-out use touches no table.

```sql
-- Auth.js tables (shape required by @auth/drizzle-adapter)
CREATE TABLE users (
  id              text PRIMARY KEY,               -- uuid
  name            text,
  email           text UNIQUE,
  email_verified  timestamptz,
  image           text,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE accounts (
  user_id             text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type                text NOT NULL,
  provider            text NOT NULL,
  provider_account_id text NOT NULL,
  refresh_token       text,
  access_token        text,
  expires_at          integer,
  token_type          text,
  scope               text,
  id_token            text,
  session_state       text,
  PRIMARY KEY (provider, provider_account_id)
);

CREATE TABLE sessions (
  session_token text PRIMARY KEY,
  user_id       text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires       timestamptz NOT NULL
);

CREATE TABLE verification_tokens (
  identifier text NOT NULL,
  token      text NOT NULL,
  expires    timestamptz NOT NULL,
  PRIMARY KEY (identifier, token)
);

-- VeilSearch tables
CREATE TYPE safe_search AS ENUM ('off', 'moderate', 'strict');
CREATE TYPE theme AS ENUM ('system', 'light', 'dark');
CREATE TYPE domain_action AS ENUM ('block', 'lower', 'raise', 'pin');

CREATE TABLE user_settings (
  user_id               text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  safe_search           safe_search NOT NULL DEFAULT 'moderate',
  language              text NOT NULL DEFAULT 'auto',      -- BCP 47 or 'auto'
  region                text NOT NULL DEFAULT 'all',
  theme                 theme NOT NULL DEFAULT 'system',
  results_per_page      smallint NOT NULL DEFAULT 10 CHECK (results_per_page BETWEEN 10 AND 50),
  open_in_new_tab       boolean NOT NULL DEFAULT false,
  ai_summary_enabled    boolean NOT NULL DEFAULT false,
  ai_summary_auto       boolean NOT NULL DEFAULT false,
  history_enabled       boolean NOT NULL DEFAULT false,
  history_retention_days smallint NOT NULL DEFAULT 30 CHECK (history_retention_days BETWEEN 1 AND 90),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE engine_weights (
  user_id  text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  engine   text NOT NULL,                        -- SearXNG engine name, e.g. 'google'
  weight   real NOT NULL DEFAULT 1 CHECK (weight BETWEEN 0 AND 3),  -- 0 = disabled
  PRIMARY KEY (user_id, engine)
);

CREATE TABLE domain_rules (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  domain      text NOT NULL,                     -- lowercased registrable domain
  action      domain_action NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, domain)
);

CREATE TABLE saved_searches (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  query       text NOT NULL CHECK (char_length(query) BETWEEN 1 AND 500),
  category    text NOT NULL DEFAULT 'general',
  label       text CHECK (char_length(label) <= 100),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, query, category)
);

CREATE TABLE search_history (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  query       text NOT NULL CHECK (char_length(query) BETWEEN 1 AND 500),
  category    text NOT NULL DEFAULT 'general',
  searched_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX search_history_user_time_idx ON search_history (user_id, searched_at DESC);
```

Deleting a user cascades to everything. History rows are written only when `history_enabled = true` and purged daily by `/api/cron/purge-history` per each user's retention.

Signed-out preferences live in a `vs_prefs` cookie (`HttpOnly`, `Secure`, `SameSite=Lax`, max 4 KB): safe search, language, theme, engine weights, up to 50 domain rules. On first sign-in the cookie is merged into the database.

## 6. API surface

| Method | Route | Auth | Purpose |
|---|---|---|---|
| GET | `/api/search?q&category&page&time_range` | optional | Ranked results |
| GET | `/api/suggest?q` | optional | Autocomplete (proxied SearXNG) |
| POST | `/api/summarize` | optional, rate-limited | Stream AI summary |
| GET/PUT | `/api/settings` | optional (cookie or DB) | Read/update preferences |
| GET/POST/DELETE | `/api/rules` (DELETE takes `?domain=`) | optional | Domain rules (POST upserts) |
| GET/PUT | `/api/engines` | optional | Available engines + weights |
| GET/POST, DELETE `/:id` | `/api/saved` | required | Saved searches |
| GET/DELETE | `/api/history` | required | List / wipe history |
| GET | `/api/cron/purge-history` | `CRON_SECRET` | Retention purge |
| GET | `/api/health` | none | App + SearXNG reachability |
| GET | `/opensearch.xml` | none | Browser search-engine integration |

All mutating routes check the session server-side, scope every query by `user_id`, validate bodies with Zod (strict objects, unknown keys rejected), require a same-origin `Origin` header and a JSON content type, and are rate-limited. Session and preference cookies are `HttpOnly` and `SameSite=Lax`.

## 7. Security review (design level)

- **SQL injection:** Drizzle parameterised queries only; no raw string SQL.
- **XSS:** React escaping; result titles/snippets rendered as text (SearXNG may return HTML in `content`, which is stripped to text server-side); URLs allowed only with `http:`/`https:`; a static CSP (`script-src 'self' 'unsafe-inline'`, needed for Next.js streaming and the theme script, with `frame-ancestors 'none'`, `object-src 'none'` and `base-uri 'self'`); AI output rendered as text with only `[n]` citations turned into links to the result URLs.
- **SSRF:** The app only talks to the fixed `SEARXNG_URL` and the Anthropic API; no user-supplied URL is fetched server-side. Image proxying is SearXNG's HMAC-signed proxy.
- **Exposed keys:** All secrets are server-only env vars validated in `lib/env.ts`; nothing secret uses the `NEXT_PUBLIC_` prefix; `.env` is git-ignored.
- **Abuse:** Rate limits on search, suggest and summarize; SearXNG unreachable without the shared secret; request size limits; `q` max 500 chars.
- **Prompt injection:** Result text is delimited as untrusted data; the model has no tools and its output is plain text.
- **Headers:** HSTS, `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `frame-ancestors 'none'`.
- **Dependencies:** lockfile committed, `npm audit` in CI, Dependabot on.

## 8. Environment variables

App (Vercel): `SEARXNG_URL`, `SEARXNG_SHARED_SECRET`, `DATABASE_URL`, `AUTH_SECRET`, `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `RATE_LIMIT_SALT`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` (optional), `CRON_SECRET`, `NEXT_PUBLIC_APP_URL`.

VPS (`infra/searxng/.env`): `SEARXNG_HOSTNAME`, `LETSENCRYPT_EMAIL`, `SEARXNG_SECRET`, `SEARXNG_SHARED_SECRET`.

## 9. Hosting and cost

| Piece | Where | Est. cost |
|---|---|---|
| SearXNG + Caddy | Linode Nanode 1 GB (or any 1 GB VPS) | ~$5/month |
| Next.js app | Vercel Hobby | free |
| Postgres | Neon free tier | free |
| Rate limiting | Upstash Redis free tier | free |
| AI summaries | Anthropic API, pay per use | cents/day at personal scale (low effort, short outputs) |
| Domain | any registrar | ~$10/year |

## 10. Build plan (vertical slices)

Each slice is committed and pushed separately, with test commands.

1. **Slice 0 – Scaffold:** Next.js + TS + Tailwind + Lucide, lint/format, env validation, security headers, CI (typecheck, lint, unit tests).
2. **Slice 1 – SearXNG backend:** `infra/searxng` compose, Caddyfile, settings.yml, `DEPLOYMENT.md`; verify with `curl` against the VPS.
3. **Slice 2 – Search core:** `lib/searxng.ts`, ranking pipeline + blocklist, `/api/search`, `/api/suggest`, rate limiting, unit tests.
4. **Slice 3 – Search UI:** home, results page, tabs, images, infobox, pagination, autocomplete, theme, OpenSearch.
5. **Slice 4 – Database + auth:** Drizzle schema + migrations on Neon, Auth.js (GitHub, Google), user menu.
6. **Slice 5 – Personalisation:** settings page, engine weights, domain rules (cookie + DB), result actions, cookie→DB merge.
7. **Slice 6 – Saved searches + history:** pages, APIs, opt-in toggle, purge cron.
8. **Slice 7 – AI summaries:** `/api/summarize` streaming, UI card with citations, limits.
9. **Slice 8 – Hardening + launch:** CSP review, e2e tests (Playwright), Lighthouse pass, production deploy on Vercel, README.

## 11. Decisions made (change any before approval)

- **Drizzle over Prisma:** lighter on serverless, no query-engine binary, SQL-like schema.
- **Auth.js over Clerk/Supabase:** free, self-owned data, no third party holding user identities.
- **Vercel + Neon + small VPS** rather than everything on the VPS: free app hosting and managed DB; the VPS only runs SearXNG. (Alternative: run the app on the same VPS with Docker to keep everything self-hosted; one compose file, slightly more ops.)
- **AI summaries opt-in and off by default**, since they send result text to a third party.
- **History off by default**, even for signed-in users.
