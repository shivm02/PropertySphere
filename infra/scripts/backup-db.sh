#!/usr/bin/env sh
set -eu
BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
FILE="${BACKUP_DIR}/propertysphere_${TIMESTAMP}.sql.gz"
mkdir -p "${BACKUP_DIR}"
docker exec ps-postgres pg_dump -U "${POSTGRES_USER:-ps_app}" "${POSTGRES_DB:-propertysphere}" | gzip > "${FILE}"
sha256sum "${FILE}" > "${FILE}.sha256"
echo "Backup created: ${FILE}"
