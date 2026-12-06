# LabInventory on Azure Container Apps without GitHub

Use the existing source archive, Docker Build Cloud, a public Docker Hub repository, and Azure Cloud Shell. The build runs on Docker’s remote builder. Azure only pulls the finished image. This avoids the Azure Container Registry Tasks operation that Free Trial subscriptions can block. Cloud Shell provides the Docker client without a local daemon. [Azure Cloud Shell Docker support](https://learn.microsoft.com/en-us/troubleshoot/azure/azure-container-registry/acr-authentication-errors) · [Azure Free Trial ACR Tasks restriction](https://learn.microsoft.com/en-us/answers/questions/2128948/issue-with-run-az-acr-build-registry-registryname)

## 1. Build and publish from Cloud Shell

In [Docker Hub](https://hub.docker.com/), create a **public** repository called `labinventory` and a **Read & Write** personal access token. In [Docker Build Cloud](https://app.docker.com/build/), activate the Personal account’s seven-day trial or use existing access, then create a builder named `default`. Docker lists the trial as optional and continued access as a paid subscription benefit. If the trial is unavailable, use the local build below with the same Docker Hub account. [Docker Build Cloud trial](https://docs.docker.com/build-cloud/) · [Docker token setup](https://docs.docker.com/build-cloud/ci/#creating-access-tokens)

Sign in to the [Azure portal](https://portal.azure.com/), open **Cloud Shell → Bash**, and choose **No storage account required** if prompted. Upload these two files to your Cloud Shell home folder using **Manage files → Upload**.

- [Existing LabInventory source archive](labinventory-container-apps-src.tar.gz)
- [Cloud Shell build script](deploy/container-apps/cloud-shell-build.sh)

Paste the following block with your Docker Hub username. The script prompts for the token without displaying it. If you named the builder something other than `default`, put its name after your username.

~~~bash
mkdir -p ~/labinventory-aca && tar -xzf ~/labinventory-container-apps-src.tar.gz -C ~/labinventory-aca
cd ~/labinventory-aca
ACA_IMAGE=$(bash ~/cloud-shell-build.sh YOUR_DOCKER_HUB_USERNAME) && export ACA_IMAGE
~~~

The script checks the remote builder, builds the existing Dockerfile for Linux/amd64, and verifies an anonymous Docker Hub manifest request. Then it sets `ACA_IMAGE` to the exact digest of the published image. The build and pull check run independently of your Azure subscription. If this block fails, resolve the Docker Hub or builder error before creating Azure resources. [Docker cloud builder setup](https://docs.docker.com/build-cloud/setup/) · [Docker Registry authentication](https://docs.docker.com/reference/api/registry/auth/)

## 2. Deploy the image to Azure

Confirm Cloud Shell is using the intended subscription. If it is wrong, run `az account set --subscription 'YOUR-SUBSCRIPTION-ID'`. Set the SQL values from your existing database. If you need one, follow [step 3 of the full guide](CONTAINER_APPS_DEPLOYMENT.md#3-point-the-container-app-at-azure-sql) to create it using the SQL free offer with `AutoPause`.

~~~bash
az account show --query '{subscription:name,state:state}' -o table
az provider register --namespace Microsoft.App --wait
az extension add --name containerapp --upgrade

export ACA_GROUP=labinventory-container-demo ACA_APP=labinventory-demo ACA_LOCATION=westeurope
export SQL_GROUP='YOUR_SQL_RESOURCE_GROUP' SQL_SERVER='YOUR_SQL_SERVER_NAME'
export SQL_DATABASE=labinventory SQL_USER=labinventoryadmin
bash deploy/container-apps/deploy.sh
~~~

Use the actual database name and SQL login if they differ. The script prompts for the SQL password on first deployment. It checks the SQL free offer, creates a Consumption app with zero to one replica, configures SQL access, and waits for the new revision. Open the printed HTTPS URL once the health check shows `"database":"azure-sql"` and `"status":"ok"`.

To demonstrate persistence, create an equipment record, set it to **En maintenance**, and record its ID. Rerun `bash deploy/container-apps/deploy.sh` with the same variables. The same record and status should appear after the new revision becomes ready.

## Fallback if Docker Build Cloud is unavailable

On a computer with Docker running, extract the same archive and sign into Docker Hub with the read/write token. Run the following in the extracted directory, replacing the username. Deploy the printed image from Cloud Shell in step 2 by setting `ACA_IMAGE` to that reference.

~~~bash
docker login -u YOUR_DOCKER_HUB_USERNAME
image=docker.io/YOUR_DOCKER_HUB_USERNAME/labinventory:demo
docker buildx build --platform linux/amd64 -f deploy/container-apps/Dockerfile --push -t "$image" .
printf '%s\n' "$image"
~~~

Neither build route creates an Azure registry or invokes ACR Tasks. Azure Container Apps can charge above its Consumption grant, and Docker Hub public pulls have rate limits. Your subscription still needs permission and available quota for Container Apps and an eligible SQL database. Only a successful deployment and Azure SQL health check in that subscription verifies those account-specific conditions. [Container Apps billing](https://learn.microsoft.com/en-us/azure/container-apps/billing) · [Docker Hub limits](https://docs.docker.com/docker-hub/usage/)

The [full Container Apps guide](CONTAINER_APPS_DEPLOYMENT.md) and [App Service F1 guide](AZURE_DEPLOYMENT.md) remain available.
