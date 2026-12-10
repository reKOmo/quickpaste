#!/bin/bash
# Starts the production images with made-up settings and checks that they work together. There is no database or storage.
# Uses ports 80 and 443 and creates a test certificate, meant for a GitHub runner
set -euo pipefail
cd "$(dirname "$0")/.."

export WEB_DOMAIN_NAME=quickpaste.test
export POSTGRES_USER=test POSTGRES_PASSWORD=test POSTGRES_HOST=127.0.0.1 POSTGRES_PORT=5432
export AWS_ACCESS_KEY_ID=test AWS_SECRET_ACCESS_KEY=test S3_REGION=eu-north-1 S3_ENDPOINT=http://127.0.0.1:4566
export JWT_SECRET_KEY=test GITHUB_CLIENT_ID=test GITHUB_CLIENT_SECRET=test HELP_EMAIL=test@quickpaste.test

compose() { docker compose -f docker-compose.production.yaml "$@"; }
request() { curl -sk --max-time 10 --resolve "$WEB_DOMAIN_NAME:443:127.0.0.1" "$@"; }

finish() {
    status=$?
    [ $status -eq 0 ] || compose logs --tail 50
    compose down
    exit $status
}

certificates=/var/letsencrypt/certs/live/$WEB_DOMAIN_NAME
sudo mkdir -p "$certificates" /var/letsencrypt/challange
sudo openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj "/CN=$WEB_DOMAIN_NAME" \
    -keyout "$certificates/privkey.pem" -out "$certificates/fullchain.pem" 2> /dev/null

trap finish EXIT
# maintainer would ask for a real certificate
compose up -d --no-build api auth web gateway

echo "Waiting for the home page"
for _ in $(seq 30); do
    home=$(request "https://$WEB_DOMAIN_NAME/" || true)
    [[ $home == *"<title>Quickpaste</title>"* ]] && break
    sleep 1
done
[[ $home == *"<title>Quickpaste</title>"* ]] || { echo "Home page doesn't work"; exit 1; }

echo "Checking the api"
compose exec -T web wget -qO- http://api:3000/api/status

echo "Checking that the gateway asks auth"
code=$(request -o /dev/null -w '%{http_code}' "https://$WEB_DOMAIN_NAME/api/status")
[ "$code" = 401 ] || { echo "Expected 401 without a key, got $code"; exit 1; }

echo "Images work"
