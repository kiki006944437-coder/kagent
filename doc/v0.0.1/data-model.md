# Data Model v0.0.1

## ER Diagram

```
┌──────────┐    ┌───────────────┐    ┌──────────────┐
│  users   │──1:1│ agent_configs │    │  containers  │
├──────────┤    ├───────────────┤    ├──────────────┤
│ id (PK)  │    │ id (PK)       │    │ id (PK)      │
│ username │    │ user_id(FK,U) │──1:1│ user_id(FK,U)│
│ password │    │ driver        │    │ container_id │
│ is_admin │    │ base_url      │    │ status       │
│ wechat.. │    │ auth_token    │    │ port         │
│ active   │    │ model         │    │ created      │
│ created  │    │ opus_model    │    │ updated      │
│ updated  │    │ sonnet_model  │    └──────────────┘
└──────────┘    │ haiku_model   │
                │ subagent_model│  ┌──────────────┐
                │ effort_level  │  │ token_usage  │
                │ compress_thr  │  ├──────────────┤
                │ created       │  │ id (PK)      │
                │ updated       │  │ user_id (FK) │
                └───────────────┘  │ input_tokens │
                                   │ output_tokens│
                                   │ cache_read   │
                                   │ cache_write  │
                                   │ model        │
                                   │ recorded_at  │
                                   │ created_at   │
                                   └──────────────┘
```

---

## users

| Column | Type | Constraints | Description |
|--------|------|------------|-------------|
| id | UUID | PK | |
| username | VARCHAR(64) | UNIQUE, NOT NULL | |
| password_hash | VARCHAR(128) | NOT NULL | bcrypt |
| wechat_openid | VARCHAR(128) | UNIQUE, NULLABLE | Reserved |
| is_admin | BOOLEAN | NOT NULL, DEFAULT FALSE | Admin privilege |
| is_active | BOOLEAN | NOT NULL, DEFAULT TRUE | Soft disable |
| created_at | DATETIME | NOT NULL, DEFAULT NOW | |
| updated_at | DATETIME | NOT NULL, DEFAULT NOW | |

## agent_configs

| Column | Type | Constraints | Description |
|--------|------|------------|-------------|
| id | UUID | PK | |
| user_id | UUID | FK→users.id, UNIQUE | |
| driver | VARCHAR(32) | NOT NULL, DEFAULT 'claude' | |
| base_url | VARCHAR(256) | NOT NULL | API base URL |
| auth_token_encrypted | TEXT | NULLABLE | Fernet encrypted |
| model | VARCHAR(128) | NOT NULL | |
| opus_model | VARCHAR(128) | NOT NULL | |
| sonnet_model | VARCHAR(128) | NOT NULL | |
| haiku_model | VARCHAR(128) | NOT NULL | |
| subagent_model | VARCHAR(128) | NOT NULL | |
| effort_level | VARCHAR(16) | NOT NULL, DEFAULT 'max' | |
| compress_threshold | INTEGER | NOT NULL, DEFAULT 30 | Context % threshold for auto /compress |
| created_at | DATETIME | NOT NULL, DEFAULT NOW | |
| updated_at | DATETIME | NOT NULL, DEFAULT NOW | |

## containers

| Column | Type | Constraints | Description |
|--------|------|------------|-------------|
| id | UUID | PK | |
| user_id | UUID | FK→users.id, UNIQUE | One container per user |
| container_id | VARCHAR(64) | NULLABLE | Docker container ID |
| status | VARCHAR(16) | NOT NULL, DEFAULT 'stopped' | running/stopped/error/creating |
| port | INTEGER | NULLABLE | Host port |
| image_tag | VARCHAR(128) | NULLABLE | Image used |
| created_at | DATETIME | NOT NULL, DEFAULT NOW | |
| updated_at | DATETIME | NOT NULL, DEFAULT NOW | |

## token_usage

| Column | Type | Constraints | Description |
|--------|------|------------|-------------|
| id | UUID | PK | |
| user_id | UUID | FK→users.id, NOT NULL | |
| driver | VARCHAR(32) | NOT NULL, DEFAULT 'claude' | |
| input_tokens | INTEGER | NOT NULL, DEFAULT 0 | |
| output_tokens | INTEGER | NOT NULL, DEFAULT 0 | |
| cache_read_tokens | INTEGER | NOT NULL, DEFAULT 0 | |
| cache_write_tokens | INTEGER | NOT NULL, DEFAULT 0 | |
| model | VARCHAR(128) | NOT NULL | |
| recorded_at | DATETIME | NOT NULL | When the usage occurred |
| created_at | DATETIME | NOT NULL, DEFAULT NOW | |

## Indexes

- `users.username` — UNIQUE
- `users.wechat_openid` — UNIQUE
- `agent_configs.user_id` — UNIQUE (FK)
- `containers.user_id` — UNIQUE (FK)
- `containers.status` — INDEX
- `token_usage(user_id, recorded_at)` — INDEX
- `token_usage(user_id, driver)` — INDEX

## Seed Data

On first startup (`users` table empty):

```python
User(
    username="admin",
    password_hash=bcrypt("admin123"),
    is_admin=True,
)

AgentConfig(
    user_id=<admin_id>,
    driver="claude",
    base_url="https://api.deepseek.com/anthropic",
    model="deepseek-v4-pro[1m]",
    opus_model="deepseek-v4-pro[1m]",
    sonnet_model="deepseek-v4-pro[1m]",
    haiku_model="deepseek-v4-flash",
    subagent_model="deepseek-v4-flash",
    effort_level="max",
    compress_threshold=30,
)
```

## Migrations

- Alembic auto-generate: `pdm run alembic revision --autogenerate -m "desc"`
- Apply: `pdm run alembic upgrade head`
- Run on prod startup via `entrypoint.sh`
