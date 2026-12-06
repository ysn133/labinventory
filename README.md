# LabInventory

LabInventory is a French-language laboratory inventory. The existing React interface and the Flask JSON API run from one App Service URL. Equipment, categories, maintenance, activity history and workspace settings live in Azure SQL Database. On a local machine, the same application uses a SQLite file.

## Run locally

Use Python 3.10 or newer, Node.js 22.12 or newer, and pnpm 10.34.3. Run the following from the project root. If `pnpm` is unavailable and Corepack is installed, use `corepack pnpm` in its place.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
(cd frontend && pnpm install --frozen-lockfile && pnpm build)
python -m flask --app app run --port 8000
```

Open `http://127.0.0.1:8000`. The first API request creates the schema, settings and demo records in `instance/labinventory.sqlite3`. Use `LABINVENTORY_SEED_DEMO=0` before first use to start with an empty inventory, then create a category before adding equipment. Set `LABINVENTORY_SQLITE_PATH` to use a different file. Subsequent application runs reuse the same file.

For frontend hot reload, keep Flask running on port 8000 and run `pnpm dev` from `frontend/` in a second terminal. Open `http://localhost:8443`. Vite proxies `/api` to Flask. Set `LABINVENTORY_API_URL` when Flask runs on a different port.

### Tests

```bash
python -m unittest discover -s tests -v
(cd frontend && pnpm typecheck)
bash scripts/package.sh
unzip -t labinventory.zip
```

The package script requires `zip` and uses the frontend dependencies installed above. It includes the built frontend and backend only. For the optional frontend integration smoke test, install jsdom in a temporary directory and run the smoke test:

```bash
test_tools=$(mktemp -d)
npm install --prefix "$test_tools" jsdom@29.1.1
NODE_PATH="$test_tools/node_modules" node tests/ui_smoke.cjs
``` Set `PYTHON` if your Python command differs from `python3`. The test uses the Flask test client to exercise the compiled UI against two extracted copies of the ZIP with one SQLite database.

## Deploy to Azure for free

Use a subscription eligible for the Azure SQL free tier and a region supporting Linux App Service F1. The free SQL database includes a monthly allowance of 100,000 vCore-seconds and up to 32 GB each of data and backup storage. Configure it to suspend access at the monthly limit to prevent overage charges. F1 provides up to 60 CPU minutes per day. Use the free default hostname and keep the plan on F1. [Azure SQL free tier](https://learn.microsoft.com/en-us/azure/azure-sql/database/free-tier?view=azuresql) · [App Service Linux pricing](https://azure.microsoft.com/en-us/pricing/details/app-service/linux/)

### 1. Create the app and database once

Run in Bash with a recent Azure CLI. Select your eligible subscription after signing in and choose unique values for the app and SQL server names. The two resources can use the same region if both free offerings are available there. If the selected region cannot provision F1, choose another supported region and retain the F1 SKU.

```bash
az login
az account set --subscription "<subscription name or ID>"
az appservice list-locations --sku F1 --linux-workers-enabled --output table

rg=labinventory-rg
region=westeurope
plan=labinventory-f1
app=labinventory-your-unique-name
sql_server=labinventory-sql-your-unique-name
sql_db=labinventory
sql_user=labinventoryadmin

az group create --name "$rg" --location "$region"
az appservice plan create --name "$plan" --resource-group "$rg" \
  --location "$region" --sku F1 --is-linux
az webapp create --name "$app" --resource-group "$rg" \
  --plan "$plan" --runtime "PYTHON:3.12"
az webapp update --name "$app" --resource-group "$rg" --https-only true --output none
```

Generate a SQL password and keep it in a password manager for administration. The command below leaves it in the current shell so it can be passed to both services.

```bash
sql_password=$(python3 -c 'import secrets; print("Aa1!" + secrets.token_urlsafe(24))')

az sql server create --name "$sql_server" --resource-group "$rg" \
  --location "$region" --admin-user "$sql_user" --admin-password "$sql_password"

az sql db create --name "$sql_db" --server "$sql_server" --resource-group "$rg" \
  --edition GeneralPurpose --family Gen5 --capacity 2 --compute-model Serverless \
  --use-free-limit true --free-limit-exhaustion-behavior AutoPause \
  --max-size 32GB --backup-storage-redundancy Local

az appservice plan show --name "$plan" --resource-group "$rg" --query sku.name --output tsv
az sql db show --name "$sql_db" --server "$sql_server" --resource-group "$rg" \
  --query '{status:status,free:useFreeLimit,exhaustion:freeLimitExhaustionBehavior}' --output table
```

Proceed when the hosting SKU is `F1` and SQL reports `free=true` and `exhaustion=AutoPause`. If SQL creation fails, check subscription and region eligibility before retrying with the same free-tier flags. The equivalent Portal flow is **Create SQL database → Apply offer → Auto-pause the database until next month**. Select locally redundant backups and a 32-GB maximum. [Microsoft’s free-tier CLI steps](https://learn.microsoft.com/en-us/azure/azure-sql/database/free-tier?view=azuresql#azure-cli)

### 2. Connect App Service to the database

Keep public network access enabled for selected networks on the SQL server. Add firewall rules for the app’s possible outbound addresses. This uses the existing App Service network without provisioning a private endpoint or NAT gateway. [App Service outbound addresses](https://learn.microsoft.com/en-us/azure/app-service/overview-inbound-outbound-ips)

```bash
outbound_ips=$(az webapp show --name "$app" --resource-group "$rg" \
  --query possibleOutboundIpAddresses --output tsv)
if [[ -n "$outbound_ips" && "$outbound_ips" != "None" ]]; then
  IFS=, read -ra app_ips <<< "$outbound_ips"
  for ip in "${app_ips[@]}"; do
    az sql server firewall-rule create --name "app-${ip//./-}" \
      --server "$sql_server" --resource-group "$rg" \
      --start-ip-address "$ip" --end-ip-address "$ip" --output none
  done
else
  echo 'No outbound IPs returned. Check App Service → Properties and add the listed IPs in SQL Server → Networking.'
fi
```

Configure the encrypted SQL connection and enable App Service’s Python dependency installation. Oryx installs `requirements.txt` from the ZIP root. The App Service Python runtime supplies Gunicorn and the ODBC system driver. The application creates its tables on the first successful API request. The SQL user in this example is the administrator of the dedicated demo server. The default deployment is a shared demo workspace, so anyone with access to the app can change the data. Use demonstration data or restrict access through App Service Networking.

```bash
az webapp config appsettings set --name "$app" --resource-group "$rg" --output none \
  --settings SCM_DO_BUILD_DURING_DEPLOYMENT=true \
  "LABINVENTORY_SQL_CONNECTION_STRING=Driver={ODBC Driver 18 for SQL Server};Server=tcp:$sql_server.database.windows.net,1433;Database=$sql_db;Uid=$sql_user;Pwd=$sql_password;Encrypt=yes;TrustServerCertificate=no;"

az webapp config set --name "$app" --resource-group "$rg" --output none \
  --startup-file 'gunicorn --bind 0.0.0.0:8000 --workers 1 --threads 4 --timeout 90 app:app'

unset sql_password
```

Set the optional App Service setting `LABINVENTORY_SEED_DEMO=0` before deployment if you want an empty database. [App Service Python configuration](https://learn.microsoft.com/en-us/azure/app-service/configure-language-python) · [SQL ODBC on App Service](https://learn.microsoft.com/en-us/sql/connect/python/mssql-django/deploy-azure-app-service?view=sql-server-ver17)

### 3. Deploy and verify persistence

With frontend dependencies installed, run the same command for the first deployment and every update. If you opened a new terminal, set `rg` and `app` to the values used in step 1.

```bash
bash scripts/deploy.sh "$rg" "$app"
host=$(az webapp show --name "$app" --resource-group "$rg" --query defaultHostName --output tsv)
curl -fsS "https://$host/api/health"
```

The health endpoint should return `{"database":"azure-sql","status":"ok"}`. A cold SQL database can take time to resume. If you get HTTP 503, wait briefly and retry. A persistent 503 calls for checking the SQL firewall and connection settings. A 5xx on the app homepage calls for checking **Deployment Center → Logs** and verifying the runtime, Oryx setting and startup command. Inspect **Free amount remaining** in the SQL database’s metrics if it stays unavailable. [Azure ZIP deployment](https://learn.microsoft.com/en-us/azure/app-service/deploy-zip) · [Azure SQL free-tier FAQ](https://learn.microsoft.com/en-us/azure/azure-sql/database/free-tier-faq?view=azuresql)

1. Open the app URL and add a category if the inventory starts empty. Add an equipment record with a distinctive name, then set its status to **En maintenance**. Record its ID and confirm that the history shows both actions.
2. Run the same deploy command again while keeping the App Service setting and SQL database in place.
3. Open the app in a fresh browser session. Search for the same ID and verify its name, status and history. The independently provisioned database stays in place when the ZIP and application process are replaced.

Activity dates and times are stored in UTC. Category deletion preserves existing equipment and its category label. Equipment deletion preserves its maintenance records and activity history.
