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
v0.5.5 | 357 commits | 36 releases | 28 tests | TSC clean | Ruff clean | Build ✓
```

## 已实现功能 (归档至 v0.5.x)

全功能完成。详见 git tag 历史: v0.1.0 → v0.5.5 (36 releases)

## 待办 (v0.6.0+)

- [ ] 生产环境部署文档 & 监控告警
- [ ] 移动端响应式优化
- [ ] Activity Feed: 团队动态时间线
- [ ] 移动端响应式优化
- [ ] WebSocket 通知推送
- [ ] 生产环境部署文档
