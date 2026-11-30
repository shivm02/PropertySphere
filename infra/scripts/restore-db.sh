#!/usr/bin/env sh
set -eu
if [ $# -lt 1 ]; then
  echo "Usage: $0 <backup-file.sql.gz>"
  exit 1
fi
FILE="$1"
if [ -f "${FILE}.sha256" ]; then
  sha256sum -c "${FILE}.sha256"
fi
gunzip -c "${FILE}" | docker exec -i ps-postgres psql -U "${POSTGRES_USER:-ps_app}" -d "${POSTGRES_DB:-propertysphere}"
echo "Restore completed from ${FILE}"
