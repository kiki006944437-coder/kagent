#!/bin/bash
# Production entrypoint — runs DB migrations then starts server
set -euo pipefail

echo "Running database migrations..."
cd /app
pdm run alembic upgrade head

echo "Starting FastAPI server..."
exec pdm run uvicorn backend.app.main:app --host 0.0.0.0 --port 80
