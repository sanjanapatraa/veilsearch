# Deploying VeilSearch

There are two ways to run VeilSearch:

- **A. All on one machine** (section 0): a spare PC, a Raspberry Pi, a home server, your laptop or one VPS. Docker only, no Vercel, no domain needed. This is the setup from the NetworkChuck video, with the VeilSearch app on top.
- **B. Split hosting** (sections 1 and 2): SearXNG behind Caddy on a small VPS (`infra/searxng/`), and the app on Vercel with Neon Postgres and Upstash Redis. Do the backend first, because the app needs its URL and secrets.

## 0. All on one machine (home server, Raspberry Pi, laptop or VPS)

Needs Docker with Compose v2 (Docker Desktop on Windows/macOS, `docker.io` + the compose plugin or get.docker.com on Linux, 64-bit Raspberry Pi OS on a Pi 4/5) and git.

```bash
git clone https://github.com/sanjanapatraa/veilsearch.git
cd veilsearch/infra/selfhost
./start.sh                       # http://localhost:3000, this computer only
```

`start.sh` generates the secrets into `.env` (mode 600), builds the app image, starts the app and a private SearXNG, waits until it's healthy and prints the address. SearXNG has no published port; only the app is reachable. Options are remembered in `.env`:

| Goal | Command |
|---|---|
| Use it from phones and laptops at home | `./start.sh --lan` (prints `http://<LAN-IP>:3000`) |
| Different port | `./start.sh --port 8888` |
| Public HTTPS on your domain (A record pointing at the machine, ports 80/443 open) | `./start.sh --domain search.example.com --email you@example.com` |
| Strict safe search by default (for kids) | `./start.sh --safe-search strict` |
| Accounts, saved searches and history (adds Postgres, runs migrations) | `./start.sh --accounts`, then add GitHub or Google OAuth keys to `.env` and run `./start.sh` again |
| AI summaries | add `ANTHROPIC_API_KEY=...` to `.env`, then `./start.sh` |

Day to day:

```bash
./start.sh logs      # follow logs
./start.sh stop      # stop everything, keep data (same as docker compose down)
./start.sh           # start again
./start.sh update    # newest SearXNG image + rebuild the app (run git pull first for app updates)
./start.sh destroy   # stop and delete all data volumes (asks first)
```

Note on updates: `docker compose down` then `up` does **not** download newer images by itself; `./start.sh update` (or `docker compose pull`) does.

Privacy note for home installs: engines see your home IP, as the video points out. Use a VPS, or route SearXNG through Tor or a proxy (section 1.7).

## 0b. Free hosting: a Hugging Face Space

The whole thing (app + private SearXNG) also runs in one container on a free Hugging Face Docker Space. It's public and Hugging Face hosts it, so it's a demo or convenience option rather than the most private one; free Spaces sleep after 48 hours without visitors.

1. Create a free account at huggingface.co and a token with **write** access (Settings > Access Tokens).
2. Deploy:

```bash
HF_TOKEN=hf_xxx scripts/deploy-hf-space.sh            # or: scripts/deploy-hf-space.sh my-search --private
```

It creates the Space, uploads the app with `infra/hf-space/Dockerfile`, waits for the build and prints the live URL (`https://<user>-veilsearch.hf.space`). Optional features go in the Space's Settings > Secrets: `ANTHROPIC_API_KEY`, `DEFAULT_SAFE_SEARCH`.

Automatic redeploys: add the token as an `HF_TOKEN` secret in the GitHub repository (Settings > Secrets and variables > Actions). Every push to `main` then redeploys (`.github/workflows/deploy-space.yml`).

## 1. Backend (SearXNG on a VPS)

Any 1 GB Linux VPS works (Linode Nanode, Hetzner CX22, DigitalOcean Basic). Ubuntu 24.04 LTS is assumed.

### Quick start: one command

On a fresh Ubuntu/Debian VPS whose DNS name already points at it:

```bash
git clone https://github.com/sanjanapatraa/veilsearch.git
cd veilsearch/infra/searxng
sudo ./setup.sh --domain search-backend.yourdomain.com --email you@yourdomain.com
```

It installs updates, the firewall and Docker, generates the secrets into `.env` (mode 600), starts Caddy + SearXNG, checks that the instance is hidden without the key and answers with it, and prints the three values to paste into Vercel. Re-running it is safe: existing secrets are kept. Sections 1.1 to 1.4 below are the same steps done by hand.

### 1.1 Server basics

```bash
# On your machine: create an SSH key if you don't have one
ssh-keygen -t ed25519

# Create the VPS with that key, then:
ssh root@<server-ip>

apt update && apt upgrade -y
adduser veil && usermod -aG sudo veil
rsync --archive --chown=veil:veil ~/.ssh /home/veil   # copy your key to the new user

# Key-only SSH, no root login
sed -i 's/^#\?PasswordAuthentication .*/PasswordAuthentication no/; s/^#\?PermitRootLogin .*/PermitRootLogin no/' /etc/ssh/sshd_config
systemctl restart ssh

# Firewall: SSH + HTTPS only
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw allow 443/udp && ufw --force enable

# Automatic security updates
apt install -y unattended-upgrades && dpkg-reconfigure -f noninteractive unattended-upgrades
```

### 1.2 DNS

Create an `A` record (and `AAAA` if you have IPv6) such as `search-backend.yourdomain.com` pointing at the server's IP.

### 1.3 Docker and SearXNG

```bash
ssh veil@<server-ip>
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker veil && newgrp docker

git clone https://github.com/sanjanapatraa/veilsearch.git
cd veilsearch/infra/searxng
cp .env.example .env
sed -i "s/^SEARXNG_SECRET=.*/SEARXNG_SECRET=$(openssl rand -hex 32)/" .env
sed -i "s/^SEARXNG_SHARED_SECRET=.*/SEARXNG_SHARED_SECRET=$(openssl rand -hex 32)/" .env
nano .env        # set SEARXNG_HOSTNAME and LETSENCRYPT_EMAIL
chmod 600 .env

docker compose up -d
docker compose ps
docker compose logs -f core   # Ctrl+C to stop following
```

### 1.4 Check it

```bash
source .env
# Without the key: 404 (the instance is hidden)
curl -s -o /dev/null -w "%{http_code}\n" "https://$SEARXNG_HOSTNAME/search?q=test&format=json"
# With the key: JSON results
curl -s -H "X-VeilSearch-Key: $SEARXNG_SHARED_SECRET" "https://$SEARXNG_HOSTNAME/search?q=test&format=json" | head -c 400
# Engine health
curl -s -H "X-VeilSearch-Key: $SEARXNG_SHARED_SECRET" "https://$SEARXNG_HOSTNAME/stats" -o /dev/null -w "%{http_code}\n"
```

Keep `SEARXNG_SECRET` and `SEARXNG_SHARED_SECRET`: the app needs both.

### 1.5 Updating

```bash
cd ~/veilsearch && git pull
cd infra/searxng && docker compose pull && docker compose up -d
docker image prune -f
```

Re-running `sudo ./setup.sh` also updates: it pulls the newest images and restarts.

### Tearing it down

```bash
cd ~/veilsearch/infra/searxng
docker compose down        # stop and remove the containers, keep certificates and caches
docker compose down -v     # also delete the volumes (certificates, caches)
```

### 1.6 Engines

VeilSearch enables Google, Bing, Brave, Qwant and Yahoo on top of SearXNG's defaults (DuckDuckGo, Wikipedia, Wikidata and many vertical engines). Upstream ships those five disabled because they sometimes rate-limit datacenter IPs; when one fails, SearXNG suspends it for a while and the others keep answering. Check `/stats` (with the shared-secret header) after a day of use, and set `disabled: true` in `core-config/settings.yml` for any engine that keeps failing, then run `docker compose restart core`.

### 1.7 Extra privacy: Tor or proxies

SearXNG can send every engine request through Tor or your own SOCKS5/HTTP proxies, so engines see neither you nor the server. The block is ready in `core-config/settings.yml` under `outgoing:` (commented out): point `proxies` at a Tor SOCKS proxy the container can reach, set `using_tor_proxy: true`, and restart. Answers get slower and some engines block Tor exit nodes, so watch `/stats` afterwards.

### 1.8 Engine stats

SearXNG's `/stats` page (enabled with `enable_metrics: true`) shows response times and errors per engine. It sits behind the shared-secret gate, so open it with the header:

```bash
curl -s -H "X-VeilSearch-Key: $SEARXNG_SHARED_SECRET" "https://$SEARXNG_HOSTNAME/stats" > stats.html && xdg-open stats.html
```

The app's `/api/health` reports whether the backend is reachable.

## 2. App (Vercel + Neon + Upstash)

### 2.1 Services

1. **Neon:** create a project, copy the pooled connection string as `DATABASE_URL`.
2. **Upstash:** create a Redis database (free tier), copy `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
3. **GitHub OAuth app** (github.com > Settings > Developer settings > OAuth Apps): homepage `https://<your-app-domain>`, callback `https://<your-app-domain>/api/auth/callback/github`.
4. **Google OAuth client** (console.cloud.google.com > APIs & Services > Credentials > OAuth client ID, type Web): redirect URI `https://<your-app-domain>/api/auth/callback/google`.
5. **Anthropic** (optional, for AI summaries): create an API key at platform.claude.com.

### 2.2 Vercel

1. Import `sanjanapatraa/veilsearch` at vercel.com/new. Framework: Next.js (auto-detected).
2. Add the environment variables from `.env.example` (Production and Preview):
   - `SEARXNG_URL=https://search-backend.yourdomain.com`
   - `SEARXNG_SHARED_SECRET`, `SEARXNG_SECRET` from the server's `.env`
   - `DATABASE_URL`, `AUTH_SECRET` (`npx auth secret`), `AUTH_GITHUB_ID/SECRET`, `AUTH_GOOGLE_ID/SECRET`
   - `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `RATE_LIMIT_SALT` (`openssl rand -hex 32`)
   - `ANTHROPIC_API_KEY` (optional), `CRON_SECRET` (`openssl rand -hex 32`)
   - `NEXT_PUBLIC_APP_URL=https://<your-app-domain>`
3. Deploy. Then run the database migrations once from your machine:

```bash
cp .env.example .env.local   # put the production DATABASE_URL in it
npm ci
npm run db:migrate
```

4. In Vercel > Settings > Logs, keep log drains off. The app never logs queries.

### 2.3 Make VeilSearch your browser's search engine

Open the site once. Then:

- **Chrome / Edge / Brave:** Settings > Search engine > Manage search engines > VeilSearch (auto-detected) > Make default. If it is missing, add it with URL `https://<your-app-domain>/search?q=%s`.
- **Firefox:** right-click the address bar > Add "VeilSearch", then Settings > Search > Default Search Engine.
- **Safari:** cannot add custom engines; use a Safari extension or a bookmark.

## 3. Local development

```bash
cd infra/searxng && docker compose -f docker-compose.local.yml up -d && cd ../..
cp .env.example .env.local     # SEARXNG_URL=http://localhost:8080 is already set
npm install
npm run dev                    # http://localhost:3000
```

No internet for the engines (offline, CI, sandbox)? Run the mock backend instead of Docker:

```bash
npm run mock:searxng           # serves fixture results on http://localhost:8080
```
