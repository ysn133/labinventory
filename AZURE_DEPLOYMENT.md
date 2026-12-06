# Deploy LabInventory to Azure

This walkthrough takes you from signing in to opening LabInventory at its public HTTPS address. It uses Azure Cloud Shell in your browser and the existing [labinventory.zip](labinventory.zip). The ZIP already includes the built frontend, so there is no software to install on your computer for this deployment.

Use **App Service Linux F1** and an **Azure SQL Database with the free tier and AutoPause**. AutoPause suspends database access when the monthly allowance is exhausted. The SQL free tier requires an eligible subscription. Azure for Students Starter is ineligible. [App Service pricing](https://azure.microsoft.com/en-us/pricing/details/app-service/linux/) · [Azure SQL free-tier FAQ](https://learn.microsoft.com/en-us/azure/azure-sql/database/free-tier-faq?view=azuresql)

## 1. Sign in and upload the app

1. Open the [Azure portal](https://portal.azure.com/) and sign in. Search for **Subscriptions** and confirm that you have an active subscription where you can create resources. If your subscription is missing, check which directory you selected under your account in the top-right corner.
2. Click the **Cloud Shell** icon (`>_`) in the portal toolbar and select **Bash**.
3. If prompted for storage, select **No storage account required**, choose your subscription, and click **Apply**. The shell is temporary. Its variables and uploaded files disappear when it closes, but resources you create persist. [Cloud Shell setup](https://learn.microsoft.com/en-us/azure/cloud-shell/get-started/ephemeral)
4. Run `cd ~` in Cloud Shell, then click **Manage files → Upload** in its toolbar. Select [labinventory.zip](labinventory.zip) from your project folder. Upload the archive itself. [Cloud Shell file uploads](https://learn.microsoft.com/en-us/azure/cloud-shell/use-the-shell-window)
5. Confirm that the file and subscription are correct.

~~~bash
ls -lh "$HOME/labinventory.zip"
az account show --query '{subscription:name,id:id,state:state}' -o table
~~~

Cloud Shell signs you in with your portal account. If the command shows a different subscription, copy the correct ID from **Subscriptions → your subscription → Overview** and replace the placeholder below.

~~~bash
az account set --subscription 'YOUR-SUBSCRIPTION-ID'
az account show --query '{subscription:name,id:id,state:state}' -o table
~~~

Run the next sections in the **same Bash session**. Work through one block at a time. If a command fails, fix it before moving on.

## 2. Create the free hosting plan and web app

List regions that support the Linux F1 plan. The example uses West Europe. If it is unavailable, choose a listed region that your subscription also supports for Azure SQL. [List App Service regions](https://learn.microsoft.com/en-us/cli/azure/appservice#az-appservice-list-locations)

~~~bash
az appservice list-locations --sku F1 --linux-workers-enabled -o table
~~~

If you chose a different region, replace `westeurope` on the first line with its Azure CLI location name. Then run the block once. It generates names with a random suffix. Save the three names printed on screen in case Cloud Shell disconnects.

~~~bash
region=westeurope
suffix="$(date +%y%m%d)-$RANDOM"
rg="labinventory-$suffix"
plan="labinventory-f1"
app="labinventory-$suffix"
sql_server="labinventory-sql-$suffix"
sql_db="labinventory"
sql_user="labinventoryadmin"

printf 'Resource group: %s\nWeb app: %s\nSQL server: %s\n' "$rg" "$app" "$sql_server"
~~~

A resource group is the container Azure uses to organize the resources for this project. Create it, the F1 plan, and the Python web app.

~~~bash
(
  set -e
  az group create --name "$rg" --location "$region" --output none
  az appservice plan create --resource-group "$rg" --name "$plan" \
    --location "$region" --sku F1 --is-linux --output none
  az webapp create --resource-group "$rg" --plan "$plan" --name "$app" \
    --runtime "PYTHON:3.12" --output none
  az webapp update --resource-group "$rg" --name "$app" --https-only true --output none
  az appservice plan show --resource-group "$rg" --name "$plan" --query sku.name -o tsv
)
~~~

The last line should show `F1`.

## 3. Create the free Azure SQL Database

Generate a password. The command stores it in the current shell without printing it. Step 5 uses the same password.

~~~bash
sql_password=$(python3 -c 'import secrets; print("Aa1!" + secrets.token_urlsafe(24))')
~~~

Create the SQL server and database. The command explicitly requests the free allowance and suspension when the monthly limit is reached. The next step adds rules for the web app to connect to the SQL server. [Microsoft’s free-tier CLI steps](https://learn.microsoft.com/en-us/azure/azure-sql/database/free-tier?view=azuresql#azure-cli)

~~~bash
(
  set -e
  az sql server create --resource-group "$rg" --name "$sql_server" \
    --location "$region" --admin-user "$sql_user" --admin-password "$sql_password" \
    --enable-public-network true --output none
  az sql db create --resource-group "$rg" --server "$sql_server" --name "$sql_db" \
    --edition GeneralPurpose --family Gen5 --capacity 2 --compute-model Serverless \
    --use-free-limit true --free-limit-exhaustion-behavior AutoPause \
    --max-size 32GB --backup-storage-redundancy Local --output none
  az sql db show --resource-group "$rg" --server "$sql_server" --name "$sql_db" \
    --query '{free:useFreeLimit,exhaustion:freeLimitExhaustionBehavior,status:status}' -o table
)
~~~

Continue when **Free** shows `True` and **Exhaustion** shows `AutoPause`. If Azure refuses the free offer, check subscription and region eligibility before retrying with the same free-tier flags.

## 4. Let the web app connect to SQL

App Service can connect from any of its listed outbound IP addresses. This block adds each one to the SQL firewall. [App Service outbound addresses](https://learn.microsoft.com/en-us/azure/app-service/overview-inbound-outbound-ips)

~~~bash
(
  set -e
  outbound_ips=$(az webapp show --resource-group "$rg" --name "$app" \
    --query possibleOutboundIpAddresses -o tsv)
  if [[ -z "$outbound_ips" || "$outbound_ips" == "None" ]]; then
    echo 'No addresses returned. Check the web app Properties page.'
    exit 1
  fi
  IFS=, read -r -a app_ips <<< "$outbound_ips"
  for ip in "${app_ips[@]}"; do
    az sql server firewall-rule create --resource-group "$rg" --server "$sql_server" \
      --name "app-${ip//./-}" --start-ip-address "$ip" --end-ip-address "$ip" --output none
  done
  az sql server firewall-rule list --resource-group "$rg" --server "$sql_server" \
    --query '[].{rule:name,ip:startIpAddress}' -o table
)
~~~

If Azure returns no addresses, open **App Services → your app → Properties** and look for **Additional Outbound IP Addresses**. Add each address under **SQL servers → your SQL server → Networking**, using the same address as the start and end IP for each rule.

## 5. Configure the app and deploy

This block saves the SQL connection in App Service, enables installation of the Python dependencies, and sets the command that starts LabInventory. The connection is configured to require encryption. [App Service Python configuration](https://learn.microsoft.com/en-us/azure/app-service/configure-language-python)

~~~bash
(
  set -e
  if [[ -z "$sql_password" ]]; then
    echo 'The SQL password variable is missing. See Resume after Cloud Shell disconnects.'
    exit 1
  fi
  az webapp config appsettings set --resource-group "$rg" --name "$app" --output none \
    --settings SCM_DO_BUILD_DURING_DEPLOYMENT=true \
    "LABINVENTORY_SQL_CONNECTION_STRING=Driver={ODBC Driver 18 for SQL Server};Server=tcp:$sql_server.database.windows.net,1433;Database=$sql_db;Uid=$sql_user;Pwd=$sql_password;Encrypt=yes;TrustServerCertificate=no;"
  az webapp config set --resource-group "$rg" --name "$app" --output none \
    --startup-file 'gunicorn --bind 0.0.0.0:8000 --workers 1 --threads 4 --timeout 90 app:app'
)
~~~

After the settings block succeeds, clear the password from the local shell and deploy the archive. Azure keeps the connection setting for future updates. Wait for the command to finish. [App Service ZIP deployment](https://learn.microsoft.com/en-us/azure/app-service/deploy-zip)

~~~bash
unset sql_password
az webapp deploy --resource-group "$rg" --name "$app" --src-path "$HOME/labinventory.zip" --type zip
~~~

## 6. Open the site and confirm the database connection

Run these commands to get the actual URL from Azure. The hostname can contain a suffix.

~~~bash
host=$(az webapp show --resource-group "$rg" --name "$app" --query defaultHostName -o tsv)
printf 'Application: https://%s\nDatabase check: https://%s/api/health\n' "$host" "$host"
curl --fail-with-body --retry 3 --retry-delay 10 --max-time 60 -sS "https://$host/api/health"
~~~

The database check should return `{"database":"azure-sql","status":"ok"}`. The order of the fields can vary. Open the **Application** URL in your browser. You should see LabInventory's French dashboard and sample equipment. This deployment is a shared workspace that visitors can edit, so use demo data.

## 7. Show that a redeploy preserves the equipment record

1. On the deployed site, open **Équipements → Ajouter un équipement** and create an item named `Test Azure - persistance`.
2. Change its status to **En maintenance**. On the equipment list, copy the ID shown under the item's name. Confirm that **Historique** shows both actions.
3. Redeploy the same ZIP to the same web app using the commands below. Keep the database and app settings in place.

~~~bash
az webapp deploy --resource-group "$rg" --name "$app" --src-path "$HOME/labinventory.zip" --type zip
curl --fail-with-body --retry 3 --retry-delay 10 --max-time 60 -sS "https://$host/api/health"
~~~

4. Open the website in a private browser window. In **Équipements**, enter the recorded ID or the exact item name in the search box. Verify that the item still has the same ID and status, and that **Historique** still shows both actions. Capture the Azure URL, the ID, and the status for your project demo.

If you change the code later, build a new ZIP locally with `bash scripts/package.sh` after installing the frontend dependencies as shown in the [project README](README.md). Upload the new ZIP and repeat the deployment command.

## If something goes wrong

| What you see | What to check |
| --- | --- |
| No subscription appears | Confirm your account and directory in the portal. You may need permission from the subscription administrator. |
| Cloud Shell asks to register `Microsoft.CloudShell` | Register the provider for the chosen subscription using the portal prompt, or ask the administrator to enable it. |
| `MissingSubscriptionRegistration` | In **Subscriptions → your subscription → Resource providers**, register the provider named in the error, such as `Microsoft.Web` or `Microsoft.Sql`. Retry the command once the provider is registered. |
| F1 unavailable or region disallowed | Check the region list in step 2 and your subscription policy. Keep the F1 SKU. |
| Free SQL offer unavailable | Check that the subscription is eligible and has a free-tier database slot available. |
| Deployment fails or the homepage returns an error | Open the web app's **Deployment Center → Logs**. Check the ZIP, Linux Python runtime, and settings from step 5. For startup errors, check the web app’s **Log stream**. |
| `/api/health` returns HTTP 503 | Wait briefly and retry. If it persists, check the SQL firewall IPs, the connection setting, and the SQL database's **Free amount remaining** metric. An idle database can take time to resume. |
| SQL still fails with the correct firewall and connection settings | Open the web app’s **SSH** console if available and run `odbcinst -q -d`. Confirm that `ODBC Driver 18 for SQL Server` is listed, as step 5 names that driver. [ODBC on App Service](https://learn.microsoft.com/en-us/sql/connect/python/mssql-django/deploy-azure-app-service?view=sql-server-ver17) |

### Resume after Cloud Shell disconnects

Open Cloud Shell in **Bash** again. Select the same subscription and upload the ZIP again if it is missing. Look up the existing resource names in the portal. Set these variables to those existing names so you can continue from the step that was interrupted.

~~~bash
region=westeurope  # Replace with the region you used for the resources.
plan=labinventory-f1
rg='YOUR-RESOURCE-GROUP'
app='YOUR-WEB-APP'
sql_server='YOUR-SQL-SERVER'
sql_db='labinventory'
sql_user='labinventoryadmin'
~~~

If the web app already exists, use the hostname command from step 6 before doing another health check. If the first command in step 5 saved the app settings but the startup command failed, rerun only the `az webapp config set` command from that step. If the settings were saved, Azure already has the SQL password. If you lost the shell after creating SQL but before saving the app settings, generate a new password with the first command in step 3 and update the existing server using the command below. Then continue with step 5.

~~~bash
az sql server update --resource-group "$rg" --name "$sql_server" \
  --admin-password "$sql_password" --output none
~~~
