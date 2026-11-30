#!/usr/bin/env sh
set -eu
[ -f .env ] || cp .env.example .env
docker compose up -d --build
echo "PropertySphere started: Web http://localhost:3013 | Swagger http://localhost:4013/docs | FastAPI http://localhost:8013/docs"
