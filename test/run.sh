#!/bin/sh
# Runs both nodes in one version of n8n against the live gitdebt API. Needs Docker on Linux and a build.
# Usage: run.sh VERSION
set -eu
cd "$(dirname "$0")/.."
version=$1
folder=$(mktemp -d)
trap 'rm -rf "$folder"' EXIT
package=$folder/nodes/node_modules/n8n-nodes-gitdebt
mkdir -p "$package"
cp -r dist package.json "$package/"
echo '{"name":"installed-nodes","private":true,"dependencies":{"n8n-nodes-gitdebt":"*"}}' >"$folder/nodes/package.json"
cp test/workflow.json "$folder/"
chmod -R a+rwX "$folder"
n8n() {
  docker run --rm --network host -u "$(id -u):$(id -g)" -e HOME=/home/node -e N8N_DIAGNOSTICS_ENABLED=false \
    -e N8N_VERSION_NOTIFICATIONS_ENABLED=false -e N8N_RUNNERS_BROKER_PORT=5699 \
    -v "$folder:/home/node/.n8n" "docker.n8n.io/n8nio/n8n:$version" "$@"
}
n8n import:workflow --input=/home/node/.n8n/workflow.json >"$folder/import.txt" 2>&1 || { cat "$folder/import.txt"; exit 1; }
n8n execute --id=gitdebtTest --rawOutput >"$folder/result.txt"
node test/check.mjs "$folder/result.txt"
