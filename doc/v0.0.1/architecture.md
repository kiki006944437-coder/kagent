# Stock Agent — System Architecture v0.0.1

## 1. System Overview

A multi-tenant web platform where users interact with Claude Code through their browser. Each user gets an isolated Docker container (with nested Docker support), a persistent workspace, and access to Claude Code CLI — all managed through a unified web UI.

### Core Capabilities

| # | Capability | Description |
|---|-----------|-------------|
| 1 | Web Auth | Account/password login (WeChat scan reserved) |
| 2 | Dual Interaction | Document mode (auto-compress) + Shell mode (tmux in container) |
| 3 | Container Mgmt | Per-user isolated Docker containers with full permissions |
| 4 | Persistent Workdir | Local FS, `./data/{user_id}` → `/data` in container |
| 5 | Nested Docker | dind for running Docker inside user containers |
| 6 | Agent Config | Per-user driver (Claude default) + env var customization |
| 7 | Admin Panel | User management + global monitoring (line charts) |
| 8 | Token Stats | Per-user hourly/daily token usage with Recharts |
| 9 | Web TTY | xterm.js-based terminal into user container |
| 10 | E2E Test | Multi-turn conversation test (1+1=?) verifying memory |

---

## 2. Technology Stack

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| Frontend | React 19 + Ant Design 5 + Vite | Unified UI framework |
| State | Zustand | Lightweight, no boilerplate |
| Router | React Router 6 | SPA routing |
| Charts | Recharts | Token stats line charts |
| Terminal | xterm.js | Web TTY into user containers |
| Backend | FastAPI 0.115+ (Python 3.13) | Async, type-safe, auto-docs |
| Package | PDM | PEP 621, modern lockfile |
| Container | docker-py 7.x | Docker SDK from Python |
| DB | SQLite | Simple, single-node (PostgreSQL reserved) |
| ORM | SQLAlchemy 2.0 + Alembic | Async, typed migrations |
| Auth | JWT (python-jose) + bcrypt | Stateless, refresh tokens |
| Tests | pytest + pytest-asyncio | Unified in dev container |

---

## 3. Interaction Modes

### 3.1 Document Mode (Default)

Fool-proof mode for non-technical users:
- Shows context usage percentage (progress bar)
- Displays workspace file tree
- When context exceeds user-configured threshold (default 30%), auto-triggers `/compress`
- Chat-style interface with message history

### 3.2 Shell Mode

Advanced mode for technical users:
- Full xterm.js terminal into the user's container
- tmux pre-installed for session persistence
- User can run any command, including long-running tasks
- Detach/re-attach tmux sessions across page reloads

Switching between modes is a tab toggle in the UI — no page reload needed.

---

## 4. System Architecture

```
┌──────────────────────────────────────────────────────────────┐
│  Browser (React + Ant Design)                                │
│  ┌────────────┐  ┌────────────┐  ┌─────────────────────────┐│
│  │ Document   │  │ Shell      │  │ Admin Panel             ││
│  │ Mode (Tab) │  │ Mode (Tab) │  │ (users, monitoring)     ││
│  └────────────┘  └────────────┘  └─────────────────────────┘│
└─────────────────┬────────────────────────────────────────────┘
                  │ HTTP / WebSocket (xterm.js)
                  ▼
┌──────────────────────────────────────────────────────────────┐
│  FastAPI Server (port 8000)                                   │
│  ┌──────────┐  ┌──────────────┐  ┌────────────────────────┐  │
│  │ Auth     │  │ User/Admin   │  │ Container Manager      │  │
│  │ Module   │  │ Module       │  │ (docker-py)            │  │
│  └──────────┘  └──────────────┘  └───────────┬────────────┘  │
│                                              │               │
│  ┌──────────┐  ┌──────────────┐  ┌───────────▼────────────┐  │
│  │ Agent    │  │ Token Stats  │  │ Docker SDK             │  │
│  │ Driver   │  │ Module       │  │ (create/start/stop)    │  │
│  │ Registry │  │              │  │                         │  │
│  └──────────┘  └──────────────┘  └────────────────────────┘  │
│  ┌──────────┐  ┌──────────────┐                               │
│  │ WebSocket│  │ Storage Mgr  │                               │
│  │ Manager  │  │ (local FS)   │                               │
│  └──────────┘  └──────────────┘                               │
└─────────────────┬────────────────────────────────────────────┘
                  │ Docker Socket
                  ▼
┌──────────────────────────────────────────────────────────────┐
│  Docker Engine (Host)                                         │
│  ┌────────────────────────────────────────────────────────┐  │
│  │ User Container (one per user)                           │  │
│  │ - Claude Code CLI + tmux + Node.js 22                  │  │
│  │ - /data → host:./data/{user_id}/                       │  │
│  │ - Docker socket mounted (for nested dind)              │  │
│  │ - Full root inside container                           │  │
│  └────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
```

---

## 5. Directory Structure

```
stock_agent/
├── CLAUDE.md
├── README.md
├── pyproject.toml
├── pdm.lock
├── Dockerfile                  # Production — multi-stage build
├── Dockerfile.dev              # Dev container
├── docker-compose.yml
├── deploy/
│   └── image/
│       ├── build.sh
│       ├── build-dev.sh
│       └── entrypoint.sh
├── doc/
│   ├── block.md                # Issues requiring user intervention
│   └── v0.0.1/
│       ├── architecture.md
│       ├── api-spec.md
│       ├── data-model.md
│       ├── dev-workflow.md
│       ├── e2e-test.md
│       ├── interaction-modes.md
│       └── token-stats.md
├── src/
│   ├── serv/                   # Backend (Python/FastAPI)
│   │   ├── app/
│   │   │   ├── __init__.py
│   │   │   ├── main.py
│   │   │   ├── config.py
│   │   │   ├── database.py
│   │   │   ├── models/
│   │   │   │   ├── user.py
│   │   │   │   ├── container.py
│   │   │   │   ├── agent_config.py
│   │   │   │   └── token_usage.py
│   │   │   ├── api/
│   │   │   │   ├── auth.py
│   │   │   │   ├── users.py
│   │   │   │   ├── containers.py
│   │   │   │   ├── agents.py
│   │   │   │   ├── stats.py
│   │   │   │   └── terminal.py  # WebSocket for TTY
│   │   │   ├── services/
│   │   │   │   ├── auth_service.py
│   │   │   │   ├── container_service.py
│   │   │   │   ├── agent_service.py
│   │   │   │   └── stats_service.py
│   │   │   ├── drivers/
│   │   │   │   ├── base.py
│   │   │   │   ├── claude.py
│   │   │   │   └── registry.py
│   │   │   └── middleware/
│   │   │       └── auth_middleware.py
│   │   ├── tests/
│   │   │   ├── conftest.py
│   │   │   ├── test_auth.py
│   │   │   ├── test_containers.py
│   │   │   ├── test_agents.py
│   │   │   └── e2e/
│   │   │       └── test_e2e_conversation.py
│   │   └── alembic/
│   │       └── versions/
│   └── web/                    # Frontend (React/TypeScript)
│       ├── package.json
│       ├── vite.config.ts
│       ├── tsconfig.json
│       ├── index.html
│       └── src/
│           ├── main.tsx
│           ├── App.tsx
│           ├── api/
│           ├── pages/
│           │   ├── Login.tsx
│           │   ├── Dashboard.tsx       # Container status + launch
│           │   ├── Workspace.tsx       # Document mode + Shell mode tabs
│           │   ├── AgentConfig.tsx
│           │   ├── TokenStats.tsx
│           │   └── admin/
│           │       ├── UserManager.tsx
│           │       └── GlobalMonitor.tsx
│           ├── components/
│           │   ├── DocumentMode.tsx
│           │   ├── ShellTerminal.tsx    # xterm.js wrapper
│           │   ├── ContextBar.tsx
│           │   ├── FileTree.tsx
│           │   └── TokenChart.tsx       # Recharts line chart
│           ├── stores/
│           └── types/
└── .claude/
    └── skills/
        ├── create-skill/
        └── load-save-env/
```

---

## 6. Docker Multi-Stage Build & Image Archiving

### 6.1 Multi-Stage Dockerfile

```
Stage 1 (builder):  Install Node.js, build frontend, install Python deps
Stage 2 (runtime):  Copy artifacts from builder, install only runtime deps
                    → Smaller final image, no npm/dev-tools in production
```

### 6.2 Image Archiving

All images (base, intermediate, final) are tagged and pushed to TCR:

```bash
# Build
docker build -t stock-agent:latest -t ccr.ccs.tencentyun.com/kkkk-tcr/agent:latest .

# Archive to personal registry
docker push ccr.ccs.tencentyun.com/kkkk-tcr/agent:latest
```

TCR creds: `~/.store/docker_tcr.sh` (loaded via `load-save-env` skill).

---

## 7. Admin Panel

### 7.1 User Management

| Action | Description |
|--------|-------------|
| List users | Table with username, container status, token usage, active state |
| Create user | Form: username, password, agent config defaults |
| Enable/disable | Toggle `is_active`, stop container if disabling |
| Delete user | Remove user, stop & remove container, archive workdir |

### 7.2 Global Monitoring

| Metric | Chart |
|--------|-------|
| Total containers running | Stat card |
| Total token usage (today) | Stat card |
| Token usage over time | Recharts LineChart (hourly/daily, all users) |
| Per-user token breakdown | Bar chart |
| Container create/stop events | Timeline |

---

## 8. E2E Test Design

### Multi-Turn Conversation Test

```python
# src/serv/tests/e2e/test_e2e_conversation.py

async def test_multi_turn_memory():
    """
    1. Login as admin
    2. Configure agent with creds from ~/.store/claude_env.sh
    3. Start container
    4. Send "1+1=?" → verify answer "2"
    5. Send "What was my previous question?" → verify it remembers "1+1"
    6. This proves multi-turn memory works
    """
```

Run:
```bash
source ~/.store/claude_env.sh
docker compose --profile e2e up -d
docker compose exec dev pdm run pytest src/serv/tests/e2e/ -v
```

---

## 9. Implementation Phases

| Phase | Scope | Key Files |
|-------|-------|-----------|
| **P1** | Project skeleton, Dockerfiles, docker-compose | `src/`, `Dockerfile*`, `docker-compose.yml` |
| **P2** | Auth: login/logout, JWT, seed admin user | `src/serv/app/api/auth.py`, `models/user.py` |
| **P3** | Container manager: docker-py create/start/stop | `src/serv/app/services/container_service.py` |
| **P4** | Agent config CRUD + driver interface | `src/serv/app/drivers/`, `api/agents.py` |
| **P5** | Frontend: Login, Dashboard, Workspace (tabs) | `src/web/src/pages/` |
| **P6** | Document mode: context bar, file tree, auto-compress | `src/web/src/components/DocumentMode.tsx` |
| **P7** | Shell mode: xterm.js + tmux integration | `src/web/src/components/ShellTerminal.tsx` |
| **P8** | Admin panel: user management + monitoring | `src/web/src/pages/admin/` |
| **P9** | Token stats: recording + Recharts line chart | `src/serv/app/services/stats_service.py`, `TokenChart.tsx` |
| **P10** | E2E test: multi-turn conversation (1+1=?) | `src/serv/tests/e2e/` |
