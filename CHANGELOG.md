# Changelog

## v0.9.2 (2026-04-30)

### New Features

- **Activity Feed** — unified event timeline combining audit logs, worker events, and conversations
- **WebSocket Notifications** — real-time notification push with bell icon and unread badge
- **Conversation Sharing** — shareable read-only conversation links
- **Prompt Snippets Library** — save and reuse prompt templates
- **Worker Templates** — save/load worker configs as reusable templates
- **Conversation Tags** — organize conversations with comma-separated tags
- **Conversation Pinning** — pin important conversations to top of list
- **Bulk Operations** — start/stop/delete multiple workers or conversations at once
- **Worker Logs Viewer** — view Docker logs from worker dropdown
- **Admin CSV Export** — downloadable per-user usage reports
- **Worker Resource Sparklines** — mini SVG CPU history charts on dashboard
- **Worker Scheduling** — auto start/stop workers on schedule (HH:MM, weekday selection)
- **System Announcements** — admin broadcast to all users via WebSocket
- **Usage Quota Alerts** — WebSocket notification when token budget exceeds 80%
- **Conversation Regenerate** — delete last assistant response to re-generate
- **Copy All Conversation** — format entire conversation as text and copy
- **Notification History Page** — persistent view of past notifications
- **Conversation ZIP Export** — bulk download all conversations as ZIP
- **User Preferences** — language + theme selector persisted to backend
- **OAuth/SSO Framework** — GitHub & Google login with admin configuration
- **Full-text Message Search** — search across conversation content with snippets
- **Ctrl+Enter Send** — standard chat UX for message submission
- **Apply Code to File** — write code blocks from chat directly to workspace files

### Security

- Command injection fixes (shlex.quote) in git clone, skill deployment, and settings injection
- Repo auth credentials encrypted with Fernet (was plaintext)
- Password strength validation (8+ chars, 2+ character types)
- Registration rate limiting (5 per 10 minutes per IP)
- Response security headers (X-Content-Type-Options, X-Frame-Options, X-XSS-Protection)
- Refresh token now verifies user exists and is active
- Skills delete now verifies uploaded_by (auth bypass fix)
- Token refresh deduplication (prevents concurrent refresh race condition)
- Global exception handler hides internal details in production mode

### Performance

- Docker SDK calls wrapped in run_in_executor (non-blocking event loop)
- DB indexes: token_usage.recorded_at, messages(conversation_id, created_at), Container.status, AuditLog.created_at
- N+1 query fixes: admin users, conversation sessions, get_all_containers, admin user-stats (3N to 3 queries), repo injection
- get_summary merged from 3 queries to 1 CASE aggregation
- touch_container uses bulk UPDATE instead of SELECT+loop
- LoginPage lazy-loaded (reduces initial bundle)
- AppLayout menuItems wrapped in useMemo

### Bug Fixes

- SystemSetting null-safety (chained .value access could crash)
- Terminal ping messages no longer leak into Docker stdin
- Terminal env group query moved inside async with block
- MultiTerminal stale closure fix + inactive tabs preserve state
- ShellTerminal auto-retry on abnormal WebSocket close
- Rate limiter memory leak (empty IP entries now cleaned)
- Rate limiter TOCTOU race condition (added asyncio.Lock)
- SkillsPage loading states + modal replacements for native prompt()
- ExtPage fetch race prevented with AbortController
- Profile page loading state, null safety, error handling
- EnvEditor sensitive values masked (KEY/TOKEN/SECRET/PASSWORD)
- DB-backed rate limiter (multi-worker support without Redis)
- Conversation sessions endpoint added (lightweight creation without container)

### UX Polish

- All 11 native prompt() calls eliminated (replaced with inline inputs or modals)
- Dashboard skeleton loading state for initial page load
- HelpModal shortcuts updated (Ctrl+Enter) + new feature tips
- Rate limit HTTP headers on 429 responses
- Shared conversation view renders MarkdownMessage
- FileTree download button includes worker_id parameter

### Testing

- Test coverage expanded from 28 to 69 tests (14 test files)
- New test areas: snippets, conversation features (share/pin/tags), activity feed, templates,
  admin settings, container endpoints, env groups, ext API, OAuth, repo, conversation ops
- Conversation session creation endpoint added for testability
