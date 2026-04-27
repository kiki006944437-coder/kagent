#!/bin/bash
# Build dev image
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
IMAGE_TAG="${TAG:-stock-agent-dev:latest}"

echo "Building dev image: $IMAGE_TAG"
docker build -t "$IMAGE_TAG" -f "$PROJECT_ROOT/Dockerfile.dev" "$PROJECT_ROOT"
echo "Done: $IMAGE_TAG"
