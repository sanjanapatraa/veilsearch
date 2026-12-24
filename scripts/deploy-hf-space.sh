#!/usr/bin/env bash
# Deploys VeilSearch (app + private SearXNG in one container) to a free Hugging Face
# Docker Space, and waits until it is running.
#
#   HF_TOKEN=hf_xxx scripts/deploy-hf-space.sh [space-name] [--private] [--dry-run]
#
# HF_TOKEN needs "write" access (huggingface.co/settings/tokens). The token is sent
# only to huggingface.co, in an Authorization header, never in a URL or a file.
# Optional Space secrets (set in the Space's Settings, not here): ANTHROPIC_API_KEY,
# DEFAULT_SAFE_SEARCH, SEARXNG_SECRET, SEARXNG_SHARED_SECRET, RATE_LIMIT_SALT.
set -euo pipefail

NAME="veilsearch" PRIVATE=false DRY=0
for arg in "$@"; do
  case "$arg" in
    --private) PRIVATE=true ;;
    --dry-run) DRY=1 ;;
    -h|--help) sed -n '2,11p' "$0"; exit 0 ;;
    -*) echo "Unknown option: $arg" >&2; exit 2 ;;
    *) NAME="$arg" ;;
  esac
done
[[ "$NAME" =~ ^[A-Za-z0-9][A-Za-z0-9._-]{0,95}$ ]] || { echo "Invalid Space name: $NAME" >&2; exit 2; }

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
API="https://huggingface.co/api"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

say() { printf '\n\033[1;35m==>\033[0m %s\n' "$*"; }

# 1. Assemble the Space repository: the app source, with the one-container Dockerfile at the root.
say "Assembling the Space"
(cd "$ROOT" && git ls-files -z | grep -zvE '^(\.github/|docs/|tests/|infra/selfhost/|Dockerfile$|README\.md$)' | xargs -0 tar -cf -) | tar -xf - -C "$WORK"
cp "$ROOT/infra/hf-space/Dockerfile" "$WORK/Dockerfile"
cat > "$WORK/README.md" <<'EOF'
---
title: VeilSearch
emoji: 🔍
colorFrom: purple
colorTo: blue
sdk: docker
app_port: 7860
pinned: false
license: mit
short_description: Private metasearch. No tracking, no ads, spam filtered.
---

# VeilSearch

A private search engine: a modern interface on a private SearXNG backend, running together
in this one container. Queries are never logged, engines see this server instead of you,
and images load through a signed proxy.

Source: https://github.com/sanjanapatraa/veilsearch
EOF
echo "$(find "$WORK" -type f | wc -l) files"

if [[ $DRY -eq 1 ]]; then
  echo "Dry run: Space contents are in $WORK (deleted on exit)"; ls "$WORK"; exit 0
fi
# Pasted secrets often carry a trailing newline or spaces, which break HTTP headers.
HF_TOKEN="$(printf '%s' "${HF_TOKEN:-}" | tr -d '[:space:]')"
[[ -n "$HF_TOKEN" ]] || { echo "Set HF_TOKEN (a Hugging Face token with write access)." >&2; exit 2; }

auth=(-H "Authorization: Bearer $HF_TOKEN")
who="$(curl -sS -w '\n%{http_code}' "${auth[@]}" "$API/whoami-v2")"
code="${who##*$'\n'}"
[[ "$code" == 200 ]] || { echo "Hugging Face rejected the token (HTTP $code). Create a token with write access and save it again." >&2; exit 1; }
OWNER="$(printf '%s' "${who%$'\n'*}" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).name))')"
[[ -n "$OWNER" ]] || { echo "Could not read the Hugging Face username." >&2; exit 1; }
echo "Deploying as $OWNER"
SPACE="$OWNER/$NAME"

# 2. Create the Space if needed (409 = it already exists).
say "Creating Space $SPACE (if missing)"
code="$(curl -sS -o /dev/null -w '%{http_code}' "${auth[@]}" -H 'Content-Type: application/json' \
  -d "{\"type\":\"space\",\"name\":\"$NAME\",\"sdk\":\"docker\",\"private\":$PRIVATE}" "$API/repos/create")"
[[ "$code" == 200 || "$code" == 409 ]] || { echo "Creating the Space failed (HTTP $code)." >&2; exit 1; }

# 3. Push. The Space repo only ever holds deploy snapshots, so each deploy replaces it.
say "Uploading"
cd "$WORK"
git init -q -b main
git -c user.name="VeilSearch deploy" -c user.email="deploy@veilsearch.invalid" add -A
git -c user.name="VeilSearch deploy" -c user.email="deploy@veilsearch.invalid" commit -q -m "Deploy $(cd "$ROOT" && git rev-parse --short HEAD)"
# HTTP basic auth with the token as the password (Hugging Face's documented git login).
basic="$(printf '%s:%s' "$OWNER" "$HF_TOKEN" | base64 | tr -d '\n')"
git -c http.extraHeader="Authorization: Basic $basic" push -q --force "https://huggingface.co/spaces/$SPACE" main

# 4. Wait for the build and the health check.
say "Building on Hugging Face (usually 4 to 8 minutes)"
runtime() { curl -fsS "${auth[@]}" "$API/spaces/$SPACE/runtime" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const r=JSON.parse(s);console.log($1)})"; }
sleep 20 # let the new commit register before reading the stage
for _ in $(seq 1 90); do
  stage="$(runtime 'r.stage||""' || true)"
  case "$stage" in
    RUNNING) break ;;
    BUILD_ERROR|RUNTIME_ERROR|CONFIG_ERROR|NO_APP_FILE)
      echo "Space failed: $stage $(runtime 'r.errorMessage||""' || true)" >&2
      echo "Logs: https://huggingface.co/spaces/$SPACE?logs=build" >&2
      exit 1 ;;
  esac
  sleep 10
done
domain="$(runtime '(r.domains||[])[0]?.domain||""' || true)"
URL="https://${domain:-$(echo "$OWNER-$NAME" | tr '[:upper:]_.' '[:lower:]--').hf.space}"
echo "Stage: ${stage:-unknown}"
echo "Health: $(curl -fsS --max-time 20 "$URL/api/health" || echo 'not reachable yet')"
echo
echo "Live at: $URL"
echo "Space:   https://huggingface.co/spaces/$SPACE"
