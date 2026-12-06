#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
if command -v pnpm >/dev/null; then
  package_manager=(pnpm)
else
  package_manager=(corepack pnpm)
fi

(
  cd frontend
  unset FIGMA_PUBLIC_URL
  "${package_manager[@]}" typecheck
  "${package_manager[@]}" build
)

package_dir=$(mktemp -d)
trap 'rm -r -- "$package_dir"' EXIT
zip -q -r "$package_dir/labinventory.zip" app.py requirements.txt backend/database.py backend/seed.json frontend/dist
mv -- "$package_dir/labinventory.zip" labinventory.zip
printf '%s\n' "Created $PWD/labinventory.zip"
