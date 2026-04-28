# Development Workflow v0.0.1

## Principle

所有开发、测试、lint、type check 均在统一的 dev 容器中执行。不在宿主机直接运行任何工具。

---

## Prerequisites (Host)

- Docker + Docker Compose v2
- Git
- `~/.store/claude_env.sh` 已配置真实凭证（E2E 测试用）

---

## Quick Start

```bash
# 1. Clone
git clone git@gitee.com:lmk73444/stock_agent.git
cd stock_agent

# 2. Build dev image
bash deploy/image/build-dev.sh

# 3. 启动 dev 环境
docker compose up -d

# 4. 进入 dev 容器
docker compose exec dev bash

# 5. 容器内 — 安装依赖
pdm install
cd src/web && npm install && cd ../..

# 6. 启动后端（终端1）
pdm run uvicorn src.serv.app.main:app --host 0.0.0.0 --port 8000 --reload

# 7. 启动前端（终端2，同一容器）
cd src/web && npm run dev -- --host 0.0.0.0
```

访问：
- 前端：http://192.168.31.101:5173
- 前端：http://localhost:5173
- 后端 API 文档：http://localhost:8000/docs
- 默认登录：`admin` / `admin123`

---

## Dev Container Commands

全部在 `docker compose exec dev bash` 内执行：

```bash
# 安装依赖
pdm install
cd src/web && npm install && cd ../..

# 后端开发（热重载）
pdm run uvicorn src.serv.app.main:app --host 0.0.0.0 --port 8000 --reload

# 前端开发（热重载）
cd src/web && npm run dev -- --host 0.0.0.0

# 全部测试
pdm run pytest -v

# 单个测试文件
pdm run pytest src/serv/tests/test_auth.py -v

# 单个测试
pdm run pytest src/serv/tests/test_auth.py::test_login_success -v

# 覆盖率
pdm run pytest --cov=src/serv/app --cov-report=term-missing

# Lint
pdm run ruff check src/serv/

# 格式化
pdm run ruff format src/serv/

# Type check
pdm run mypy src/serv/

# DB 迁移 — 自动生成
pdm run alembic revision --autogenerate -m "描述"

# DB 迁移 — 应用
pdm run alembic upgrade head
```

---

## PDM Scripts (pyproject.toml)

```toml
[tool.pdm.scripts]
test = "pytest -v"
test-cov = "pytest --cov=src/serv/app --cov-report=term-missing"
lint = "ruff check src/serv/"
fmt = "ruff format src/serv/"
typecheck = "mypy src/serv/"
serve = "uvicorn src.serv.app.main:app --host 0.0.0.0 --port 8000 --reload"
```

---

## E2E 测试

```bash
# 宿主机 — 加载真实 Claude 凭证
source ~/.store/claude_env.sh

# 启动含 dind 的 e2e profile
docker compose --profile e2e up -d

# 容器内运行 e2e
docker compose exec dev bash -c '
  source /host-store/claude_env.sh && \
  pdm run pytest src/serv/tests/e2e/ -v
'
```

E2E 测试流程（多轮对话记忆验证）：
1. API 登录 admin
2. 配置 agent（使用真实凭证）
3. 启动用户容器
4. 发送 `1+1=?` → 验证回答 `2`
5. 发送 `我刚才问了什么？` → 验证回答包含 `1+1`

---

## docker-compose.yml

```yaml
services:
  dev:
    build:
      context: .
      dockerfile: Dockerfile.dev
    volumes:
      - .:/app
      - /var/run/docker.sock:/var/run/docker.sock
      - ~/.store:/host-store:ro
      - ./data:/data
    ports:
      - "8000:8000"
      - "5173:5173"
    environment:
      - DATABASE_URL=sqlite:////app/data/app.db
      - ENCRYPTION_KEY_PATH=/host-store/fernet.key
    command: sleep infinity

  dind:
    image: docker:dind
    privileged: true
    volumes:
      - ./data/dind:/var/lib/docker
    profiles:
      - e2e
```

---

## 常见问题

| 现象 | 解决 |
|------|------|
| `docker: permission denied` | 挂载 docker.sock 或在容器内 `usermod -aG docker` |
| `module not found` | 重新运行 `pdm install` |
| `alembic` 错误 | DB 文件过期 — 删除 `data/app.db` 再 `alembic upgrade head` |
| 前端无法连接 API | 检查 `vite.config.ts` 的 proxy 指向 `http://dev:8000` |
| Container 启动失败 | `docker logs <container_id>` 查看 |
