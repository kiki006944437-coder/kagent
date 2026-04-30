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

----


梳理解决以下问题

引入类似 Selenium 的静默web自动测试框架， 确保能够覆盖 web 页面功能检查，发现更多用户交互缺陷

issue - 用户体验致命缺陷，请你对 terminal 进行深度优化

修复登录失败，增加对于前端的静态检查 修复问题
login:2 Uncaught TypeError: Cannot read properties of undefined (reading 'register')
    at login:2:79
    at HTMLDivElement.onreset (login:2:300)
(匿名) @ login:2
onreset @ login:2
react-dom-client.development.js:28004 Download the React DevTools for a better development experience: https://react.dev/link/react-devtools
App.tsx:49 ⚠️ React Router Future Flag Warning: React Router will begin wrapping state updates in `React.startTransition` in v7. You can use the `v7_startTransition` future flag to opt-in early. For more information, see https://reactrouter.com/v6/upgrading/future#v7_starttransition.
warnOnce @ deprecations.ts:9
logDeprecation @ deprecations.ts:14
logV6DeprecationWarnings @ deprecations.ts:26
(匿名) @ index.tsx:816
react_stack_bottom_frame @ react-dom-client.development.js:25989
runWithFiberInDEV @ react-dom-client.development.js:871
commitHookEffectListMount @ react-dom-client.development.js:13249
commitHookPassiveMountEffects @ react-dom-client.development.js:13336
commitPassiveMountOnFiber @ react-dom-client.development.js:15484
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15504
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15718
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15718
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15476
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15718
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15476
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15718
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15718
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15476
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15476
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15476
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15718
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15519
flushPassiveEffects @ react-dom-client.development.js:18432
flushPendingEffects @ react-dom-client.development.js:18358
performSyncWorkOnRoot @ react-dom-client.development.js:18969
flushSyncWorkAcrossRoots_impl @ react-dom-client.development.js:18814
flushSpawnedWork @ react-dom-client.development.js:18334
commitRoot @ react-dom-client.development.js:17955
commitRootWhenReady @ react-dom-client.development.js:16824
performWorkOnRoot @ react-dom-client.development.js:16722
performWorkOnRootViaSchedulerTask @ react-dom-client.development.js:18957
performWorkUntilDeadline @ scheduler.development.js:45
<BrowserRouter>
(匿名) @ react-jsx-dev-runtime.development.js:335
(匿名) @ App.tsx:49
react_stack_bottom_frame @ react-dom-client.development.js:25904
renderWithHooksAgain @ react-dom-client.development.js:7762
renderWithHooks @ react-dom-client.development.js:7674
updateFunctionComponent @ react-dom-client.development.js:10166
beginWork @ react-dom-client.development.js:11778
runWithFiberInDEV @ react-dom-client.development.js:871
performUnitOfWork @ react-dom-client.development.js:17641
workLoopSync @ react-dom-client.development.js:17469
renderRootSync @ react-dom-client.development.js:17450
performWorkOnRoot @ react-dom-client.development.js:16504
performWorkOnRootViaSchedulerTask @ react-dom-client.development.js:18957
performWorkUntilDeadline @ scheduler.development.js:45
<App>
(匿名) @ react-jsx-dev-runtime.development.js:335
(匿名) @ main.tsx:10
App.tsx:49 ⚠️ React Router Future Flag Warning: Relative route resolution within Splat routes is changing in v7. You can use the `v7_relativeSplatPath` future flag to opt-in early. For more information, see https://reactrouter.com/v6/upgrading/future#v7_relativesplatpath.
warnOnce @ deprecations.ts:9
logDeprecation @ deprecations.ts:14
logV6DeprecationWarnings @ deprecations.ts:37
(匿名) @ index.tsx:816
react_stack_bottom_frame @ react-dom-client.development.js:25989
runWithFiberInDEV @ react-dom-client.development.js:871
commitHookEffectListMount @ react-dom-client.development.js:13249
commitHookPassiveMountEffects @ react-dom-client.development.js:13336
commitPassiveMountOnFiber @ react-dom-client.development.js:15484
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15504
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15718
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15718
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15476
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15718
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15476
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15718
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15718
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15476
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15476
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15476
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15718
recursivelyTraversePassiveMountEffects @ react-dom-client.development.js:15439
commitPassiveMountOnFiber @ react-dom-client.development.js:15519
flushPassiveEffects @ react-dom-client.development.js:18432
flushPendingEffects @ react-dom-client.development.js:18358
performSyncWorkOnRoot @ react-dom-client.development.js:18969
flushSyncWorkAcrossRoots_impl @ react-dom-client.development.js:18814
flushSpawnedWork @ react-dom-client.development.js:18334
commitRoot @ react-dom-client.development.js:17955
commitRootWhenReady @ react-dom-client.development.js:16824
performWorkOnRoot @ react-dom-client.development.js:16722
performWorkOnRootViaSchedulerTask @ react-dom-client.development.js:18957
performWorkUntilDeadline @ scheduler.development.js:45
<BrowserRouter>
(匿名) @ react-jsx-dev-runtime.development.js:335
(匿名) @ App.tsx:49
react_stack_bottom_frame @ react-dom-client.development.js:25904
renderWithHooksAgain @ react-dom-client.development.js:7762
renderWithHooks @ react-dom-client.development.js:7674
updateFunctionComponent @ react-dom-client.development.js:10166
beginWork @ react-dom-client.development.js:11778
runWithFiberInDEV @ react-dom-client.development.js:871
performUnitOfWork @ react-dom-client.development.js:17641
workLoopSync @ react-dom-client.development.js:17469
renderRootSync @ react-dom-client.development.js:17450
performWorkOnRoot @ react-dom-client.development.js:16504
performWorkOnRootViaSchedulerTask @ react-dom-client.development.js:18957
performWorkUntilDeadline @ scheduler.development.js:45
<App>
(匿名) @ react-jsx-dev-runtime.development.js:335
(匿名) @ main.tsx:10


http://192.168.31.101:5173/workers/b630cc05-1487-4132-a8ca-62e1cb69b252/workspace/terminal
重点修复 terminal 的各种 bug
- 当前 terminal 会定时重新连接， 丢失输出
- 无法输入数字 1，导致页面卡住
- 无法输入各种快捷键指令
   - 尽可能支持各种快捷键输入，ctrl+b ，d 等指令组合, 不能支持各种快捷键，会导致shell 系统可用性大幅度降低
   - 实在无法输入的快捷键组合指令， 请设计 一个 下框菜单，可以按钮输入快捷键
   - 增加 ctrl 的激活按钮，点击一下相当于持续摁下 ctrl ， 再次点击取消激活
- terminal  宽度 只有 浏览器 1半就回 换行， 宽度 太小， 请自适应浏览器真实宽度(不用实时，比如 每秒检查 浏览器宽度是否发生变化)
- 各种角度优化 terminal 的可用性和用户体验
- 


---

## 平台状态

```
v0.8.3 | 378 commits | 67 releases | 28 tests | TSC clean | Ruff clean | Build ✓ | Playwright E2E
```

## 已实现功能 (归档至 v0.8.x)

全功能完成 + Playwright E2E自动化测试 + Terminal深度优化(Bug修复/Ctrl按钮/快捷键防护/Flexbox自适应)

## 待办 (v0.6.0+)

- [ ] 生产环境部署文档 & 监控告警
- [ ] 移动端响应式优化
- [ ] Activity Feed: 团队动态时间线
- [ ] 移动端响应式优化
- [ ] WebSocket 通知推送
- [ ] 生产环境部署文档
