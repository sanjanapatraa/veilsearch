# VeilSearch

A private search engine that doesn't track you.

VeilSearch is inspired by NetworkChuck's "ditch Google!! (build your own PRIVATE search engine)" video, which runs SearXNG (an open-source metasearch engine) on a Linode server. VeilSearch keeps that idea and builds a better product on top of it: a fast, animated interface, smarter ranking, spam blocking, optional accounts and cited AI summaries, all served from your own SearXNG backend.

## What it does

- **Metasearch, privately.** Google, Bing, Brave, DuckDuckGo, Qwant, Yahoo, Wikipedia and more are queried by your own SearXNG server, so engines see the server and never you.
- **Better ranking.** Results from all engines are deduplicated (tracking parameters removed), scored by agreement between engines, and weighted per engine (you can tune the weights).
- **Spam blocking.** A built-in blocklist drops content farms. You can block, lower, raise or pin any site from a result's menu.
- **AI summaries (optional).** A short overview of the top results with numbered citations, written by Claude. Off by default and opt-in per user.
- **Optional accounts.** Sign in with GitHub or Google to sync settings and site rules, save searches and keep history. History is off by default and auto-deleted after the retention period you choose.
- **Studio-grade UI.** Smooth scrolling, scroll reveals, view transitions, magnetic buttons, spotlight cards, light and dark themes, and full `prefers-reduced-motion` support.
- **Browser integration.** OpenSearch support lets you make VeilSearch your default search engine, with suggestions.

## Privacy model

1. No search queries are logged, and history is stored only if you turn it on.
2. No analytics, trackers or ads.
3. Engines never see your IP address. Images load through SearXNG's signed image proxy, and links use `no-referrer`.
4. Rate limits use a daily-rotating HMAC of the IP address, so the raw IP is never stored.
5. AI summaries send only the query and the public result titles, snippets and URLs. No user id, IP or cookies are sent.

## Architecture

```
Browser ──► Next.js app (Vercel) ──► SearXNG (your VPS, behind Caddy + shared secret) ──► search engines
                 │
                 ├── Postgres (Neon): accounts, settings, saved searches, opt-in history
                 ├── Upstash Redis: rate limits
                 └── Claude API: optional AI summaries
```

The full plan (privacy model, file tree, database schema, API, security review and motion system) is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Production setup is in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

**Stack:** Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, Motion, Lenis, Lucide, Drizzle ORM + PostgreSQL, Auth.js v5, Upstash, Anthropic SDK, Zod, Vitest, Playwright.

## Run it anywhere in one command

Like the video, VeilSearch runs on anything with Docker: a spare PC, a Raspberry Pi, a home server, your laptop or a $5 VPS. No Vercel and no domain needed.

```bash
git clone https://github.com/sanjanapatraa/veilsearch.git
cd veilsearch/infra/selfhost
./start.sh              # http://localhost:3000
./start.sh --lan        # share it with everyone on your home network
./start.sh --domain search.example.com --email you@example.com   # public HTTPS
./start.sh --safe-search strict   # family-friendly default
```

It generates the secrets, builds the app, starts a private SearXNG next to it and prints the address. `./start.sh stop`, `update`, `logs` and `destroy` cover the rest. Details are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#0-all-on-one-machine-home-server-raspberry-pi-laptop-or-vps).

Free hosting without a server: `HF_TOKEN=hf_xxx scripts/deploy-hf-space.sh` puts the whole thing on a Hugging Face Space ([details](docs/DEPLOYMENT.md#0b-free-hosting-a-hugging-face-space)).

How each step of the video maps to VeilSearch: [docs/ARCHITECTURE.md §1.1a](docs/ARCHITECTURE.md#11a-every-video-step-reproduced).

## JSON API

```bash
curl "http://localhost:3000/api/search?q=coffee&category=general&page=1"
```

It returns ranked, deduplicated, spam-filtered results with your settings applied. `category` is `general`, `images`, `news` or `videos`, and `time` is `day`, `week`, `month` or `year`. Suggestions are at `/api/suggest?q=`. Both are rate-limited per client.

## Developing locally

Requirements: Node.js 22, and Docker if you want a real SearXNG backend.

```bash
npm install
cp .env.example .env.local
```

Then pick a search backend:

```bash
# Real SearXNG in Docker (needs internet access for the engines)
cd infra/searxng && docker compose -f docker-compose.local.yml up -d && cd ../..

# or: offline mock backend with fixture results
npm run mock:searxng
```

Start the app:

```bash
npm run dev     # http://localhost:3000
```

Search works with only `SEARXNG_URL` set. The other features turn on when you configure them in `.env.local`:

| Feature | Variables |
|---|---|
| Accounts, saved searches, history | `DATABASE_URL`, `AUTH_SECRET`, `AUTH_GITHUB_*` and/or `AUTH_GOOGLE_*`, then `npm run db:migrate` |
| AI summaries | `ANTHROPIC_API_KEY` (optional `ANTHROPIC_MODEL`) |
| Shared rate limits | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` |
| Image proxy | `SEARXNG_SECRET` (same value as SearXNG's `secret_key`) |

## Testing

```bash
npm run lint         # ESLint
npm run typecheck    # Next.js route types + tsc
npm test             # unit tests (Vitest)
npm run test:e2e     # end-to-end tests (Playwright): builds the app and runs it against the mock backend
```

First time running e2e on a new machine: `npx playwright install chromium`.

CI runs all of these on every push (`.github/workflows/ci.yml`).

## Deploying on Vercel + a VPS

The alternative to the all-in-one setup above. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). In short:

1. Rent a small VPS (Linode, Hetzner or similar), point a domain at it, and run `sudo infra/searxng/setup.sh --domain ... --email ...`. It installs Docker, generates the secrets and starts SearXNG behind Caddy with automatic HTTPS.
2. Create a Neon Postgres database, an Upstash Redis database and GitHub/Google OAuth apps.
3. Import the repository into Vercel, set the environment variables from `.env.example`, and run `npm run db:migrate` once against Neon.

## License

[MIT](LICENSE)
