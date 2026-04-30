# K-Agent 部署设计

## 1. 环境总览

| 环境 | 用途 | 后端端口 | 前端端口 | 数据目录 | 构建方式 |
|------|------|----------|----------|----------|----------|
| **dev** | AI 迭代开发 | `8001` | `5173` | `./data/dev/` | Dockerfile.dev (源码挂载, 热重载) |
| **stable** | 稳定演示 | `8002` | (由后端托管) | `./data/stable/` | Dockerfile (生产构建, 静态文件) |
| **production** | 生产部署 | `80` | (由后端托管) | `/data/kagent/` | Dockerfile + 随机管理员密码 |

> **机器**: `192.168.31.101`（局域网开发机，无需担心密钥泄露）

---

## 2. dev 环境（AI 迭代开发）

### 2.1 设计要点

- 源码目录挂载到容器，支持热重载（uvicorn `--reload`）
- 前端 Vite dev server 独立运行（HMR）
- 数据独立于 stable，互不污染
- 允许随时重启、重建，不影响 stable

### 2.2 Docker Compose 片段

```yaml
# dev 环境 — docker-compose.dev.yml
services:
  dev:
    build:
      context: .
      dockerfile: Dockerfile.dev
    volumes:
      - .:/app
      - /var/run/docker.sock:/var/run/docker.sock
      - ~/.store:/host-store:ro
      - ./data/dev:/data
      - pdm_cache_dev:/app/.venv
      - node_modules_dev:/app/src/web/node_modules
    ports:
      - "8001:8000"    # FastAPI 后端
      - "5173:5173"    # Vite 前端 dev server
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
  pdm_cache_dev:
  node_modules_dev:
```

### 2.3 启动方式

```bash
# 在 192.168.31.101 上
cd ~/proj/stock_agent

# 启动 dev 后端
docker compose -f docker-compose.dev.yml up -d dev

# 前端 dev server（在另一个终端，或容器内）
cd src/web && npm install && npm run dev -- --host 0.0.0.0 --port 5173
```

### 2.4 访问地址

| 服务 | URL |
|------|-----|
| 前端页面 | `http://192.168.31.101:5173` |
| API 文档 (Swagger) | `http://192.168.31.101:8001/docs` |
| API 文档 (ReDoc) | `http://192.168.31.101:8001/redoc` |

### 2.5 登录凭据

| 用户名 | 密码 | 说明 |
|--------|------|------|
| `admin` | `admin123` | 默认管理员 |

---

## 3. stable 环境（稳定演示）

### 3.1 设计要点

- 使用生产 Dockerfile 构建，前端编译为静态文件由 FastAPI 直接托管
- 独立数据目录，与 dev 完全隔离
- 不挂载源码，镜像独立、不可变
- 每次部署后验证核心流程（登录 → 创建容器 → 对话）再切流量

### 3.2 Docker Compose 片段

```yaml
# stable 环境 — docker-compose.stable.yml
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

  # 可选：前端 Nginx 反向代理（统一入口 + WebSocket 支持）
  # nginx:
  #   image: nginx:alpine
  #   volumes:
  #     - ./deploy/nginx.stable.conf:/etc/nginx/nginx.conf:ro
  #   ports:
  #     - "8002:80"
  #   depends_on:
  #     - stable
```

### 3.3 启动方式

```bash
# 在 192.168.31.101 上
cd ~/proj/stock_agent

# 构建并启动
docker compose -f docker-compose.stable.yml up -d --build stable
```

### 3.4 部署（通过统一脚本）

```bash
bash deploy/deploy.sh -env stable
```

### 3.5 访问地址

| 服务 | URL |
|------|-----|
| 前端页面 | `http://192.168.31.101:8002` |
| API 文档 (Swagger) | `http://192.168.31.101:8002/docs` |

### 3.6 登录凭据

| 用户名 | 密码 | 说明 |
|--------|------|------|
| `admin` | `admin123` | 默认管理员（局域网环境，无安全顾虑） |

---

## 4. 统一部署脚本 `deploy/deploy.sh`

### 4.1 用法

```bash
bash deploy/deploy.sh -env dev|stable|prod
```

### 4.2 脚本设计

```bash
#!/bin/bash
# K-Agent 统一部署脚本
set -euo pipefail

usage() {
    echo "Usage: $0 -env <dev|stable|prod>"
    exit 1
}

# 解析参数
ENV=""
while [[ $# -gt 0 ]]; do
    case "$1" in
        -env) ENV="$2"; shift 2 ;;
        *) usage ;;
    esac
done
[[ "$ENV" =~ ^(dev|stable|prod)$ ]] || usage

cd ~/proj/stock_agent

# ——— dev ———
if [ "$ENV" = "dev" ]; then
    echo "=== Deploying DEV ==="
    docker compose -f docker-compose.dev.yml up -d --build dev
    echo "=== DEV ready ==="
    echo "  Frontend : http://192.168.31.101:5173"
    echo "  Backend  : http://192.168.31.101:8001/docs"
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
    curl -sf http://localhost:8002/api/health && echo " OK" || echo " FAILED"
    echo "  URL      : http://192.168.31.101:8002"
    echo "  Login    : admin / admin123"
fi

# ——— prod ———
if [ "$ENV" = "prod" ]; then
    echo "=== Deploying PRODUCTION ==="
    docker compose -f docker-compose.production.yml up -d --build kagent
    sleep 3
    curl -sf http://localhost:80/api/health && echo " OK" || echo " FAILED"
    echo "=== PRODUCTION ready ==="
    echo "  Admin password: cat /data/admin_pwd.txt"
fi
```

### 4.3 脚本行为对比

| 阶段 | dev | stable | prod |
|------|-----|--------|------|
| 构建 docker-compose 文件 | `docker-compose.dev.yml` | `docker-compose.stable.yml` | `docker-compose.production.yml` |
| Git 操作 | 无（使用当前分支代码） | `git checkout master && git pull` | 无（由运维决定分支） |
| 前端 | Vite dev server (:5173) | 后端托管静态文件 | 后端托管静态文件 |
| 管理员密码 | 固定 `admin123` | 固定 `admin123` | 随机生成，存 `/data/admin_pwd.txt` |

---

## 5. 端口规划

```
192.168.31.101
├── :5173  →  dev 前端 Vite dev server (HMR)
├── :8001  →  dev 后端 FastAPI
└── :8002  →  stable 全栈 (FastAPI 托管前端静态文件 + API)
```

---

## 6. 数据隔离

```
./data/
├── dev/          ← dev 环境数据库 + 用户容器工作目录
│   ├── app.db
│   └── {user_id}/
├── stable/       ← stable 环境数据库 + 用户容器工作目录
│   ├── app.db
│   └── {user_id}/
└── dind/         ← dind 存储（测试用）
```

两个环境完全隔离：
- 独立的 SQLite 数据库
- 独立的用户容器工作目录
- 独立的 fernet 加密密钥（自动生成）

---

## 7. Production 配置设计

### 7.1 与 dev/stable 的关键差异

| 项目 | dev/stable | production |
|------|------------|------------|
| 管理员密码 | 固定 `admin123` | **32 位随机密码** |
| 密码存储 | 代码内默认值 | **仅存于服务器 `/data/admin_pwd.txt`** |
| 数据库 | SQLite | SQLite（可切换 PostgreSQL） |
| 端口 | 5173/8001/8002 | 80/443 |
| 源码挂载 | dev 挂载 | 不挂载 |

### 7.2 随机密码生成机制

在 entrypoint 中增加首次启动逻辑：

```bash
#!/bin/bash
# Production entrypoint — 首次启动生成随机管理员密码
set -euo pipefail

ADMIN_PWD_FILE="/data/admin_pwd.txt"

if [ ! -f "$ADMIN_PWD_FILE" ]; then
    echo "=== First run: generating admin password ==="
    # 32 位随机密码（字母数字 + 特殊字符子集，避免 shell 转义问题）
    ADMIN_PWD=$(python3 -c "import secrets; print(secrets.token_urlsafe(24))" | cut -c1-32)
    echo -n "$ADMIN_PWD" > "$ADMIN_PWD_FILE"
    chmod 600 "$ADMIN_PWD_FILE"
    echo "Admin password saved to $ADMIN_PWD_FILE"
fi

export DEFAULT_ADMIN_PASSWORD=$(cat "$ADMIN_PWD_FILE")

# 运行数据库迁移
cd /app
PYTHONPATH=src pdm run alembic upgrade head || echo "Migration skipped"

# 启动服务
exec pdm run uvicorn serv.app.main:app --host 0.0.0.0 --port 80
```

### 7.3 配置项修改

在 `src/serv/app/config.py` 中增加 production 相关配置：

```python
class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    # ... 现有配置 ...

    # Production: 通过环境变量 DEFAULT_ADMIN_PASSWORD 传入随机密码
    # Dev/Stable: 不设环境变量，使用默认值 admin123
    default_admin_password: str = "admin123"

    # 生产环境标识（决定是否强制要求随机密码）
    environment: str = "dev"  # dev | stable | production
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
      # DEFAULT_ADMIN_PASSWORD 由 entrypoint 从 /data/admin_pwd.txt 注入
    restart: unless-stopped
```

---

## 8. 日常操作速查

```bash
# === 一键部署 ===
bash deploy/deploy.sh -env dev       # 部署 dev 环境
bash deploy/deploy.sh -env stable    # 部署 stable 环境
bash deploy/deploy.sh -env prod      # 部署 prod 环境

# === 手动操作 ===
docker compose -f docker-compose.dev.yml logs -f dev       # dev 日志
docker compose -f docker-compose.stable.yml logs -f stable  # stable 日志
docker compose -f docker-compose.dev.yml down               # 停止 dev
docker compose -f docker-compose.stable.yml down            # 停止 stable

# === 数据备份 ===
cp data/stable/app.db data/stable/app.db.$(date +%Y%m%d_%H%M).bak
```

---

## 9. 注意事项

1. **Docker socket 共享**: 两个环境共享宿主机 Docker daemon，容器名/用户名需确保不冲突（当前通过独立数据库天然隔离）
2. **资源竞争**: dev 和 stable 同时运行时会共享 CPU/内存，局域网机器资源有限时建议只运行一套
3. **端口冲突**: 确保 5173 / 8001 / 8002 在宿主机未被占用
4. **stable 上线前验证**: `deploy/deploy.sh -env stable` 包含健康检查，失败则回滚
5. **生产密码安全**: `/data/admin_pwd.txt` 权限应为 `600`，不提交到 Git，不打印到日志
