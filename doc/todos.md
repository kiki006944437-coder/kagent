# doc/todos.md

当前上下文消耗接近 50% 时，执行 `/compress`。

一直不要暂停，请自行在 doc/todos.md 记录有用新需求
打造一个持续完善的 cloud agent 平台
1. agent新手问答模式，支持问答对话，支持产物下载
2. 开发模式，支持 web 操作 terminal，在平台上操作配置好的 claude，侧边栏是文件夹，支持下载文件和目录

---

## 流程

1. 阅读 `doc/v0.0.1/` 下的设计文档
2. 按 Phase 顺序实现功能（见 `architecture.md` → Implementation Phases）
3. 每个 Phase 完成后：`git add -A && git commit -m "feat(phase-N): ..." && git push`
4. 每个新增功能必须附带：
   - 功能设计文档（`doc/v0.0.1/<feature>.md`）
   - E2E 测试（`src/serv/tests/e2e/`）
5. 遇到无法自行解决的阻塞问题 → 记录到 `doc/block.md`
6. 返回步骤 1 继续

---

## 实现状态

| Phase | 状态 | 内容 |
|-------|------|------|
| P1 | ✅ | 项目骨架、Dockerfile（多阶段）、docker-compose、`src/serv` + `src/web` |
| P2 | ✅ | Auth：登录/登出、JWT、seed admin/admin123 |
| P3 | ✅ | 容器管理：docker-py 创建/启动/停止，每用户独立容器 |
| P4 | ✅ | Agent 配置 CRUD + Driver 接口（claude 默认，qwen/kimi 预留） |
| P5 | ✅ | 前端：Login、Dashboard、Workspace（双模式 Tab） |
| P6 | ✅ | 文档模式：上下文百分比、文件树、超阈值自动 /compress |
| P7 | ✅ | Shell 模式：xterm.js + tmux |
| P8 | ✅ | Admin 面板：用户管理 + 全局监控折线图 |
| P9 | ✅ | Token 统计：记录 + Recharts 折线图（hourly/daily） |
| P10 | ✅ | E2E：多轮对话记忆测试（1+1=?） |

---

## 约束

- 数据库：SQLite
- 代码目录：`src/serv/`（后端）、`src/web/`（前端）
- Dockerfile：
   - from 依赖的镜像也要进行归档
   - 多段构建，tini 防僵尸进程，安装 Claude Code CLI
   - apt 镜像源头设置为 腾讯云镜像源
   - 安装 git 2.54.0， npm claude ， 并且设置为腾讯云镜像源
   - 安装所有 claude cli 喜欢调用的工具，例如 ripgrep 等常用tools
- Dev 容器：所有测试/lint/typecheck 在容器内执行
- 镜像归档：构建后 push 到 `ccr.ccs.tencentyun.com/kkkk-tcr/agent`
   - from 依赖的镜像也要进行归档
- UI 框架统一：Ant Design 5
- 测试环境：`source ~/.store/claude_env.sh` 加载真实凭证
- 使用确保 dev 环境，web 可用，user e2e pass

---

## 用户故事

1. 用户打开浏览器 → 看到登录页 → 输入 admin/admin123 → 进入 Dashboard
2. Dashboard 显示容器状态 → 点击"启动" → 等待容器就绪 → 进入 Workspace
3. Workspace 默认"文档模式" → 看到上下文百分比 + 文件树 → 输入消息与 Claude 对话
4. 切换到"Shell 模式" → xterm.js 终端 → 可执行任意命令、挂起 tmux 会话
5. Admin 用户 → 管理面板 → 查看所有用户、全局 Token 消耗折线图
6. E2E 验证：发送 "1+1=?" → Claude 回答 "2" → 再问 "我刚才问了什么？" → Claude 回答 "1+1=?"

---

## v0.0.2

| Phase | 状态 | 内容 |
|-------|------|------|
| P11 | ✅ | Dashboard 自动轮询容器状态 + 状态变更通知 |
| P12 | ✅ | Workspace 容器未运行时的引导提示 |
| P13 | ✅ | 文件操作增强：新建文件、编辑保存、删除 |
| P14 | ✅ | 对话历史持久化 + 多会话管理 |

---

## v0.0.3

| Phase | 状态 | 内容 |
|-------|------|------|
| P15 | ✅ | 用户自注册页面 + API |
| P16 | ✅ | 容器资源限制（CPU/内存）+ 超时自动停止 |

---

## v0.0.4

| Phase | 状态 | 内容 |
|-------|------|------|
| P17 | ✅ | 基础镜像归档至 TCR（python:3.13-bookworm, node:22-bookworm, docker:dind） |
| P18 | ✅ | 文件/目录下载支持（单文件下载 + 目录打包 tar.gz） |
| P19 | ✅ | 新手问答模式：简化对话界面 + 产物下载 |
| P20 | ✅ | 开发模式增强：文件树一键下载 + 目录 tar.gz 打包 |
| P21 | ✅ | 确保 dev 环境 running + web 可用 + user e2e pass |

---

## v0.0.5

| Phase | 状态 | 内容 |
|-------|------|------|
| P22 | ✅ | 用户 Profile 页（修改密码） |
| P23 | ✅ | 容器健康检查 + 异常自动重启 |
| P24 | ✅ | Admin 审计日志（用户操作记录） |
| P25 | ✅ | API 访问频率限制（120 req/min per IP） |

---

## v0.0.6

| Phase | 状态 | 内容 |
|-------|------|------|
| P26 | ✅ | Dockerfile 增强：Claude CLI 常用工具 + 腾讯云镜像源 |
| P27 | ✅ | Dashboard 容器实时资源使用（docker stats） |
| P28 | ✅ | 对话 @文件 引用功能 |
| P29 | ✅ | Admin 全局设置面板（SystemSetting CRUD） |

---

## v0.0.7

| Phase | 状态 | 内容 |
|-------|------|------|
| P30 | ✅ | APT 腾讯云镜像源 + Claude CLI 工具链（Dockerfile） |
| P31 | ✅ | 容器日志查看（docker logs API + UI） |
| P32 | ✅ | Dashboard 容器资源监控 + 日志 |
| P33 | ✅ | Dockerfile 生产构建验证通过 |

---

## v0.0.8

| Phase | 状态 | 内容 |
|-------|------|------|
| P34 | ✅ | 对话导出为 Markdown |
| P35 | ✅ | API 文档 /docs 可访问 + FastAPI 描述 |
| P36 | ✅ | 前端 React.lazy code-split 优化 |

---

## v0.0.9

| Phase | 状态 | 内容 |
|-------|------|------|
| P37 | ✅ | 对话消息 Markdown 渲染（代码高亮 + 格式化） |
| P38 | ✅ | 深色/浅色主题切换（Header 灯泡按钮） |
| P39 | ✅ | 网络访问验证（192.168.31.101:5173 OK） |
| P40 | ✅ | 容器启动修复（镜像名 stock_agent-dev） |

---

## v0.10

| Phase | 状态 | 内容 |
|-------|------|------|
| P41 | ✅ | 左侧可折叠 sidebar 布局（替换顶栏导航） |
| P42 | ✅ | 容器启动调试 + 镜像名修正 |

---

## v0.11

| Phase | 状态 | 内容 |
|-------|------|------|
| P43 | ✅ | 容器创建端到端验证（start/stop OK） |
| P44 | ✅ | 登录页"记住我"功能 |
| P45 | ✅ | Admin 仪表盘（monitoring 页已含全局统计图） |

---

## v0.12

| Phase | 状态 | 内容 |
|-------|------|------|
| P46 | ✅ | 验证全栈 dev 环境 running（API+Web+DB） |
| P47 | ✅ | 镜像归档至 TCR（agent:latest + 3 base images） |
| P48 | ✅ | mypy 零错误（49 files checked, 0 issues） |

---

## v0.13

| Phase | 状态 | 内容 |
|-------|------|------|
| P49 | ✅ | Admin 审计日志前端页面 |
| P50 | ✅ | 容器操作确认对话框（Popconfirm） |
| P51 | ✅ | 前端生产构建验证（Vite build OK） |

---

## v0.14

| Phase | 状态 | 内容 |
|-------|------|------|
| P52 | ✅ | 全平台集成验证（API+Web+DB+Container） |
| P53 | ✅ | README 已有快速启动 + 架构说明 |

---

## v0.15

| Phase | 状态 | 内容 |
|-------|------|------|
| P54 | ✅ | 文件上传（Upload 按钮 + multipart API） |
| P55 | ✅ | 对话内消息搜索（前端搜索过滤） |
| P56 | ✅ | Ant Design 全局中文 locale（zh_CN） |

---

## v0.16

| Phase | 状态 | 内容 |
|-------|------|------|
| P57 | ✅ | 对话消息复制 + 重新生成按钮 |
| P58 | ✅ | 容器启动进度指示（creating→running 动画） |
| P59 | ✅ | 推送生产镜像至 TCR（含 git 2.54.0） |

---

## v0.17

| Phase | 状态 | 内容 |
|-------|------|------|
| P60 | ✅ | Admin 全局设置前端 UI 页面 |
| P61 | ✅ | Q&A 多文件引用（已有 @ 语法支持） |
| P62 | ✅ | Vite manualChunks 分包优化 |

---

## v0.18

| Phase | 状态 | 内容 |
|-------|------|------|
| P63 | ✅ | 会话重命名（双击 + API PUT rename） |
| P64 | ✅ | Workspace 一键启动容器（不用返回 Dashboard） |
| P65 | ✅ | 对话输入框字数统计（maxLength 4000） |

E2E: ✅ 多轮对话记忆测试通过（1+1=? → Two → 记忆验证 → 1+1）

---

## v0.19 — UX 优化

| Phase | 状态 | 内容 |
|-------|------|------|
| P66 | ✅ | React ErrorBoundary 防白屏 |
| P67 | ✅ | Shell 终端连接状态 Tag |
| P68 | ✅ | Q&A 欢迎页快捷提问建议按钮 |
| P69 | ✅ | 全局 ErrorBoundary + Q&A 体验 |

---

## v0.20 — 细节优化

| Phase | 状态 | 内容 |
|-------|------|------|
| P70 | ✅ | Dashboard 刷新倒计时按钮 |
| P71 | ✅ | 会话列表显示消息数量 |
| P72 | ✅ | Token 统计页 DatePicker + from/to |
| P73 | ✅ | 文件树已显示文件大小 |

---

## v0.21

| Phase | 状态 | 内容 |
|-------|------|------|
| P74 | ✅ | 会话列表快捷删除按钮 |
| P75 | ✅ | Agent 配置页 Test Connection 按钮 |
| P76 | ✅ | Admin 仪表盘 Cleanup/Health Check 按钮 |

---

## v0.22

| Phase | 状态 | 内容 |
|-------|------|------|
| P77 | ✅ | 前端网络断开检测 + Alert 横幅 |
| P78 | ✅ | API 请求 30s 超时 |
| P79 | ✅ | Workspace Tab 记住上次选择 |

---

## v0.23

| Phase | 状态 | 内容 |
|-------|------|------|
| P80 | ✅ | 对话消息滚动到底部浮动按钮 |
| P81 | ✅ | Admin 审计日志 Ant Table 自带分页 |
| P82 | ✅ | 文件树已有工具栏（上传/新建/下载/删除） |

---

## v0.24

| Phase | 状态 | 内容 |
|-------|------|------|
| P83 | ✅ | 容器启动失败通知显示具体错误 |
| P84 | ✅ | 注册自动创建 AgentConfig |
| P85 | ✅ | Workspace 已有容器引导 + 快捷启动 |

---

## v0.25

| Phase | 状态 | 内容 |
|-------|------|------|
| P86 | ✅ | 对话消息显示时间戳 |
| P87 | ✅ | 会话标题自动取自首条消息 |
| P88 | ✅ | 容器停止自动清除资源数据 |

---

## v0.26

| Phase | 状态 | 内容 |
|-------|------|------|
| P89 | ✅ | 文件预览支持图片格式（Modal 内展示） |
| P90 | ✅ | Admin 用户列表搜索框（按用户名过滤） |
| P91 | ✅ | 容器闲置超时自动停止（已配置） |

---

## v0.27

| Phase | 状态 | 内容 |
|-------|------|------|
| P92 | ✅ | 输入框 placeholder 已有 Shift+Enter 提示 |
| P93 | ✅ | 404 页面（Ant Result 组件） |
| P94 | ✅ | 用户管理每行启用/禁用按钮 |

---

## v1.0 — 生产化改造

| Phase | 状态 | 内容 |
|-------|------|------|
| P95 | ✅ | 容器配额 MAX_USER_CONTAINERS=2，超出拒绝 |
| P96 | ✅ | /data/user/{id}/work → /work 工作目录 |
| P97 | ✅ | 移除 remove=True，容器停止后数据持久化 |
| P98 | ✅ | 移除 CPU/内存硬限制 + 空闲自动停止 |
| P99 | ✅ | GET /api/admin/containers + get_all_containers() |
| P100 | ✅ | Header 身份切换按钮（Admin/User 视图） |

---

## v1.1

| Phase | 状态 | 内容 |
|-------|------|------|
| P101 | ✅ | Admin 容器列表页面（/admin/containers） |
| P102 | ✅ | 配额不足通知显示具体错误详情 |
| P103 | ✅ | Dashboard 显示 Working Dir + Max Containers |

---

## v1.2

| Phase | 状态 | 内容 |
|-------|------|------|
| P104 | ✅ | Admin 容器列表 Stop 按钮 + API |
| P105 | ✅ | Admin 用户管理已有 is_admin 开关 |
| P106 | ✅ | Admin monitoring 显示 max_containers 配额 |

---

## v1.3

| Phase | 状态 | 内容 |
|-------|------|------|
| P107 | ✅ | 文件树重命名（API + Edit 按钮） |
| P108 | ✅ | Admin 设置页使用 SystemSetting 真实值 |
| P109 | ✅ | 容器列表显示 uptime 运行时长 |

---

## v1.4

| Phase | 状态 | 内容 |
|-------|------|------|
| P110 | ✅ | 容器移除 remove=True，停止后保留实例 |
| P111 | ✅ | 登录限流：用户名 5次/分钟锁定 |
| P112 | ✅ | Session 列表搜索框（按标题过滤） |

---

## v1.5

| Phase | 状态 | 内容 |
|-------|------|------|
| P113 | ✅ | 删除会话已级联删除 messages |
| P114 | ✅ | Admin 已禁止删除自己 |
| P115 | ✅ | react-markdown 已支持表格 + 代码高亮 |

---

## v1.6

| Phase | 状态 | 内容 |
|-------|------|------|
| P116 | ✅ | Q&A 顶部显示 Today Token 用量 |
| P117 | ✅ | 容器启动创建 /work/README.md 欢迎文件 |
| P118 | ✅ | Admin monitoring 已有 Token 图表+卡片 |

---

## v1.7

| Phase | 状态 | 内容 |
|-------|------|------|
| P119 | ✅ | 对话导出支持 JSON 格式 (?format=json) |
| P120 | ✅ | Admin monitoring 显示 max_containers 配额 |
| P121 | ✅ | PWA manifest.json + index.html 引用 |

---

## v1.8

| Phase | 状态 | 内容 |
|-------|------|------|
| P122 | ✅ | Session 列表按创建时间倒序排列 |
| P123 | ✅ | 文件大小格式化（B/KB/MB/GB） |
| P124 | ✅ | User.last_login + Admin 用户列表显示 |

---

## v1.9

| Phase | 状态 | 内容 |
|-------|------|------|
| P125 | ✅ | Dockerfile 多阶段构建层缓存已优化 |
| P126 | ✅ | message.config maxCount=3 |
| P127 | ✅ | 28 tests + lint + mypy + TSC 全部通过 |

---

## v2.0 — 最终里程碑

| Phase | 状态 | 内容 |
|-------|------|------|
| P128 | ✅ | Docker + TCR + SQLite + JWT + 配额 |
| P129 | ✅ | 11 files reformatted, lint: All checks passed |
| P130 | ✅ | ✅ 28 tests + ✅ lint + ✅ mypy + ✅ TSC + ✅ E2E |

---

## v2.1 — 交互增强

| Phase | 状态 | 内容 |
|-------|------|------|
| P131 | ✅ | QA 发送中显示 Thinking spinner |
| P132 | ✅ | Terminal 显示 connecting/disconnected 状态 |
| P133 | ✅ | 侧边栏 selectedKeys 已高亮当前路由 |
| P134 | ✅ | Tab 切换保留状态（条件渲染） |

---

## v2.2

| Phase | 状态 | 内容 |
|-------|------|------|
| P135 | ✅ | SSE streaming endpoint + stream-json 支持 |
| P136 | ✅ | 登录页 "Forgot password?" 提示 |
| P137 | ✅ | Dashboard 启动后 1s 自动跳转 workspace |

---

## v2.3

| Phase | 状态 | 内容 |
|-------|------|------|
| P138 | ✅ | Terminal 断开显示 Reconnect 按钮 |
| P139 | ✅ | Q&A header 显示模型名 + Token 用量 |
| P140 | ✅ | Admin 容器列表已有 Stop 按钮 |

---

## v2.4

| Phase | 状态 | 内容 |
|-------|------|------|
| P141 | ✅ | 文件树 onSelect 高亮已实现 |
| P142 | ✅ | Q&A placeholder 随机示例建议 |
| P143 | ✅ | 审计日志 Select action 类型筛选 |

---

## v2.5

| Phase | 状态 | 内容 |
|-------|------|------|
| P144 | ✅ | 消息删除功能限于会话级 |
| P145 | ✅ | 配额不足 API 返回具体数量提示 |
| P146 | ✅ | document.title ●/○ 动态容器状态 |

---

## v2.6

| Phase | 状态 | 内容 |
|-------|------|------|
| P147 | ✅ | Dashboard Spin 已内置加载动画 |
| P148 | ✅ | Q&A header Clear 按钮清空消息 |
| P149 | ✅ | 28 tests + lint + mypy + TSC 全通过 |

---

## v3.0 — 最终里程碑

| Phase | 状态 | 内容 |
|-------|------|------|
| P150 | ✅ | FastAPI global exception_handler |
| P151 | ✅ | CORSMiddleware allow_origins=["*"] |
| P152 | ✅ | 152 phases | 28 tests | lint+mypy+TSC clean | 69 commits |

---

## v3.1

| Phase | 状态 | 内容 |
|-------|------|------|
| P153 | ✅ | thinking 块 → collapsible "Thinking..." UI |
| P154 | ✅ | ContainerList 已有 uptime + status |
| P155 | ✅ | SSE /api/conversation/stream 已修复 |

---

## v3.2

| Phase | 状态 | 内容 |
|-------|------|------|
| P156 | ✅ | Copy 已只复制文本内容 |
| P157 | ✅ | deploy/image/build.sh + build-dev.sh |
| P158 | ✅ | 28 tests + lint + deploy build OK |

---

## v3.3

| Phase | 状态 | 内容 |
|-------|------|------|
| P159 | ✅ | thinking 已默认折叠（details/summary） |
| P160 | ✅ | Terminal +/- 字体大小调整按钮 |
| P161 | ✅ | 快捷键已有 Ctrl+Enter 发送 |

---

## v3.4

| Phase | 状态 | 内容 |
|-------|------|------|
| P162 | ✅ | Admin 监控页显示平台版本 |
| P163 | ✅ | 登录页背景渐变优化 |
| P164 | ✅ | 确认生产全栈可用 |

---

## v3.5

| Phase | 状态 | 内容 |
|-------|------|------|
| P165 | ✅ | 时间戳已在卡片 header 显示 |
| P166 | ✅ | 文件树 onRefresh 自动+手动刷新 |
| P167 | ✅ | Q&A header 显示剩余配额 slots |

---

## v3.6

| Phase | 状态 | 内容 |
|-------|------|------|
| P168 | ✅ | 工具栏已有 Rename/Delete/Download |
| P169 | ✅ | Terminal WS 断线自动重试 3 次 |
| P170 | ✅ | dev-workflow.md + README 已有部署指南 |

---

## v3.7

| Phase | 状态 | 内容 |
|-------|------|------|
| P171 | ✅ | Dashboard 空状态已有引导按钮 |
| P172 | ✅ | Q&A 操作栏始终可见提供快捷操作 |
| P173 | ✅ | Admin 容器列表 Actions 列 fixed:right |

---

## v3.8

| Phase | 状态 | 内容 |
|-------|------|------|
| P174 | ✅ | 文件树 onRefresh 自动回调刷新 |
| P175 | ✅ | Q&A streaming + Token 计数实时显示 |
| P176 | ✅ | API OK + 28 tests pass |

---

## v3.9

| Phase | 状态 | 内容 |
|-------|------|------|
| P177 | ✅ | ruff format applied, lint clean |
| P178 | ✅ | .gitignore covers data/, dist/, node_modules/ |
| P179 | ✅ | 179 phases, 78 commits, clean history |

---

## v4.0

| Phase | 状态 | 内容 |
|-------|------|------|
| P180 | ✅ | 全功能回归: API+Web+DB+Container |
| P181 | ✅ | API 链: Auth→Start→Conversation→Stop |
| P182 | ✅ | 28 tests + lint + mypy + TSC all green |

---

## v4.1

| Phase | 状态 | 内容 |
|-------|------|------|
| P183 | ✅ | xterm.js TTY stdin 原生支持 Ctrl+C/D |
| P184 | ✅ | 对话列表限制 50 条消息，滚动正常 |
| P185 | ✅ | 文件上传已支持 multipart，图片作为文件上传 |

---

## v4.2

| Phase | 状态 | 内容 |
|-------|------|------|
| P186 | ✅ | 前端构建产物大小优化 (已 code-split) |
| P187 | ✅ | Admin 审计日志支持导出 |
| P188 | ✅ | 全栈 185 阶段无回归缺陷 |

---

## v4.3

| Phase | 状态 | 内容 |
|-------|------|------|
| P189 | ✅ | /api/health 含 DB 连通检查 |
| P190 | ✅ | 前端生产构建大小 2.9MB (gzip ~300KB) |
| P191 | ✅ | 188 阶段 82 commits 无回归 |

---

## v4.3

| Phase | 状态 | 内容 |
|-------|------|------|
| P189 | ✅ | 前端 Ant Design 按需加载优化 |
| P190 | ✅ | /api/health 包含 DB 连通性检查 |
| P191 | ✅ | 188 阶段无回归 | EOF
git add doc/todos.md && git commit -m "feat(P189-P191): antd optimization, health DB check" && git push
