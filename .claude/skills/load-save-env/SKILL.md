---
name: load-save-env
description: |
  Load and save environment variable files in ~/.store/. Each service or login
  method gets its own env file (e.g., claude_env.sh, docker_tcr.sh).
  Trigger on: "load env", "save env", "source env", "set up env", "configure env",
  "save credentials", "load credentials", "env file", "~/.store".
version: 1.0.0
---

# Load-Save-Env

Manage environment variable files in `~/.store/`. All secrets and credentials
live here — **never commit these files to git.**

## Directory Convention

```
~/.store/
├── fernet.key              # Encryption key (auto-generated)
├── claude_env.sh           # Claude/Anthropic env vars
├── docker_login_tcr.sh     # TCR registry login
├── docker_tcr.sh           # TCR registry operations
└── {name}_env.sh           # Pattern for new services
```

## Loading Env

To load an env file in the current shell:

```bash
source ~/.store/claude_env.sh
```

The file must be a valid shell script with `export VAR=VALUE` lines.

## Saving Env

When the user asks to save env vars for a service:

1. Determine the service name (e.g., `claude`, `qwen`, `kimi`, `docker`)
2. Create or overwrite `~/.store/{service}_env.sh`
3. Write as shell exports:

```bash
# ~/.store/claude_env.sh
export ANTHROPIC_BASE_URL=https://api.deepseek.com/anthropic
export ANTHROPIC_AUTH_TOKEN=sk-xxxxxxxx
export ANTHROPIC_MODEL=deepseek-v4-pro[1m]
export ANTHROPIC_DEFAULT_OPUS_MODEL=deepseek-v4-pro[1m]
export ANTHROPIC_DEFAULT_SONNET_MODEL=deepseek-v4-pro[1m]
export ANTHROPIC_DEFAULT_HAIKU_MODEL=deepseek-v4-flash
export CLAUDE_CODE_SUBAGENT_MODEL=deepseek-v4-flash
export CLAUDE_CODE_EFFORT_LEVEL=max
```

4. `chmod 600 ~/.store/{service}_env.sh` — owner read/write only

## Claude Env Defaults

These are the default values for Claude. When a user doesn't set them,
the platform uses these defaults:

| Variable | Default |
|----------|---------|
| `ANTHROPIC_BASE_URL` | `https://api.deepseek.com/anthropic` |
| `ANTHROPIC_AUTH_TOKEN` | (required, no default) |
| `ANTHROPIC_MODEL` | `deepseek-v4-pro[1m]` |
| `ANTHROPIC_DEFAULT_OPUS_MODEL` | `deepseek-v4-pro[1m]` |
| `ANTHROPIC_DEFAULT_SONNET_MODEL` | `deepseek-v4-pro[1m]` |
| `ANTHROPIC_DEFAULT_HAIKU_MODEL` | `deepseek-v4-flash` |
| `CLAUDE_CODE_SUBAGENT_MODEL` | `deepseek-v4-flash` |
| `CLAUDE_CODE_EFFORT_LEVEL` | `max` |

## Rules

- Always `chmod 600` env files — never world-readable.
- Never echo or log the contents of env files.
- Never suggest committing `~/.store/` to git.
- When a user says "save my Claude token", write it to `~/.store/claude_env.sh`.
- When running e2e tests, remind the user to `source ~/.store/claude_env.sh` first.
- If `~/.store/` doesn't exist, create it with `mkdir -p ~/.store`.
- The `fernet.key` file is auto-generated on first backend startup if missing.
