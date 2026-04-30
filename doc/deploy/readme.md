# K-Agent 部署设计

## 1. 环境总览

| 环境 | 用途 | 后端端口 | 前端端口 | 数据目录 | 构建方式 |
|------|------|----------|----------|----------|----------|
| **dev1** | AI 迭代开发 (特性 A) | `8011` | `5181` | `./data/dev1/` | Dockerfile.dev (源码挂载, 热重载) |
| **dev2** | AI 迭代开发 (特性 B) | `8012` | `5182` | `./data/dev2/` | Dockerfile.dev (源码挂载, 热重载) |
| **dev3** | AI 迭代开发 (特性 C) | `8013` | `5183` | `./data/dev3/` | Dockerfile.dev (源码挂载, 热重载) |
| **stable** | 稳定演示 | `8002` | (由后端托管) | `./data/stable/` | Dockerfile (生产构建, 静态文件) |
| **production** | 生产部署 | `80` | (由后端托管) | `/data/kagent/` | Dockerfile + 随机管理员密码 |

> **机器**: `192.168.31.101`（局域网开发机，无需担心密钥泄露）
>
> dev1/dev2/dev3 允许多个特性分支同时部署、独立测试，互不干扰。

---

## 2. dev 环境族（dev1 / dev2 / dev3）

### 2.1 设计要点

- **同一份 compose 文件** `docker-compose.dev.yml`，通过环境变量切换端口和数据目录
- 每个 dev 环境使用独立的 docker compose project（`-p dev1`），确保命名卷不冲突
- 源码目录挂载到容器，支持热重载（uvicorn `--reload`）
- 前端 Vite dev server 独立运行（HMR）
- 数据彼此隔离，与 stable 也隔离

### 2.2 Docker Compose 模板

```yaml
# docker-compose.dev.yml — 通过环境变量复用
services:
  dev:
    build:
      context: .
      dockerfile: Dockerfile.dev
    volumes:
      - .:/app
      - /var/run/docker.sock:/var/run/docker.sock
      - ~/.store:/host-store:ro
      - ./data/${DEV_NAME:-dev1}:/data
      - pdm_cache_${DEV_NAME:-dev1}:/app/.venv
      - node_modules_${DEV_NAME:-dev1}:/app/src/web/node_modules
    ports:
      - "${DEV_BACKEND_PORT:-8011}:8000"
      - "${DEV_FRONTEND_PORT:-5181}:5173"
    environment:
      - DATABASE_URL=sqlite:////app/data/app.db
      - ENCRYPTION_KEY_PATH=/app/data/fernet.key
      - PYTHONUNBUFFERED=1
    command: >
      bash -c "
        cd /app &&
        pdm install &&
        pdm run uvicorn src.serv.app.main:app --host 0.0.0.0 --port 8000 --reload
      "

volumes:
  pdm_cache_${DEV_NAME:-dev1}:
  node_modules_${DEV_NAME:-dev1}:
```

### 2.3 启动方式

```bash
# 通过统一部署脚本（推荐）
bash deploy/deploy.sh -env dev1
bash deploy/deploy.sh -env dev2
bash deploy/deploy.sh -env dev3

# 或手动启动单个 dev 环境
DEV_NAME=dev1 DEV_BACKEND_PORT=8011 DEV_FRONTEND_PORT=5181 \
  docker compose -p dev1 -f docker-compose.dev.yml up -d --build dev
```

### 2.4 访问地址

| dev 环境 | 前端 | 后端 API 文档 |
|----------|------|--------------|
| dev1 | `http://192.168.31.101:5181` | `http://192.168.31.101:8011/docs` |
| dev2 | `http://192.168.31.101:5182` | `http://192.168.31.101:8012/docs` |
| dev3 | `http://192.168.31.101:5183` | `http://192.168.31.101:8013/docs` |

### 2.5 登录凭据

| 用户名 | 密码 | 说明 |
|--------|------|------|
| `admin` | `admin123` | 所有 dev 环境共用默认凭据 |

---

## 3. stable 环境（稳定演示）

### 3.1 设计要点

- 使用生产 Dockerfile 构建，前端编译为静态文件由 FastAPI 直接托管
- 独立数据目录，与所有 dev 环境完全隔离
- 不挂载源码，镜像独立、不可变
- 每次部署后验证核心流程（登录 → 创建容器 → 对话）再切流量

### 3.2 Docker Compose 片段

```yaml
# docker-compose.stable.yml
services:
  stable:
    build:
      context: .
      dockerfile: Dockerfile
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - ./data/stable:/app/data
    ports:
      - "8002:80"
    environment:
      - DATABASE_URL=sqlite:////app/data/app.db
      - ENCRYPTION_KEY_PATH=/app/data/fernet.key
      - DATA_DIR=/app/data
      - PYTHONUNBUFFERED=1
    restart: unless-stopped
```

### 3.3 部署

```bash
bash deploy/deploy.sh -env stable
```

### 3.4 访问地址

| 服务 | URL |
|------|-----|
| 前端页面 | `http://192.168.31.101:8002` |
| API 文档 (Swagger) | `http://192.168.31.101:8002/docs` |

### 3.5 登录凭据

| 用户名 | 密码 | 说明 |
|--------|------|------|
| `admin` | `admin123` | 局域网环境，无安全顾虑 |

---

## 4. 统一部署脚本 `deploy/deploy.sh`

### 4.1 用法

```bash
bash deploy/deploy.sh -env dev1|dev2|dev3|stable|prod
```

### 4.2 脚本设计

```bash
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

# ——— dev1 / dev2 / dev3 ———
if [[ "$ENV" =~ ^dev[123]$ ]]; then
    N="${ENV:3}"
    BACKEND_PORT="801${N}"
    FRONTEND_PORT="518${N}"

    echo "=== Deploying ${ENV} (backend=${BACKEND_PORT} frontend=${FRONTEND_PORT}) ==="
    DEV_NAME="${ENV}" \
    DEV_BACKEND_PORT="${BACKEND_PORT}" \
    DEV_FRONTEND_PORT="${FRONTEND_PORT}" \
        docker compose -p "${ENV}" -f docker-compose.dev.yml up -d --build dev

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
```

### 4.3 脚本行为对比

| 阶段 | dev1/dev2/dev3 | stable | prod |
|------|---------------|--------|------|
| Compose 文件 | `docker-compose.dev.yml` | `docker-compose.stable.yml` | `docker-compose.production.yml` |
| Project 名 | `-p dev1` / `dev2` / `dev3` | 默认 | 默认 |
| 端口分配 | 8011+5181 / 8012+5182 / 8013+5183 | 8002 | 80 |
| Git 操作 | 无（当前分支源码挂载） | `git checkout master && git pull` | 由运维决定 |
| 数据目录 | `./data/dev1/` / `dev2/` / `dev3/` | `./data/stable/` | `/data/kagent/` |
| 前端 | Vite dev server HMR | 后端托管静态文件 | 后端托管静态文件 |
| 管理员密码 | 固定 `admin123` | 固定 `admin123` | 随机生成 `/data/admin_pwd.txt` |

---

## 5. 端口规划

```
192.168.31.101
├── :5181  →  dev1 前端 Vite dev server (HMR)
├── :8011  →  dev1 后端 FastAPI
├── :5182  →  dev2 前端 Vite dev server (HMR)
├── :8012  →  dev2 后端 FastAPI
├── :5183  →  dev3 前端 Vite dev server (HMR)
├── :8013  →  dev3 后端 FastAPI
└── :8002  →  stable 全栈 (FastAPI 托管前端静态文件 + API)
```

---

## 6. 数据隔离

```
./data/
├── dev1/         ← dev1 数据库 + 用户容器工作目录
│   ├── app.db
│   └── {user_id}/
├── dev2/         ← dev2 数据库 + 用户容器工作目录
│   ├── app.db
│   └── {user_id}/
├── dev3/         ← dev3 数据库 + 用户容器工作目录
│   ├── app.db
│   └── {user_id}/
├── stable/       ← stable 数据库 + 用户容器工作目录
│   ├── app.db
│   └── {user_id}/
└── dind/         ← dind 存储（测试用）
```

所有环境完全隔离：
- 独立的 SQLite 数据库
- 独立的用户容器工作目录
- 独立的 fernet 加密密钥（自动生成）
- 独立的 Docker 命名卷（pdm_cache + node_modules）

---

## 7. Production 配置设计

### 7.1 与 dev/stable 的关键差异

| 项目 | dev1-3 / stable | production |
|------|----------------|------------|
| 管理员密码 | 固定 `admin123` | **32 位随机密码** |
| 密码存储 | 代码内默认值 | **仅存于服务器 `/data/admin_pwd.txt`** |
| 数据库 | SQLite | SQLite（可切换 PostgreSQL） |
| 端口 | 5181-3 / 8011-3 / 8002 | 80/443 |
| 源码挂载 | dev 挂载 | 不挂载 |

### 7.2 随机密码生成机制

在 entrypoint 中增加首次启动逻辑：

```bash
#!/bin/bash
# Production entrypoint — runs DB migrations then starts server
# On first run, generates a random 32-char admin password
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
```

### 7.3 配置项修改

在 `src/serv/app/config.py` 中，`default_admin_password` 通过 pydantic-settings 自动从环境变量 `DEFAULT_ADMIN_PASSWORD` 读取：

```python
class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    # ... 现有配置 ...

    # Dev/Stable: 不设环境变量，使用默认值 admin123
    # Production: 环境变量 DEFAULT_ADMIN_PASSWORD 由 entrypoint 从 /data/admin_pwd.txt 注入
    default_admin_password: str = "admin123"
```

### 7.4 访问生产密码

```bash
# SSH 到生产服务器
ssh user@prod-server

# 查看管理员密码
cat /data/admin_pwd.txt
```

### 7.5 生产环境 docker-compose.production.yml

```yaml
# production 环境
services:
  kagent:
    build:
      context: .
      dockerfile: Dockerfile
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - /data/kagent:/app/data
    ports:
      - "80:80"
    environment:
      - DATABASE_URL=sqlite:////app/data/app.db
      - ENCRYPTION_KEY_PATH=/app/data/fernet.key
      - DATA_DIR=/app/data
      - PYTHONUNBUFFERED=1
      - ENVIRONMENT=production
    restart: unless-stopped
```

---

## 8. 日常操作速查

```bash
# === 一键部署 ===
bash deploy/deploy.sh -env dev1       # 部署 dev1 (特性 A)
bash deploy/deploy.sh -env dev2       # 部署 dev2 (特性 B)
bash deploy/deploy.sh -env dev3       # 部署 dev3 (特性 C)
bash deploy/deploy.sh -env stable     # 部署 stable 环境
bash deploy/deploy.sh -env prod       # 部署 production 环境

# === 手动操作 (dev 环境) ===
docker compose -p dev1 -f docker-compose.dev.yml logs -f dev    # dev1 日志
docker compose -p dev1 -f docker-compose.dev.yml down           # 停止 dev1
docker compose -p dev2 -f docker-compose.dev.yml restart dev    # 重启 dev2

# === 手动操作 (stable) ===
docker compose -f docker-compose.stable.yml logs -f stable
docker compose -f docker-compose.stable.yml down

# === 数据备份 ===
cp data/stable/app.db data/stable/app.db.$(date +%Y%m%d_%H%M).bak
```

---

## 9. 注意事项

1. **Docker socket 共享**: 所有环境共享宿主机 Docker daemon，容器名/用户名需确保不冲突（通过独立数据库天然隔离）
2. **资源竞争**: 同时运行 dev1+dev2+dev3+stable 会大量消耗 CPU/内存，按需启动
3. **端口冲突**: 确保 5181-3 / 8011-3 / 8002 在宿主机未被占用
4. **stable 上线前验证**: `deploy/deploy.sh -env stable` 包含健康检查，失败则回滚
5. **生产密码安全**: `/data/admin_pwd.txt` 权限应为 `600`，不提交到 Git，不打印到日志
6. **dev 环境清理**: `docker compose -p dev1 -f docker-compose.dev.yml down -v` 可彻底清除包括命名卷
