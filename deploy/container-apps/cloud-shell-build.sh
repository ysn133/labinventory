#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 || $# -gt 2 || ! $1 =~ ^[a-z0-9][a-z0-9_-]*$ ]]; then
  echo "Usage: bash $0 DOCKER_HUB_USERNAME [CLOUD_BUILDER_NAME]" >&2
  exit 2
fi
account=$1
builder=${2:-default}
if [[ ! -f deploy/container-apps/Dockerfile || ! -f .dockerignore ]]; then
  echo 'Run this script from the extracted LabInventory source archive.' >&2
  exit 2
fi

build_dir=$(mktemp -d)
trap 'rm -r -- "$build_dir"' EXIT
docker_config="$build_dir/docker"
mkdir -p "$docker_config"
docker_cli=(docker --config "$docker_config")

buildx_version=$("${docker_cli[@]}" buildx version 2>/dev/null || true)
if [[ ! $buildx_version =~ v([0-9]+)\.([0-9]+) ]] ||
   (( BASH_REMATCH[1] == 0 && BASH_REMATCH[2] < 37 )); then
  if [[ $(uname -m) != x86_64 ]]; then
    echo 'Install Docker Buildx 0.37 or newer for this architecture before running the script.' >&2
    exit 1
  fi
  echo 'Installing the Docker Buildx CLI plugin in a temporary directory.' >&2
  curl -fsSL --retry 3 \
    'https://download.docker.com/linux/ubuntu/dists/noble/pool/stable/amd64/docker-buildx-plugin_0.39.1-1~ubuntu.24.04~noble_amd64.deb' \
    -o "$build_dir/buildx.deb"
  data_member=$(ar t "$build_dir/buildx.deb" | awk '/^data\.tar/ {print; exit}')
  ar p "$build_dir/buildx.deb" "$data_member" > "$build_dir/$data_member"
  mkdir -p "$build_dir/plugin" "$docker_config/cli-plugins"
  tar -xf "$build_dir/$data_member" -C "$build_dir/plugin"
  plugin=$(find "$build_dir/plugin" -type f -name docker-buildx -print -quit)
  install -m 755 "$plugin" "$docker_config/cli-plugins/docker-buildx"
  "${docker_cli[@]}" buildx version >&2
fi

if [[ -z ${DOCKERHUB_TOKEN:-} ]]; then
  read -rsp "Docker Hub read/write access token for $account: " DOCKERHUB_TOKEN
  printf '\n' >&2
fi
: "${DOCKERHUB_TOKEN:?Enter a Docker Hub access token}"
printf '%s' "$DOCKERHUB_TOKEN" | "${docker_cli[@]}" login --username "$account" --password-stdin >&2
unset DOCKERHUB_TOKEN

builder_alias=labinventory-cloud
"${docker_cli[@]}" buildx create --name "$builder_alias" --driver cloud "$account/$builder" >&2
"${docker_cli[@]}" buildx inspect --bootstrap "$builder_alias" >&2

repository="$account/labinventory"
tag="build-$(date -u +%Y%m%d%H%M%S)-$RANDOM"
"${docker_cli[@]}" buildx build --builder "$builder_alias" --platform linux/amd64 \
  --file deploy/container-apps/Dockerfile --provenance=false --push \
  --tag "docker.io/$repository:$tag" . >&2

# Verify that Container Apps can pull this image without registry credentials.
pull_token=$(curl -fsSL --retry 3 \
  "https://auth.docker.io/token?service=registry.docker.io&scope=repository:$repository:pull" |
  python3 -c 'import json, sys; print(json.load(sys.stdin)["token"])')
if ! manifest_headers=$(curl -fsSI --retry 3 \
  -H "Authorization: Bearer $pull_token" \
  -H 'Accept: application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.v2+json' \
  "https://registry-1.docker.io/v2/$repository/manifests/$tag"); then
  echo "The build pushed docker.io/$repository:$tag, but an anonymous pull check failed. Verify that the repository is public." >&2
  exit 1
fi
digest=$(printf '%s\n' "$manifest_headers" | awk 'tolower($1) == "docker-content-digest:" {sub(/\r$/, "", $2); print $2; exit}')
if [[ ! $digest =~ ^sha256:[a-f0-9]{64}$ ]]; then
  echo "Docker Hub did not return a valid image digest for docker.io/$repository:$tag." >&2
  exit 1
fi
printf 'docker.io/%s@%s\n' "$repository" "$digest"
