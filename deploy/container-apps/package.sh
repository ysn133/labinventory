#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."
bundle_dir=$(mktemp -d)
trap 'rm -r -- "$bundle_dir"' EXIT
tar -czf "$bundle_dir/labinventory-container-apps-src.tar.gz" \
  .dockerignore .github/workflows/labinventory-container-image.yml \
  app.py requirements.txt backend/database.py backend/seed.json \
  frontend/package.json frontend/pnpm-lock.yaml frontend/index.html frontend/tsconfig.json \
  frontend/vite.config.ts frontend/.figma/make/site.json frontend/src frontend/public \
  deploy/container-apps/Dockerfile deploy/container-apps/entrypoint.sh deploy/container-apps/deploy.sh
mv "$bundle_dir/labinventory-container-apps-src.tar.gz" labinventory-container-apps-src.tar.gz
printf 'Created %s/labinventory-container-apps-src.tar.gz\n' "$PWD"
