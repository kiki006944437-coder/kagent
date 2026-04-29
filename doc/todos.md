# doc/todos.md

开发准则
- 当前上下文消耗接近 70% 时，执行 `/compact`, 确保任务聚焦
- 确保 doc/todos.md 不超过 500 行, 优先归档已经实现的功能到 doc/vN.M.M 目录中
- 自主迭代版本号, 切开发分支 dev_vx.x.x , 并且 tag 经过验证的分支到 vN.X.Y
- 每次开发完独立新功能都commit 并提交
- 每10次 commit / 所有已有新功能开发完成后, 进行一次实际的部署，和问题修复
- 没有新需求时, 循环执行以下步骤:
   - 根据项目目标README.md 思考其他能够优化用户体验的功能与需求
   - review 代码，进行全局优化
   - e2e 验证功能，确保功能都正常

---

项目目标 README.md
支持多人贡献的 web agent 平台, 让用户可以便捷的使用到云端 claude

---

## 平台状态

```
v0.2.3 | 333 commits | 10 releases | 28 tests | TSC clean | Ruff clean | Build ✓
API: 12/12 endpoints 200 | SPA: 200 | Health: OK | Workers: 1
```

## 已实现功能 (归档至 v0.2.x)

| 模块 | 功能 |
|------|------|
| Auth | JWT+bcrypt · 注册/登录 · admin/user角色切换 |
| Worker | 多容器/用户 · 自动注入(settings+skills+env+repos) · 配额管控 · 资源监控 · Uptime · Clone · Recover |
| QA | SSE流式 · 思考可视化 · 会话历史侧边栏 · 智能错误提示 |
| Dev Mode | 文件树 · 会话管理 · @file引用 · Content压缩 |
| Terminal | xterm.js+tmux · 彩色PS1 · 会话持久化 · 多tab · 全屏 · Worker快速切换 · Flexbox自适应 |
| Agent Config | 多配置 · 测试连接 · settings.json同步 · 多模型字段 |
| Env | 分组CRUD · Worker/Terminal注入 · 草稿保存 · Publish to Ext |
| Skills | CAS存储 · 上传(tar.gz/zip) · 分组管理 · Worker部署/回传 · Publish |
| Repo | SSH/HTTP凭证 · 仓库CRUD · clone/push验证 · Worker多选克隆 |
| Ext | 发布/导入 skills·configs·env · 自动脱敏 · My Publications管理 |
| Admin | 用户/Worker/存储/Token监控 · 配额管理UI · 日期范围选择器 |
| i18n | 中/英文切换 · antd locale联动 · 默认英文 |
| UX | Dashboard引导向导 · Setup追踪 · Quick Start · Help对话框(?) · 面包屑 · 页面标题 · Worker快速切换 |
| Deploy | 生产Dockerfile · SPA单进程服务 · Vite分包优化 · UTF-8/Shanghai时区 |

## 待办 (v0.3.0+)

- [ ] 团队协作: 共享Worker模板、实时通知
- [ ] Worker模板: 保存完整配置为可复用模板
- [ ] Activity Feed: 团队动态时间线
- [ ] 移动端响应式优化
- [ ] WebSocket 通知推送
- [ ] 生产环境部署文档
