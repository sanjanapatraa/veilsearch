# VeilSearch app image (Next.js standalone server). Multi-arch: works on amd64 and
# arm64 (Raspberry Pi 4/5). Used by infra/selfhost/docker-compose.yml.
#
#   docker build -t veilsearch .

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Build-time placeholder only; the real backend URL is read at runtime.
RUN SEARXNG_URL=http://searxng:8080 NEXT_OUTPUT=standalone npm run build

# One-off database migrations (docker compose --profile accounts run --rm migrate).
FROM builder AS migrate
CMD ["npx", "drizzle-kit", "migrate"]

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -S -g 1001 veil && adduser -S -u 1001 -G veil veil
COPY --from=builder --chown=veil:veil /app/.next/standalone ./
COPY --from=builder --chown=veil:veil /app/.next/static ./.next/static
COPY --from=builder --chown=veil:veil /app/public ./public
USER veil
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["node", "server.js"]
