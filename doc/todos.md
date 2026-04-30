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
- 将实在无法自行解决的问题记录在 doc/block.md 中

---

## 项目目标

> 支持多人贡献的 web agent 平台, 让用户可以便捷的使用到云端 claude
> 详见 README.md

---

## 平台状态

```
v0.9.2 | 383 commits | 75 releases | 28 tests | TSC clean | Ruff clean | Build ✓ | Playwright E2E
```

---

## 待办

### 新功能

- [x] Activity Feed — 用户操作时间线 ✅ v0.9.2
- [x] 会话搜索 + 导出 — 客户端搜索已实现, 服务端搜索已添加, 导出 MD/JSON ✅ v0.9.2
- [x] WebSocket 通知推送 — 实时推送系统通知 ✅ v0.9.2
- [x] 对话分享链接 — 团队协作查看共享对话 ✅ v0.9.2
- [x] Token Usage DB 索引 (`recorded_at`) ✅ v0.9.2
- [x] Messages 复合索引 (`conversation_id, created_at`) ✅ v0.9.2
- [x] Global exception handler — 生产环境隐藏内部细节 ✅ v0.9.2

### 优化 (未完成)

- [x] Docker SDK 调用 → `run_in_executor` ✅ v0.9.2 (container层完成, conversation/terminal待处理)
- [x] Repo auth credentials 加密 ✅ v0.9.2

### 优化 (未完成)

- [ ] Rate limiter → Redis (支持多 worker)

---

## 已归档

| 内容 | 版本 |
|------|------|
| P1-P14 全 Phase + Playwright E2E + Terminal 深度优化 | v0.8.x |
| 对话持久化 + 多会话管理 + 文件操作 | v0.9.0 |
| 移动端响应式优化 (侧边栏自适应) | v0.9.1 |
| 版本号同步修复 + SystemSetting null-safety + Dashboard UX (Setup Progress/错误保持/停止确认/菜单优化/监控分页) | v0.9.2 |
| Playwright E2E 自动测试框架 | v0.8.2 |
| 登录失败 (DB连接池耗尽) | v0.8.7 |
| React Router v7 警告 | v0.8.8 |
