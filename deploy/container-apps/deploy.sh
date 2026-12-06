#!/usr/bin/env bash
set -euo pipefail

: "${ACA_GROUP:?Set ACA_GROUP to the Container Apps resource group}"
: "${ACA_APP:?Set ACA_APP to the container app name}"
: "${ACA_LOCATION:?Set ACA_LOCATION to an Azure region, such as westeurope}"
: "${ACA_IMAGE:?Set ACA_IMAGE to the published Linux/amd64 image reference}"
: "${SQL_GROUP:?Set SQL_GROUP to the existing Azure SQL resource group}"
: "${SQL_SERVER:?Set SQL_SERVER to the SQL logical server name}"
: "${SQL_DATABASE:?Set SQL_DATABASE to the Azure SQL database name}"
: "${SQL_USER:?Set SQL_USER to the SQL login}"

if [[ ! $ACA_APP =~ ^[a-z][a-z0-9-]{0,30}[a-z0-9]$ || $ACA_APP == *--* ]]; then
  echo 'ACA_APP must be 2–32 lowercase letters, digits, or hyphens, starting with a letter and ending with a letter or digit. Double hyphens are invalid.' >&2
  exit 2
fi

registry_args=()
if [[ -n ${REGISTRY_SERVER:-}${REGISTRY_USER:-}${REGISTRY_PASSWORD:-} ]]; then
  : "${REGISTRY_SERVER:?Set REGISTRY_SERVER to the private registry hostname}"
  : "${REGISTRY_USER:?Set REGISTRY_USER to the private registry login}"
  : "${REGISTRY_PASSWORD:?Set REGISTRY_PASSWORD to the private registry password}"
  registry_args=(--registry-server "$REGISTRY_SERVER" --registry-username "$REGISTRY_USER" --registry-password "$REGISTRY_PASSWORD")
fi

az account show --only-show-errors --output none
free_tier=$(az sql db show --resource-group "$SQL_GROUP" --server "$SQL_SERVER" --name "$SQL_DATABASE" \
  --query "useFreeLimit == \`true\` && freeLimitExhaustionBehavior == 'AutoPause'" --output tsv)
if [[ ${free_tier,,} != true ]]; then
  echo 'The SQL database must report useFreeLimit=true and freeLimitExhaustionBehavior=AutoPause.' >&2
  exit 1
fi
sql_host=$(az sql server show --resource-group "$SQL_GROUP" --name "$SQL_SERVER" \
  --query fullyQualifiedDomainName --output tsv)
if [[ -z $sql_host || $sql_host == None ]]; then
  echo 'Azure did not return a SQL server hostname.' >&2
  exit 1
fi

az group create --name "$ACA_GROUP" --location "$ACA_LOCATION" --output none
app_id=$(az containerapp list --resource-group "$ACA_GROUP" --query "[?name=='$ACA_APP'].id | [0]" --output tsv)
if [[ $app_id == None ]]; then
  app_id=
fi
if [[ -z $app_id && -z ${SQL_PASSWORD:-} ]]; then
  read -rsp "Password for SQL login $SQL_USER: " SQL_PASSWORD
  printf '\n'
  : "${SQL_PASSWORD:?Enter the SQL password to initialize the app}"
fi

if [[ -n ${SQL_PASSWORD:-} ]]; then
  # Brace-quote ODBC values so existing passwords containing semicolons work.
  odbc_value() {
    local value=${1//\}/\}\}}
    printf '{%s}' "$value"
  }
  sql_connection="Driver={ODBC Driver 18 for SQL Server};Server=tcp:$sql_host,1433;Database=$(odbc_value "$SQL_DATABASE");Uid=$(odbc_value "$SQL_USER");Pwd=$(odbc_value "$SQL_PASSWORD");Encrypt=yes;TrustServerCertificate=no;"
  unset SQL_PASSWORD
fi

revision="rev-$(date -u +%y%m%d%H%M%S)-$RANDOM"
app_scope=(--resource-group "$ACA_GROUP" --name "$ACA_APP")
if [[ -z $app_id ]]; then
  environment="$ACA_APP-env"
  env_id=$(az containerapp env list --resource-group "$ACA_GROUP" \
    --query "[?name=='$environment'].id | [0]" --output tsv)
  if [[ -z $env_id || $env_id == None ]]; then
    az containerapp env create --resource-group "$ACA_GROUP" --name "$environment" --location "$ACA_LOCATION" \
      --enable-workload-profiles true --logs-destination none --output none
  fi
  az containerapp create "${app_scope[@]}" --environment "$environment" \
    --image "$ACA_IMAGE" --workload-profile-name Consumption --revisions-mode single --revision-suffix "$revision" \
    --ingress external --target-port 8000 --cpu 0.25 --memory 0.5Gi --min-replicas 0 --max-replicas 1 \
    --secrets "sql-connection=$sql_connection" --env-vars LABINVENTORY_SQL_CONNECTION_STRING=secretref:sql-connection \
    "${registry_args[@]}" --output none
else
  profile=$(az containerapp show "${app_scope[@]}" --query properties.workloadProfileName --output tsv)
  if [[ $profile != Consumption ]]; then
    echo 'The existing app does not use the Consumption workload profile.' >&2
    exit 1
  fi
  if (( ${#registry_args[@]} )); then
    az containerapp registry set "${app_scope[@]}" --server "$REGISTRY_SERVER" \
      --username "$REGISTRY_USER" --password "$REGISTRY_PASSWORD" --output none
  fi
  if [[ -n ${sql_connection:-} ]]; then
    az containerapp secret set "${app_scope[@]}" --secrets "sql-connection=$sql_connection" --output none
  fi
  az containerapp update "${app_scope[@]}" --image "$ACA_IMAGE" --revision-suffix "$revision" \
    --cpu 0.25 --memory 0.5Gi --min-replicas 0 --max-replicas 1 --output none
fi
unset sql_connection REGISTRY_PASSWORD

outbound_ips=$(az containerapp show "${app_scope[@]}" --query 'properties.outboundIpAddresses[]' --output tsv)
if [[ -z $outbound_ips || $outbound_ips == None ]]; then
  echo 'Azure did not return outbound addresses. Check that the container app was provisioned, then rerun this script.' >&2
  exit 1
fi
while IFS= read -r ip; do
  az sql server firewall-rule create --resource-group "$SQL_GROUP" --server "$SQL_SERVER" \
    --name "aca-$ACA_APP-${ip//./-}" --start-ip-address "$ip" --end-ip-address "$ip" --output none
done <<< "$outbound_ips"

fqdn=$(az containerapp show "${app_scope[@]}" --query properties.configuration.ingress.fqdn --output tsv)
if [[ -z $fqdn || $fqdn == None ]]; then
  echo 'Azure did not return the public app hostname.' >&2
  exit 1
fi

printf 'Application: https://%s\nWaiting for revision %s.\n' "$fqdn" "$revision"
for attempt in {1..18}; do
  ready_revision=$(az containerapp show "${app_scope[@]}" \
    --query properties.latestReadyRevisionName --output tsv)
  if [[ $ready_revision == *-"$revision" ]]; then
    break
  fi
  if (( attempt == 18 )); then
    echo 'The new revision did not become ready. Check the Container App system logs.' >&2
    exit 1
  fi
  sleep 10
done

printf 'Ready revision: %s\nChecking Azure SQL readiness. A cold start can take a few minutes.\n' "$ready_revision"
health=$(curl --fail-with-body --silent --show-error --retry 8 --retry-delay 12 --retry-max-time 180 \
  --max-time 50 "https://$fqdn/api/health") || {
    printf 'Health check failed. See the troubleshooting section in CONTAINER_APPS_DEPLOYMENT.md.\n%s\n' "$health" >&2
    exit 1
  }
printf '%s\n' "$health"
python3 -c 'import json, sys
data = json.load(sys.stdin)
if data.get("database") != "azure-sql" or data.get("status") != "ok":
    sys.exit("Expected the application to use Azure SQL.")' <<< "$health"
