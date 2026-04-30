# doc/todos.md

开发准则
- 当前上下文消耗接近 70% 时，执行 `/compact`, 确保任务聚焦
- 不断完善产品，永不停止
- 确保 doc/todos.md 不超过 500 行, 优先归档已经实现的功能到 doc/vN.M.M 目录中
- 自主迭代版本号, 切开发分支 dev_vx.x.x , 并且 tag 经过验证的分支到 vN.X.Y
- 每次开发完独立新功能都commit 并提交
- 每10次 commit / 所有已有新功能开发完成后, 进行一次实际的部署，和问题修复
- 没有新需求时, 循环执行以下步骤:
   - 根据项目目标README.md 思考其他能够优化用户体验的功能与需求，
     - 自主更新 doc/todos.md
   - review 代码，进行全局优化
     - 记录 issue
   - e2e 验证功能，确保功能都正常
- 实在无法自行解决的问题记录在 doc/block.md

---

项目目标 README.md
支持多人贡献的 web agent 平台, 让用户可以便捷的使用到云端 claude

----

## 修复状态

| 问题 | 状态 |
|------|------|
| Playwright E2E 自动测试框架 | ✅ v0.8.2 |
| Terminal 深度优化 (字体重建/快捷键/Ctrl按钮/宽度自适应) | ✅ v0.7.7-v0.7.8 |
| 登录失败 (DB连接池耗尽) | ✅ v0.8.7 |
| React Router v7 警告 | ✅ v0.8.8 |

---

## 平台状态

```
v0.9.1 | 383 commits | 75 releases | 28 tests | TSC clean | Ruff clean | Build ✓ | Playwright E2E
```

## 已实现功能 (归档至 v0.8.x)

全功能完成 + Playwright E2E自动化测试 + Terminal深度优化(Bug修复/Ctrl按钮/快捷键防护/Flexbox自适应)

## 待办 (v0.6.0+)

- [x] 移动端响应式优化 (侧边栏自适应 ✅ v0.9.1, 表格滚动已有)
- [ ] Activity Feed
- [ ] WebSocket 通知推送
