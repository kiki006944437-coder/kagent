#!/bin/bash
# K-Agent — unified deployment script
set -euo pipefail

usage() {
    echo "Usage: $0 -env <dev1|dev2|dev3|stable|prod>"
    exit 1
}

ENV=""
while [[ $# -gt 0 ]]; do
    case "$1" in
        -env) ENV="$2"; shift 2 ;;
        *) usage ;;
    esac
done
[[ "$ENV" =~ ^(dev[123]|stable|prod)$ ]] || usage

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR/.."
IMAGE_TAG="kagent_${ENV}:latest"
CACHE_REF="ccr.ccs.tencentyun.com/kkkk-tcr/kagent-build-cache:${ENV}"

# ——— TCR login for build cache push/pull ———
login_tcr() {
    local SCRIPT="$HOME/.store/docker_tcr.sh"
    if [ -x "$SCRIPT" ]; then
        bash "$SCRIPT" login 2>/dev/null || true
    fi
}

# ——— dev1 / dev2 / dev3 ———
if [[ "$ENV" =~ ^dev[123]$ ]]; then
    N="${ENV:3}"
    BACKEND_PORT="801${N}"
    FRONTEND_PORT="518${N}"

    echo "=== Building ${ENV} image with registry cache ==="
    login_tcr

    docker buildx build \
        --cache-from "type=registry,ref=${CACHE_REF}" \
        --cache-to "type=registry,ref=${CACHE_REF},mode=max" \
        -t "${IMAGE_TAG}" \
        -f Dockerfile.dev \
        . \
        --load 2>&1 | tail -20

    echo ""
    echo "=== Deploying ${ENV} (backend=${BACKEND_PORT} frontend=${FRONTEND_PORT}) ==="
    DEV_NAME="${ENV}" \
    DEV_BACKEND_PORT="${BACKEND_PORT}" \
    DEV_FRONTEND_PORT="${FRONTEND_PORT}" \
        docker compose -p "${ENV}" -f docker-compose.dev.yml up -d dev

    echo ""
    echo "=== ${ENV} ready ==="
    echo "  Frontend : http://192.168.31.101:${FRONTEND_PORT}"
    echo "  Backend  : http://192.168.31.101:${BACKEND_PORT}/docs"
    echo "  Login    : admin / admin123"
fi

# ——— stable ———
if [ "$ENV" = "stable" ]; then
    echo "=== Deploying STABLE ==="
    git checkout master
    git pull origin master
    docker compose -f docker-compose.stable.yml up -d --build stable
    sleep 3
    echo "=== Health check ==="
    if curl -sf http://localhost:8002/api/health; then
        echo " OK"
    else
        echo " FAILED"
        exit 1
    fi
    echo ""
    echo "=== STABLE ready ==="
    echo "  URL      : http://192.168.31.101:8002"
    echo "  Login    : admin / admin123"
fi

# ——— prod ———
if [ "$ENV" = "prod" ]; then
    echo "=== Deploying PRODUCTION ==="
    docker compose -f docker-compose.production.yml up -d --build kagent
    sleep 3
    echo "=== Health check ==="
    if curl -sf http://localhost:80/api/health; then
        echo " OK"
    else
        echo " FAILED"
        exit 1
    fi
    echo ""
    echo "=== PRODUCTION ready ==="
    echo "  Admin password: cat /data/admin_pwd.txt"
fi
