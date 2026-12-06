# Run LabInventory on Azure Container Apps

This deployment runs the existing React and Flask app in one Linux container. **Azure Container Apps Consumption** hosts it, and Azure SQL stores the inventory. The existing [App Service F1 guide](AZURE_DEPLOYMENT.md), scripts, and [deployment ZIP](labinventory.zip) are still available for the F1 route.

The recommended path builds the image with GitHub Actions, publishes it to GitHub Container Registry (GHCR), and runs the Azure commands in Cloud Shell. This path uses a public container image and avoids creating an Azure Container Registry. If you prefer an Azure-only build and accept registry charges, use the alternative in step 1.

| Resource | What to expect |
| --- | --- |
| Container Apps environment and app | The script selects the Consumption workload profile, 0.25 vCPU, 0.5 GiB, and zero to one replica. The monthly free grant per subscription is 180,000 vCPU-seconds, 360,000 GiB-seconds, and 2 million requests. Usage beyond the grant can be billed. [Container Apps billing](https://learn.microsoft.com/azure/container-apps/billing) |
| Azure SQL Database | Reuse the existing free database, or create one with `AutoPause` at its monthly limit. The script checks both settings. [Azure SQL free tier](https://learn.microsoft.com/en-us/azure/azure-sql/database/free-tier?view=azuresql) |
| GHCR and GitHub Actions | GitHub currently lists GHCR image storage and bandwidth as free. Standard GitHub-hosted runners are free on public repositories. Private repositories have plan-dependent included minutes. [GHCR billing](https://docs.github.com/en/billing/concepts/product-billing/github-packages) · [GitHub-hosted runner pricing](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) |
| Optional Azure Container Registry | Basic is a paid registry. ACR Tasks builds and data transfers can add costs. Some subscriptions block ACR Tasks. [ACR pricing](https://azure.microsoft.com/en-us/pricing/details/container-registry/) |
| Logging and networking | The script creates the environment with log shipping disabled. It uses the default Azure hostname and platform networking without provisioning a Log Analytics workspace, Azure Files, NAT gateway, or private endpoint. Network transfer can carry charges. [Container Apps networking](https://learn.microsoft.com/en-us/azure/container-apps/networking) · [Azure bandwidth pricing](https://azure.microsoft.com/en-us/pricing/details/bandwidth/) |

Container Apps has its own subscription permissions, quotas, and regional availability. The App Service F1 quota is independent. Azure for Students Starter is ineligible for the SQL free offer. If a free SQL database exhausts its allowance with AutoPause, it stays inaccessible until the next calendar month. [Azure SQL free-tier FAQ](https://learn.microsoft.com/en-us/azure/azure-sql/database/free-tier-faq?view=azuresql)

The public site is a shared, editable demonstration workspace, so use sample data.

## 1. Build and publish the image

### Recommended approach with GitHub Actions and GHCR

1. Put the project source in your GitHub repository. Include the new `.github/workflows/labinventory-container-image.yml` and `deploy/container-apps/` files, plus the existing frontend and backend sources. Include the dotfiles, in particular `.dockerignore` and `frontend/.figma/make/site.json`. The [source bundle](labinventory-container-apps-src.tar.gz) contains the build inputs and workflow if you need a clean directory to upload or commit. Keep database files, credentials and `.env` files out of the repository.
2. On GitHub, open the repository’s **Actions** tab. Select **Build LabInventory container → Run workflow**. The workflow must be present on the default branch for manual runs. Once it succeeds, copy the image reference from the run summary. It looks like `ghcr.io/your-account/your-repo/labinventory:commit-sha`.
3. Under your GitHub account or organization’s **Packages**, open the published image’s **Package settings**. Change the package visibility to **Public** so Azure can pull it without registry credentials. Anyone with access to the public image can inspect the application files and bundled sample data. [Package visibility](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility)

If you are starting with an empty GitHub repository, create it on GitHub without a README, then run the following from a freshly extracted copy of the source bundle. Replace the repository URL. Sign in when Git requests authentication. [Authenticate Git to GitHub over HTTPS](https://docs.github.com/en/get-started/git-basics/about-remote-repositories#cloning-with-https-urls)

~~~bash
git init -b main
git add .
git commit -m "Add LabInventory container deployment"
git remote add origin 'https://github.com/YOUR-ACCOUNT/YOUR-REPO.git'
git push -u origin main
~~~

The workflow builds the frontend, installs the SQL Server driver in the image, then smoke-tests the page and SQLite API before pushing. It uses the GitHub workflow token for publication. Azure SQL credentials are supplied during Azure deployment.

### Optional Azure-only build with ACR

Follow the Cloud Shell upload and sign-in instructions in step 2 first. Set `ACA_GROUP` and `ACA_LOCATION` as shown there. Then run the block below in the extracted source directory. **This creates a paid Basic registry.** Use the GHCR route if your subscription blocks ACR Tasks. [Build an image with ACR Tasks](https://learn.microsoft.com/en-us/azure/container-registry/container-registry-tutorial-quick-task)

~~~bash
acr="labinv$(date +%s)$RANDOM"
tag="build-$(date -u +%Y%m%d%H%M%S)"
(
  set -e
  az group create -n "$ACA_GROUP" -l "$ACA_LOCATION" -o none
  az acr create -g "$ACA_GROUP" -n "$acr" --sku Basic --admin-enabled true -o none
  az acr build --registry "$acr" --platform linux/amd64 \
    --image "labinventory:$tag" --file deploy/container-apps/Dockerfile .
)
~~~

When the build succeeds, run this block in the same shell, then continue at step 3.

~~~bash
export REGISTRY_SERVER="$(az acr show -g "$ACA_GROUP" -n "$acr" --query loginServer -o tsv)"
export REGISTRY_USER="$(az acr credential show -g "$ACA_GROUP" -n "$acr" --query username -o tsv)"
export REGISTRY_PASSWORD="$(az acr credential show -g "$ACA_GROUP" -n "$acr" --query 'passwords[0].value' -o tsv)"
export ACA_IMAGE="$REGISTRY_SERVER/labinventory:$tag"
~~~

The deployment script stores the pull credentials in Container Apps. Clear the temporary variables with `unset REGISTRY_SERVER REGISTRY_USER REGISTRY_PASSWORD` after deployment. Later updates to an image in the same registry can reuse the saved credentials. Open the registry’s **Access keys** page to rotate them if needed.

## 2. Open Azure Cloud Shell

1. Sign in to the [Azure portal](https://portal.azure.com/) and open **Cloud Shell** using the toolbar. Choose **Bash** and **No storage account required** if prompted. Pick the correct subscription. If the portal asks you to register `Microsoft.CloudShell`, use **Subscriptions → your subscription → Resource providers** or ask the subscription administrator.
2. From Cloud Shell’s **Manage files → Upload** menu, upload [labinventory-container-apps-src.tar.gz](labinventory-container-apps-src.tar.gz). To regenerate it after code changes, run `bash deploy/container-apps/package.sh` from the project root before uploading.
3. Extract the bundle and confirm the subscription. Save the resource names you choose. Cloud Shell files and variables are temporary, while Azure resources persist. [Azure Cloud Shell ephemeral setup](https://learn.microsoft.com/en-us/azure/cloud-shell/get-started/ephemeral)

~~~bash
mkdir -p "$HOME/labinventory-aca"
tar -xzf "$HOME/labinventory-container-apps-src.tar.gz" -C "$HOME/labinventory-aca"
cd "$HOME/labinventory-aca"
az account show --query '{subscription:name,id:id}' -o table
~~~

If Azure shows the wrong subscription, run `az account set --subscription 'YOUR-SUBSCRIPTION-ID'` with the ID from **Subscriptions → Overview**. Register the Container Apps provider and add the CLI commands. If a command is blocked by your subscription’s policy, check with its administrator.

~~~bash
az provider register --namespace Microsoft.App --wait
az extension add --name containerapp --upgrade

# Choose a supported Azure region, then keep these names for future deploys.
export ACA_LOCATION=westeurope
export ACA_GROUP=labinventory-container-demo
export ACA_APP=labinventory-demo
~~~

For GHCR, set the image reference from the GitHub run summary. If you chose ACR, use the variables from step 1 instead.

~~~bash
export ACA_IMAGE='ghcr.io/YOUR-ACCOUNT/YOUR-REPO/labinventory:YOUR-COMMIT-SHA'
~~~

## 3. Point the container app at Azure SQL

If you already created an Azure SQL database while following the F1 guide, use that database’s resource group, logical server name, and SQL login. The logical server name is the part before `.database.windows.net`. Keep the SQL server’s public network access enabled so it can accept the allowlisted Container Apps egress IPs. The script adds narrowly scoped rules and leaves existing F1 firewall rules in place.

~~~bash
export SQL_GROUP='YOUR-SQL-RESOURCE-GROUP'
export SQL_SERVER='YOUR-EXISTING-SQL-SERVER'
export SQL_DATABASE=labinventory
export SQL_USER=labinventoryadmin
~~~

**If you have no SQL database**, run the following in Cloud Shell. The separate resource group keeps the database independent from the container app. The generated password stays in your shell for the first deploy.

~~~bash
export SQL_GROUP=labinventory-data
export SQL_SERVER="labinventory-sql-$(date +%s)-$RANDOM"
export SQL_DATABASE=labinventory
export SQL_USER=labinventoryadmin
export SQL_PASSWORD="$(python3 -c 'import secrets; print("Aa1!" + secrets.token_urlsafe(24))')"

(
  set -e
  az group create -n "$SQL_GROUP" -l "$ACA_LOCATION" -o none
  az sql server create -g "$SQL_GROUP" -n "$SQL_SERVER" -l "$ACA_LOCATION" \
    --admin-user "$SQL_USER" --admin-password "$SQL_PASSWORD" --enable-public-network true -o none
  az sql db create -g "$SQL_GROUP" -s "$SQL_SERVER" -n "$SQL_DATABASE" \
    --edition GeneralPurpose --family Gen5 --capacity 2 --compute-model Serverless \
    --use-free-limit true --free-limit-exhaustion-behavior AutoPause \
    --max-size 32GB --backup-storage-redundancy Local -o none
)
printf 'SQL resource group: %s\nSQL server: %s\n' "$SQL_GROUP" "$SQL_SERVER"
~~~

If Azure rejects the free offer, check eligibility and leave the free-tier flags in place. For either SQL setup, check that the output shows `True` and `AutoPause`.

~~~bash
az sql db show -g "$SQL_GROUP" -s "$SQL_SERVER" -n "$SQL_DATABASE" \
  --query '{free:useFreeLimit,exhaustion:freeLimitExhaustionBehavior}' -o table
~~~

## 4. Deploy and open LabInventory

From the extracted directory in Cloud Shell, run:

~~~bash
bash deploy/container-apps/deploy.sh
~~~

On first deployment, the script prompts for the existing SQL password if `SQL_PASSWORD` is absent. It creates the Consumption environment and app, stores the connection string as a Container Apps secret, and adds SQL firewall rules for the app’s published outbound addresses. It waits for the new revision and checks `/api/health`. [Container Apps environment and networking](https://learn.microsoft.com/en-us/azure/container-apps/networking) · [Container Apps revision behavior](https://learn.microsoft.com/en-us/azure/container-apps/revisions)

Open the printed **Application** URL. The health response must contain `"database":"azure-sql"` and `"status":"ok"`. A first visit can take longer because the app scales to zero and the database can pause between requests. Once deployment succeeds, clear the temporary shell copies of any passwords.

~~~bash
unset SQL_PASSWORD REGISTRY_SERVER REGISTRY_USER REGISTRY_PASSWORD
~~~

## 5. Verify persistence and redeploy

1. In **Équipements**, add an item with a recognizable name and set it to **En maintenance**. Copy its ID from the equipment list and check **Historique**.
2. Run the same deployment command again with the same resource variables. It creates a new revision even if you reuse the same image. If you changed the code, publish the new image and update `ACA_IMAGE` to the new tag or digest first.
3. Wait for the script to report a new ready revision and healthy Azure SQL. Open the same URL in a private window. Search for the recorded ID and confirm the equipment, status and history are still present.

~~~bash
bash deploy/container-apps/deploy.sh
~~~

If your Cloud Shell session expired, reopen it, select the same subscription, upload and extract the bundle again, and set the variables from steps 2 and 3 to the same values. The existing app keeps its SQL secret. For a new SQL server you created solely for this demo, you can reset its administrator password from the SQL server’s **Overview** if the shell closed before the first deploy. Reuse the existing server and database. If you reuse a database configured for F1, changing its login password can also affect any existing F1 connection settings. Omit `SQL_PASSWORD` on an ordinary redeploy. If you change SQL credentials intentionally, pass the new password through `SQL_PASSWORD` and redeploy to refresh the secret.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| App or environment creation denied | Check registration of `Microsoft.App`, your role and the subscription’s Container Apps quotas and regions. |
| Pull error or new revision never becomes ready | Check the exact image tag, GHCR package visibility or ACR credentials. Inspect Container Apps system and console logs with the commands below. |
| The web page appears but health returns 503 | Confirm SQL public network access is enabled for the allowlisted addresses, the SQL username and password are correct, and the free quota remains available. Allow time for a paused database to wake. If the app’s outbound addresses changed, rerun the deployment script to add the current ones. The ingress IP and the outbound IPs serve different purposes. |
| SQL networking policy requires private connectivity | This guide uses an IP firewall on the SQL public endpoint. A private network setup needs an approved networking design and may have additional costs. |
| Want to stop the demo | You can stop the Container App from its portal **Overview**. The independent SQL database remains. If you created an optional Basic registry, it can continue accruing charges while it exists. |

~~~bash
az containerapp logs show -g "$ACA_GROUP" -n "$ACA_APP" --type system --tail 50
az containerapp logs show -g "$ACA_GROUP" -n "$ACA_APP" --type console --tail 50
~~~

## Check the image locally with Docker

From the original project directory, run the commands below to exercise the image against SQLite. Run the build and test on a Linux/amd64 Docker engine or with cross-platform emulation enabled.

~~~bash
docker build --platform linux/amd64 -f deploy/container-apps/Dockerfile -t labinventory:local .
docker run --rm -p 127.0.0.1:8000:8000 labinventory:local
~~~

In a second terminal, run `curl -fsS http://127.0.0.1:8000/api/health`. It should show `"database":"sqlite"` and `"status":"ok"`. Use `Ctrl+C` to stop the local container. Azure uses SQL for persistent storage across revisions.
