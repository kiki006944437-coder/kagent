# API Specification v0.0.1

Base URL: `http://localhost:8000/api`

## Response Envelope

```json
{ "code": 0, "message": "ok", "data": {} }
```

| Code | Meaning |
|------|---------|
| 0 | Success |
| 1001 | Auth failed |
| 1002 | Validation error |
| 1003 | Not found |
| 1004 | Already exists |
| 2001 | Container operation failed |
| 2002 | Container not found |
| 5000 | Internal error |

---

## Auth

### POST /auth/login

```json
// Request
{ "username": "admin", "password": "admin123" }
// Response 200
{ "code": 0, "data": { "access_token": "eyJ...", "refresh_token": "eyJ...", "token_type": "bearer", "expires_in": 900 } }
```

### POST /auth/refresh

```json
// Request
{ "refresh_token": "eyJ..." }
// Response 200
{ "code": 0, "data": { "access_token": "eyJ...", "refresh_token": "eyJ...", "expires_in": 900 } }
```

### POST /auth/logout

Requires Authorization header. Returns `{ "code": 0, "message": "Logged out" }`.

### GET /auth/wechat/qrcode (Reserved)

Stub: `{ "code": 0, "data": { "qrcode_url": "", "expires_in": 300 } }`

### POST /auth/wechat/callback (Reserved)

Stub: `{ "code": 0, "data": { "access_token": "", "refresh_token": "" } }`

---

## Users

### GET /users/me

```json
{ "code": 0, "data": { "id": "uuid", "username": "admin", "is_active": true, "is_admin": true, "created_at": "..." } }
```

---

## Agent Config

### GET /users/me/agent-config

```json
{
  "code": 0,
  "data": {
    "driver": "claude",
    "base_url": "https://api.deepseek.com/anthropic",
    "auth_token_set": true,
    "model": "deepseek-v4-pro[1m]",
    "opus_model": "deepseek-v4-pro[1m]",
    "sonnet_model": "deepseek-v4-pro[1m]",
    "haiku_model": "deepseek-v4-flash",
    "subagent_model": "deepseek-v4-flash",
    "effort_level": "max",
    "compress_threshold": 30
  }
}
```

`auth_token_set` is boolean — the actual token is never returned.

### PUT /users/me/agent-config

All fields optional — only send what changes.

```json
// Request
{ "driver": "claude", "auth_token": "sk-...", "compress_threshold": 30 }
// Response
{ "code": 0, "message": "Config updated" }
```

---

## Containers

### GET /containers/status

```json
{ "code": 0, "data": { "status": "running", "container_id": "abc123", "port": 32768, "created_at": "..." } }
```

Returns `data: null` if no container exists.

### POST /containers/start

```json
{ "code": 0, "data": { "status": "creating", "message": "Container creation started" } }
```

### POST /containers/stop

```json
{ "code": 0, "data": { "status": "stopped" } }
```

### POST /containers/restart

```json
{ "code": 0, "data": { "status": "starting" } }
```

---

## Terminal (WebSocket)

### WS /ws/terminal

WebSocket endpoint for xterm.js shell access. Requires `?token=<jwt>` query param.

```
Client → Server: { "type": "input", "data": "ls\n" }
Server → Client: { "type": "output", "data": "file1  file2\r\n" }
Client → Server: { "type": "resize", "cols": 120, "rows": 40 }
```

On connect, server attaches to user container's bash (via docker exec). If tmux session `main` exists, attaches to it; otherwise creates one.

---

## Agent Drivers

### GET /agents/drivers

```json
{
  "code": 0,
  "data": {
    "drivers": [
      { "name": "claude", "label": "Claude (Anthropic)", "available": true, "env_vars": ["ANTHROPIC_*", "CLAUDE_CODE_*"] },
      { "name": "qwen", "label": "Qwen (Tongyi)", "available": false, "env_vars": ["QWEN_*"] },
      { "name": "kimi", "label": "Kimi (Moonshot)", "available": false, "env_vars": ["KIMI_*"] }
    ]
  }
}
```

---

## Token Stats

### GET /stats/tokens?period=hourly&from=2026-04-01&to=2026-04-27

```json
{
  "code": 0,
  "data": {
    "period": "hourly",
    "points": [
      { "timestamp": "2026-04-27T14:00:00Z", "input_tokens": 15000, "output_tokens": 3200, "total": 18200, "requests": 12 }
    ]
  }
}
```

### GET /stats/tokens/summary

```json
{
  "code": 0,
  "data": {
    "today": { "input": 50000, "output": 12000, "total": 62000 },
    "this_week": { "input": 320000, "output": 85000, "total": 405000 },
    "this_month": { "input": 1200000, "output": 310000, "total": 1510000 }
  }
}
```

---

## Admin

### GET /admin/users

```json
{ "code": 0, "data": { "users": [{ "id": "uuid", "username": "admin", "is_active": true, "container_status": "running", "token_usage_today": 62000, "created_at": "..." }] } }
```

### POST /admin/users

```json
// Request
{ "username": "newuser", "password": "pass123", "is_admin": false }
// Response
{ "code": 0, "data": { "id": "uuid", "username": "newuser" } }
```

### PUT /admin/users/{user_id}

```json
// Request
{ "is_active": false }
// Response
{ "code": 0, "message": "User updated" }
```

### DELETE /admin/users/{user_id}

```json
{ "code": 0, "message": "User deleted, container removed" }
```

### GET /admin/monitoring

```json
{
  "code": 0,
  "data": {
    "containers_running": 5,
    "containers_total": 8,
    "tokens_today": 320000,
    "tokens_history": [
      { "timestamp": "2026-04-27T00:00:00Z", "total_tokens": 150000, "user_count": 5 }
    ]
  }
}
```
