# VeilSearch

A private, self-hosted search engine that doesn't track you.

VeilSearch is inspired by NetworkChuck's "ditch Google!! (build your own PRIVATE search engine)" video, which runs SearXNG (an open-source metasearch engine) on a Linode server. VeilSearch aims to go further: a modern, fast interface on top of a SearXNG backend, with privacy as the default and nothing about your searches stored unless you choose to.

## Status

Planning. The architecture plan, file tree and database schema are being drafted for approval before any application code is written.

## Planned stack

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, Lucide icons
- **Backend:** Next.js API routes in front of a self-hosted SearXNG instance
- **Database:** PostgreSQL with Prisma or Drizzle (for optional user settings only)
- **Auth:** NextAuth.js, Clerk or Supabase Auth (optional accounts)
- **Hosting:** Docker on a VPS such as Linode

## Privacy principles

1. No search queries are logged or stored by default.
2. No third-party analytics, trackers or ads.
3. Results are fetched server-side, so upstream engines never see your IP address.
4. Accounts are optional and hold only the preferences you save.

## Getting started

Setup instructions will be added once the first slice is built. Copy `.env.example` to `.env` and fill in values when that time comes.

## License

[MIT](LICENSE)
