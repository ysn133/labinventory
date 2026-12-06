#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 2 ]]; then
  printf 'Usage: %s RESOURCE_GROUP APP_NAME\n' "$0" >&2
  exit 2
fi

cd "$(dirname "$0")/.."
group=$1
app=$2
plan_id=$(az webapp show --resource-group "$group" --name "$app" --query serverFarmId --output tsv)
sku=$(az appservice plan show --ids "$plan_id" --query sku.name --output tsv)
if [[ $sku != F1 ]]; then
  printf 'Expected an App Service Free (F1) plan, found %s.\n' "$sku" >&2
  exit 1
fi

bash scripts/package.sh
az webapp deploy --resource-group "$group" --name "$app" --src-path labinventory.zip --type zip
host=$(az webapp show --resource-group "$group" --name "$app" --query defaultHostName --output tsv)
printf 'Application: https://%s\nDatabase readiness: https://%s/api/health\n' "$host" "$host"
