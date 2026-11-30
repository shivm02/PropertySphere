#!/usr/bin/env sh
set -eu
docker exec ps-api npm test
docker exec ps-analytics pytest -v
docker exec ps-analytics python -m app.benchmark
curl -fsS http://localhost:4013/health
echo ""
