#!/usr/bin/env bash
# Push main to GitHub and rebuild production + test.
# A push to origin/main also deploys via GitHub Actions to both hosts.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PROD_HOST="${SOUL_PROD_VPS_HOST:-root@2.25.1.73}"
TEST_HOST="${SOUL_VPS_HOST:-root@178.72.168.156}"
KEY="${SOUL_VPS_KEY:-$HOME/.ssh/id_ed25519}"

if [[ -n "$(git status --porcelain)" ]]; then
  echo "Working tree is not clean. Commit or stash first." >&2
  exit 1
fi

branch="$(git rev-parse --abbrev-ref HEAD)"
if [[ "$branch" != "main" ]]; then
  echo "Deploy from main (now on $branch)." >&2
  exit 1
fi

git push origin main

deploy_one() {
  local host="$1"
  ssh -i "$KEY" -o IdentitiesOnly=yes "$host" bash -s <<'REMOTE'
set -euo pipefail
cd /root/soul-star
git -c safe.directory=/root/soul-star fetch origin
git -c safe.directory=/root/soul-star reset --hard origin/main
bash scripts/vps-build.sh
REMOTE
}

deploy_one "$PROD_HOST"
echo "deployed https://abbisoulid.com"

deploy_one "$TEST_HOST"
echo "deployed https://test.twinlabs.ru"
