#!/usr/bin/env sh
set -eu
mkdir -p infra/nginx/certs
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout infra/nginx/certs/server.key \
  -out infra/nginx/certs/server.crt \
  -subj "/CN=propertysphere.local/O=PropertySphere Dev"
echo "Generated self-signed TLS certificate in infra/nginx/certs/"
