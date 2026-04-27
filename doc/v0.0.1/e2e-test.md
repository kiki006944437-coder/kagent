# E2E Test Design v0.0.1

## Objective

End-to-end tests verify the full stack with real Claude credentials loaded from `~/.store/claude_env.sh`.

## Prerequisites

```bash
source ~/.store/claude_env.sh   # Must contain ANTHROPIC_AUTH_TOKEN
docker compose --profile e2e up -d
```

---

## Test Cases

### 1. Auth Flow

```
test_login_success          POST /api/auth/login → 200 + tokens
test_login_bad_password     POST /api/auth/login → 401
test_refresh_token          POST /api/auth/refresh → 200 + new tokens
test_protected_route_401    GET /api/users/me (no token) → 401
```

### 2. Agent Config

```
test_get_default_config     GET /api/users/me/agent-config → default Claude config
test_update_config          PUT /api/users/me/agent-config → 200, verify updated
```

### 3. Container Lifecycle

```
test_container_create       POST /api/containers/start → status creating → running
test_container_status       GET /api/containers/status → running
test_container_stop         POST /api/containers/stop → stopped
test_container_restart      POST /api/containers/restart → running
```

### 4. Multi-Turn Conversation (Memory Test)

```python
async def test_multi_turn_memory():
    """
    The critical E2E test — proves Claude Code works inside user container.
    """
    # 1. Login
    token = await login("admin", "admin123")

    # 2. Configure agent with real credentials
    await configure_agent(token, {
        "auth_token": os.environ["ANTHROPIC_AUTH_TOKEN"],
        "base_url": os.environ.get("ANTHROPIC_BASE_URL"),
    })

    # 3. Start container
    await start_container(token)
    await wait_for_status(token, "running")

    # 4. First turn: 1+1=?
    response_1 = await send_message(token, "1+1=?")
    assert "2" in response_1, f"Expected '2' in response, got: {response_1}"

    # 5. Second turn: verify memory
    response_2 = await send_message(token, "我刚才问了什么？")
    assert "1+1" in response_2.lower() or "1" in response_2, \
        f"Expected memory of '1+1', got: {response_2}"
```

### 5. Admin Operations

```
test_list_users             GET /api/admin/users → list with container status
test_create_user            POST /api/admin/users → 200, new user created
test_disable_user           PUT /api/admin/users/{id} {is_active: false} → container stopped
test_global_monitoring      GET /api/admin/monitoring → stats returned
```

### 6. Token Stats

```
test_token_recording        After conversation, token_usage table has records
test_stats_api              GET /api/stats/tokens?period=hourly → data points
test_stats_summary          GET /api/stats/tokens/summary → today/this_week/this_month
```

---

## Running

```bash
# Full E2E suite
source ~/.store/claude_env.sh
docker compose --profile e2e up -d
docker compose exec dev pdm run pytest src/serv/tests/e2e/ -v

# Single test
docker compose exec dev pdm run pytest src/serv/tests/e2e/test_e2e_conversation.py::test_multi_turn_memory -v
```

---

## CI Note

E2E tests require real API credentials and Docker. In CI, either:
- Skip E2E if credentials not available (`pytest -m "not e2e"`)
- Use dedicated CI runner with Docker + secrets injected
