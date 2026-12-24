# VeilSearch in ONE container: private SearXNG (127.0.0.1:8080) + the app (port 7860).
# Built for Hugging Face Docker Spaces (one container, port 7860, runs as uid 1000),
# but works on any single-container host:  docker build -f infra/hf-space/Dockerfile .

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM deps AS builder
ENV NEXT_TELEMETRY_DISABLED=1
COPY . .
RUN SEARXNG_URL=http://127.0.0.1:8080 NEXT_OUTPUT=standalone npm run build

FROM docker.io/searxng/searxng:latest
# The SearXNG image is glibc-based; Node's official binary runs on it as is.
COPY --from=node:22-bookworm-slim /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY infra/searxng/core-config/settings.yml /etc/searxng/settings.yml
COPY infra/hf-space/run.sh /usr/local/bin/veilsearch-run
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=7860 \
    HOSTNAME=0.0.0.0 \
    SEARXNG_URL=http://127.0.0.1:8080 \
    IMAGE_PROXY_VIA_APP=true \
    GRANIAN_HOST=127.0.0.1 \
    GRANIAN_PORT=8080 \
    SEARXNG_BASE_URL=http://127.0.0.1:8080/
RUN chmod 755 /usr/local/bin/veilsearch-run && chown -R 1000:1000 /etc/searxng /var/cache/searxng /app
USER 1000
EXPOSE 7860
ENTRYPOINT ["/usr/local/bin/veilsearch-run"]
