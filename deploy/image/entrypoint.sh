#!/bin/bash
# Production entrypoint — runs DB migrations then starts server
set -euo pipefail

echo "Running database migrations..."
cd /app
PYTHONPATH=src pdm run alembic upgrade head || echo "Migration skipped"

echo "Starting K-Agent server..."
exec pdm run uvicorn serv.app.main:app --host 0.0.0.0 --port 80
