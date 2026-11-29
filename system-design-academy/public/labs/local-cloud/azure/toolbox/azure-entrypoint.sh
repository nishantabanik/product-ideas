#!/bin/sh
set -eu

unset HTTP_PROXY HTTPS_PROXY ALL_PROXY http_proxy https_proxy all_proxy
endpoint=https://azure:4577
cert=$(mktemp)
trap 'rm -f "$cert"' EXIT
curl -fsS --connect-timeout 3 --max-time 5 --retry 5 --retry-connrefused \
  http://azure:4577/_floci/tls-cert -o "$cert"

# Trust this certificate only inside this disposable toolbox.
export SSL_CERT_FILE=/tmp/floci-trust.pem
cat /etc/ssl/certs/ca-certificates.crt "$cert" > "$SSL_CERT_FILE"
curl -fsS --max-time 5 "$endpoint/metadata/endpoints?api-version=2022-09-01" |
  jq -e --arg endpoint "$endpoint" '
    .name == "floci-az" and .resourceManager == $endpoint and
    .authentication.loginEndpoint == ($endpoint + "/") and
    .microsoftGraphResourceId == ($endpoint + "/")
  ' >/dev/null

# AzureRM 3.x parses the account from these standard Storage hosts. Only the
# fixed names in toolbox.yaml resolve to this local forwarding socket.
socat TCP-LISTEN:80,bind=127.0.0.1,reuseaddr,fork TCP:azure:4577 &

case "${1:-}" in
  terraform|curl) "$@" ;;
  *) echo 'Expected terraform or curl' >&2; exit 2 ;;
esac
