# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

- **stock_agent** — Multi-tenant web platform for isolated Claude Code container environments
- Remote: `git@gitee.com:lmk73444/stock_agent.git` (Gitee, `master` branch)
- Design docs: `doc/v0.0.1/`
- Blocking issues: `doc/block.md`
- Todos: `doc/todos.md`

## Stack

| Layer | Tech |
|-------|------|
| Frontend | React 19 + Ant Design 5 + Vite + Zustand + Recharts + xterm.js |
| Backend | Python 3.13 + FastAPI + SQLAlchemy 2.0 + Alembic |
| Package | PDM (PEP 621) |
| Container | Docker (docker-py), Docker-in-Docker for user isolation |
| Auth | JWT (python-jose) + bcrypt |
| Tests | pytest + pytest-asyncio |

## Key Commands

All commands run **inside the dev container** (`docker compose exec dev bash`):

```bash
pdm install                  # Install Python deps
pdm run uvicorn src.serv.app.main:app --host 0.0.0.0 --port 8000 --reload
pdm run pytest -v            # Run tests
pdm run pytest --cov=src/serv/app --cov-report=term-missing
pdm run ruff check src/serv/ # Lint
pdm run mypy src/serv/       # Type check
pdm run alembic revision --autogenerate -m "desc"  # DB migration
pdm run alembic upgrade head
```

Frontend: `cd src/web && npm install && npm run dev -- --host 0.0.0.0`

## Architecture

```
Browser (React) → FastAPI (:8000) → Docker SDK → Per-user containers
                                                     └── dind (nested Docker)
```

- **Auth**: JWT access/refresh tokens, default user `admin/admin123`
- **Agents**: Pluggable driver interface — Claude (default), Qwen/Kimi (reserved)
- **Interaction modes**: Document mode (auto-compress) + Shell mode (xterm.js + tmux)
- **Admin**: User management + global monitoring with Recharts
- **Env secrets**: Stored in `~/.store/claude_env.sh`, loaded for e2e tests
- **User isolation**: One Docker container per user, workdirs at `./data/{user_id}`
- **Dev**: Unified dev container (`Dockerfile.dev`), all checks inside it

See `doc/v0.0.1/architecture.md` for full design.
