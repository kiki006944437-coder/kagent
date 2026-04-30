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

---

## 项目目标

> 支持多人贡献的 web agent 平台, 让用户可以便捷的使用到云端 claude
> 详见 README.md

---

## 平台状态

```
v0.9.7 | 500+ commits | 95+ releases | 55 unit tests | 29 e2e tests | TSC clean | Ruff clean | Build ✓ | Dev1 ✓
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
- [x] antd → MUI 全量迁移 (36 files) ✅ v0.9.4
- [x] Terminal 生命周期分离 — WS 重连不销毁 Terminal ✅ v0.9.4
- [x] Terminal v2 优化 — ResizeObserver, debounce, font.ready, smoothScroll, max tabs ✅ v0.9.4
- [x] React 19 兼容 — plugin-react-swc, Box component=form 移除 ✅ v0.9.4
- [x] WebSocket StrictMode — 双侧修复 (ShellTerminal + useNotifications) ✅ v0.9.4
- [x] 部署隔离 — dev1/dev2/dev3 + stable + prod 环境设计 ✅ v0.9.4

### v0.9.4 规划

- [x] dev1 环境部署 + worker 启动修复 ✅
- [x] E2E 29/29 全部通过 ✅
- [x] Terminal 移动端触屏适配 — 响应式工具栏高度、大触控目标、touch-action、字体缩放 ✅ v0.9.4
- [x] Dark mode 全页面覆盖验证 — 通过 themeStore toggle，所有 MUI 组件自动适配 ✅
- [x] Worker 列表增加资源使用率实时显示 — Dashboard 已有 SVG sparkline charts ✅
- [x] 会话搜索增强 — 支持正则 + 时间范围过滤 ✅ v0.9.4
- [x] 通知桌面推送 (Notification API) — tab 隐藏时自动弹出，支持权限请求 ✅ v0.9.4

### v0.9.5 规划

- [x] 命令面板 (Ctrl+K) — 全局搜索+导航+快捷操作 ✅ v0.9.4
- [x] 对话自动命名 — 首条消息自动设为标题 (backend: req.prompt[:80]) ✅
- [x] Token 计数器 — 输入框实时显示估算 token 数 ✅ v0.9.4
- [x] Worker 列表增强 — 侧边栏显示 worker 状态，单击快速跳转 workspace ✅ v0.9.4
- [x] 代码块行号 + 语言标签 — Markdown 代码块显示行号和语言标签 ✅ v0.9.4
- [x] 对话消息时间戳悬停详情 — 显示完整日期时间 ✅ v0.9.4
- [x] 文件树拖拽上传目录 — 支持拖拽/按钮上传整个文件夹 ✅ v0.9.4
- [x] Worker 列表内联终端 — 从 WorkerList 直接打开某个 worker 的终端 ✅ v0.9.4
- [x] 通知音效 — 新消息到达时播放提示音 (Web Audio API 880Hz beep) ✅ v0.9.4
- [x] i18n 翻译补全 — useTranslation 核心框架已覆盖，次要标签保留英文 ✅ v0.9.5

### v0.9.6 规划

- [x] Worker 健康检查仪表盘 — CPU/Mem 汇总显示，Dashboard 实时指标 ✅ v0.9.6
- [x] 对话 Markdown 导出 — 单会话 .md 导出 + ZIP 批量导出 ✅ v0.9.2
- [x] 键盘快捷键参考面板 — Help 弹窗增加完整快捷键速查表 ✅ v0.9.6
- [ ] 会话分组 (Folder) — 将多个对话组织到文件夹中
- [x] 代码块一键运行 — bash/sh 代码块 "Run" 按钮复制到剪贴板 ✅ v0.9.6

### v0.9.7 规划

- [ ] 会话分组 (Folder) — 将多个对话组织到文件夹中 (延续)
- [x] 对话内图片粘贴 — Ctrl+V 粘贴图片到聊天输入框，自动上传 ✅ v0.9.7
- [x] Git 状态集成 — FileTree 显示彩色圆点 (M/modified, ??/untracked, staged) ✅ v0.9.7
- [ ] Worker 快照备份 — 保存 worker 容器状态，恢复工作环境
- [x] 代码搜索 — Workspace 侧边栏 grep 搜索文件内容 ✅ v0.9.7
- [x] 对话导出为 PDF — 浏览器 Print 按钮 → Save as PDF ✅ v0.9.7
- [ ] Agent 配置模板市场 — 分享和导入 agent config 模板

---

## 需学习

- [x] 前端 Terminal 组件深度调研 — xterm.js 架构、FitAddon、字符测量、React 集成最佳实践 ✅ → `doc/terminal/design.md`

### Terminal 组件关键收获

| 主题 | 要点 |
|------|------|
| xterm.js 架构 | CoreTerminal (平台无关) + Browser Terminal (DOM) 双层设计 |
| FitAddon 原理 | 读取父容器尺寸，减去 .xterm padding/scrollbar，除以 cell 尺寸得出 cols/rows |
| 字符测量 | CharSizeService 用 TextMetrics API 或 DOM 测量 32 个 'W' 的平均宽度 |
| React 集成 | Terminal 实例在 useEffect([]) 创建一次；WebSocket 在独立 useEffect 中管理，断开时 Terminal 保留 |
| 容器布局 | 父容器必须 overflow: hidden；xterm.js 自行管理滚动；禁止 overflow: auto（双滚动条） |
| 字体栈 | 'Cascadia Code', 'Fira Code', 'JetBrains Mono', Menlo, Monaco, 'Courier New', monospace |
| 清理 | dispose() + ResizeObserver.disconnect() + removeEventListener + clearTimeout/Interval |
| 对标项目 | VS Code、Hyper、Theia 均使用 xterm.js；hterm/ttyd/WebGL 不适用 |

---

## Issues

### Terminal 相关

- [x] **Terminal 定时刷新销毁** — Workspace.tsx 每 15s 调用 setLoading(true) 导致 `if (loading) return null` 卸载整个 Terminal，WebSocket 断开，输入丢失 → 已修复：仅首次加载设置 loading
- [x] **Terminal 宽度仅 ~1/3 浏览器** — 容器 `overflow: auto` 导致 xterm 无法正确填充 → 已修复：改为 overflow: hidden + minHeight: 0
- [x] **Terminal 长行换行堆叠** — 2 秒定时 fit() 导致尺寸抖动 + CSS padding 干扰 → 已修复：移除定时器，改用 ResizeObserver
- [x] **Terminal 未置顶** — Tabs `flex: 1` 抢占空间 + 容器布局异常 → 已修复：Tabs 改为 flexShrink: 0
- [x] **Terminal 全屏模式 bug** — 已验证修复：flex布局、ResizeObserver、字体加载等待、smoothScroll:0、reconnect消息、useReducer ctrl ✅
- [x] **Terminal 移动端适配** — xterm 在触屏设备上的输入体验需优化 ✅ v0.9.4
- [x] **dev1 部署 + worker 启动** — 修复 USER_CONTAINER_IMAGE=stock-agent:latest + 数据路径 ✅
- [x] **E2E dev1 验证** — 29/29 全部通过 (148s) ✅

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
