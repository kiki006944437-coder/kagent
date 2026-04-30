# doc/todos.md

## 开发准则

- 当当前上下文消耗接近 70% 时，执行 `/compact`，确保任务聚焦
- 不断完善产品，永不停止迭代
- 确保 doc/todos.md 不超过 500 行，优先将已实现的功能归档到 doc/vN.M.M 目录中
- 自主迭代版本号，切出开发分支 dev_vx.x.x，并将经过验证的分支 tag 为 vN.X.Y
  - X 和 Y 都属于 0-9
  - Y 版本号大概每工作两个小时更新一次
  - 每次 Y 更新后部署一次 dev 环境，进行实际的部署和问题修复
- 每次开发完独立新功能后都 commit 并提交
- 没有新需求时，循环执行以下步骤：
  - 根据项目目标 README.md 思考其他能够优化用户体验的功能与需求
    - 自主更新 doc/todos.md
  - review 代码，进行全局优化
    - 记录 issue
  - 进行 e2e 验证，确保功能都正常
    - **必须运行 Playwright e2e 测试套件 (29 tests, 所有页面)**
    - `pdm run pytest src/serv/tests/e2e/test_all_pages.py -v`
    - 每约 2 小时开发后必须通过全部 Playwright e2e 测试
- 将实在无法自行解决的问题记录在 doc/block.md 中

---

## 项目目标

> 支持多人贡献的 web agent 平台, 让用户可以便捷的使用到云端 claude
> 详见 README.md

---

## 平台状态

```
v0.9.2 | 486 commits | 75 releases | 55 unit tests | 29 e2e tests | TSC clean | Ruff clean | Build ✓
```

---

## 待办

### 新功能

- [x] 消息内搜索 — 对话内容全文搜索 ✅ v0.9.2
- [x] 工作区模板 — 保存/复用 worker 配置 ✅ v0.9.2
- [x] 批量操作 — 多 worker 启停/删除 ✅ v0.9.2
- [x] Worker 日志查看器 ✅ v0.9.2
- [x] 安全加固 — skills权限验证, token刷新竞态, env遮罩, login自动登录 ✅ v0.9.2
- [x] UX 打磨 — SkillsPage加载状态+Modal, Profile错误处理, ExtPage竞态修复 ✅ v0.9.2
- [x] 对话批量删除 ✅ v0.9.2
- [x] 管理面板 CSV 用量导出 ✅ v0.9.2
- [x] Worker 资源监控历史图表 ✅ v0.9.2
- [x] 对话标签/分类管理 ✅ v0.9.2
- [x] 密码强度验证 + 注册限流 ✅ v0.9.2
- [x] 对话固定 (Pin) — 重要对话置顶 ✅ v0.9.2
- [x] Ctrl+Enter 快捷发送消息 ✅ v0.9.2
- [x] Worker 启动失败时显示 Docker 日志 ✅ v0.9.2
- [x] 应用代码到工作区文件 (apply diff) ✅ v0.9.2
- [x] Prompt 片段库 — 保存复用提示词 ✅ v0.9.2
- [x] Git clone 命令注入安全修复 + DB索引优化 ✅ v0.9.2
- [x] LoginPage 懒加载 ✅ v0.9.2
- [x] 系统广播/公告 (WebSocket推送) ✅ v0.9.2
- [x] 用量配额告警 (token超限通知) ✅ v0.9.2
- [x] Worker 定时调度 (自动启停) ✅ v0.9.2
- [x] 启动注入错误日志 + 对话重新生成 ✅ v0.9.2
- [x] 通知历史页面 ✅ v0.9.2
- [x] 对话导出 ZIP 批量下载 ✅ v0.9.2
- [x] 用户偏好设置 ✅ v0.9.2
- [x] 安全响应头 (CSP/X-Frame/XSS) ✅ v0.9.2
- [x] OAuth/SSO 登录 — GitHub/Google 框架 ✅ v0.9.2

### 优化

- [x] Rate limiter 多 worker 支持 — DB-backed 替代 Redis ✅ v0.9.2

---

## 已归档

| 内容 | 版本 |
|------|------|
| P1-P14 全 Phase + Playwright E2E + Terminal 深度优化 | v0.8.x |
| 对话持久化 + 多会话管理 + 文件操作 | v0.9.0 |
| 移动端响应式优化 (侧边栏自适应) | v0.9.1 |
| v0.9.2 全部功能 (详见下方) | v0.9.2 |

### v0.9.2 功能清单

| 类别 | 功能 |
|------|------|
| UX | Activity Feed (统一事件时间线), 会话搜索+导出, Dashboard预算仪表盘 |
| 实时 | WebSocket 通知推送 (通知铃铛+未读badge) |
| 协作 | 对话分享链接 (只读) |
| 安全 | 命令注入修复 (shlex.quote), Repo auth Fernet加密, 异常详情隐藏(生产), Rate limiter asyncio.Lock |
| 性能 | Docker SDK → run_in_executor异步, DB索引(token_usage/messages), N+1查询修复(3处) |
| Bug修复 | SystemSetting null-safety, terminal ping leak, closed DB session, MultiTerminal stale closure, terminal auto-reconnect, rate limiter memory leak |
| 部署 | Container idle timeout 5分钟倒数警告 |
