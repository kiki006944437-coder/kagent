#!/bin/bash
# Production entrypoint — runs DB migrations then starts server
# On first run, generates a random 32-char admin password and stores it in /data/admin_pwd.txt
set -euo pipefail

ADMIN_PWD_FILE="/data/admin_pwd.txt"

if [ "${ENVIRONMENT:-dev}" = "production" ] && [ ! -f "$ADMIN_PWD_FILE" ]; then
    echo "=== First run: generating admin password ==="
    ADMIN_PWD=$(python3 -c "import secrets; print(secrets.token_urlsafe(24))" | cut -c1-32)
    echo -n "$ADMIN_PWD" > "$ADMIN_PWD_FILE"
    chmod 600 "$ADMIN_PWD_FILE"
    echo "Admin password saved to $ADMIN_PWD_FILE"
fi

if [ "${ENVIRONMENT:-dev}" = "production" ] && [ -f "$ADMIN_PWD_FILE" ]; then
    export DEFAULT_ADMIN_PASSWORD
    DEFAULT_ADMIN_PASSWORD=$(cat "$ADMIN_PWD_FILE")
fi

echo "Running database migrations..."
cd /app
PYTHONPATH=src pdm run alembic upgrade head || echo "Migration skipped"

echo "Starting K-Agent server..."
exec pdm run uvicorn serv.app.main:app --host 0.0.0.0 --port 80
