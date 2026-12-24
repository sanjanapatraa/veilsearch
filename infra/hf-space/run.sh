#!/bin/sh
# Starts SearXNG on 127.0.0.1:8080 and the VeilSearch app on $PORT, and stops the
# container if either one exits (so the host restarts it).
set -eu

rand() { head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n'; }
# Secrets: use the host's (e.g. Space secrets) or generate fresh ones per start.
export SEARXNG_SECRET="${SEARXNG_SECRET:-$(rand)}"
export SEARXNG_SHARED_SECRET="${SEARXNG_SHARED_SECRET:-$(rand)}"
export RATE_LIMIT_SALT="${RATE_LIMIT_SALT:-$(rand)}"
export SEARXNG_CONTACT_URL="${SEARXNG_CONTACT_URL:-https://github.com/sanjanapatraa/veilsearch}"

(cd /usr/local/searxng && exec ./entrypoint.sh) &
searxng_pid=$!

i=0
until node -e "fetch('http://127.0.0.1:8080/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" 2>/dev/null; do
  i=$((i + 1))
  if [ "$i" -gt 60 ] || ! kill -0 "$searxng_pid" 2>/dev/null; then
    echo "SearXNG did not start" >&2
    exit 1
  fi
  sleep 1
done
echo "SearXNG is up; starting VeilSearch on port ${PORT}"

node /app/server.js &
app_pid=$!

trap 'kill "$searxng_pid" "$app_pid" 2>/dev/null' TERM INT
while kill -0 "$searxng_pid" 2>/dev/null && kill -0 "$app_pid" 2>/dev/null; do
  sleep 2
done
echo "A process exited; stopping the container" >&2
kill "$searxng_pid" "$app_pid" 2>/dev/null || true
exit 1
