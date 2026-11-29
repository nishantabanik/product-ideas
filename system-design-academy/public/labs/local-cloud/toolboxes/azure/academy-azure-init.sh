#!/bin/bash
set -euo pipefail

endpoint="${FLOCI_AZ_ENDPOINT:-http://azure:4577}"
hostport="${endpoint#http://}"
hostport="${hostport#https://}"
hostport="${hostport%/}"
http_base="http://${hostport}"
https_base="https://${hostport}"
cert=/workspace/floci-az.crt
unset HTTP_PROXY HTTPS_PROXY ALL_PROXY http_proxy https_proxy all_proxy

for attempt in $(seq 1 30); do
  if curl -fsS --connect-timeout 2 "${http_base}/_floci/tls-cert" -o "$cert"; then break; fi
  if [ "$attempt" = 30 ]; then echo 'Floci Azure did not become ready.' >&2; exit 1; fi
  sleep 2
done

cat /etc/ssl/certs/ca-certificates.crt "$cert" > /workspace/floci-ca-bundle.pem
socat TCP-LISTEN:80,bind=127.0.0.1,reuseaddr,fork TCP:"${hostport}" &
socat TCP-LISTEN:443,bind=127.0.0.1,reuseaddr,fork TCP:"${hostport}" &

export REQUESTS_CA_BUNDLE=/workspace/floci-ca-bundle.pem
export SSL_CERT_FILE=/workspace/floci-ca-bundle.pem
export AZURE_CONFIG_DIR=/workspace/.azure
mkdir -p "$AZURE_CONFIG_DIR"

curl -fsS --cacert /workspace/floci-ca-bundle.pem \
  "${https_base}/metadata/endpoints?api-version=2022-09-01" |
  jq -e --arg endpoint "$https_base" '
    .name == "floci-az" and .resourceManager == $endpoint and
    .authentication.loginEndpoint == ($endpoint + "/") and
    .microsoftGraphResourceId == ($endpoint + "/")
  ' >/dev/null

az cloud register -n floci-local \
  --endpoint-resource-manager "${https_base}/" \
  --endpoint-active-directory "$https_base" \
  --endpoint-active-directory-resource-id "${https_base}/" \
  --endpoint-active-directory-graph-resource-id "${https_base}/" \
  --suffix-storage-endpoint core.windows.net 2>/dev/null || az cloud update -n floci-local \
  --endpoint-resource-manager "${https_base}/" \
  --endpoint-active-directory "$https_base" \
  --endpoint-active-directory-resource-id "${https_base}/" \
  --endpoint-active-directory-graph-resource-id "${https_base}/" \
  --suffix-storage-endpoint core.windows.net
az cloud set -n floci-local
az config set core.instance_discovery=false >/dev/null 2>&1 || true
az login --service-principal \
  -u "$AZURE_CLIENT_ID" \
  -p "$AZURE_CLIENT_SECRET" \
  --tenant "$AZURE_TENANT_ID" \
  --allow-no-subscriptions -o none

exec sleep infinity
