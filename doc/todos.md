# doc/todos.md

开发准则
- 当前上下文消耗接近 70% 时，执行 `/compact`, 确保任务聚焦
- 确保 doc/todos.md 不超过 500 行, 优先归档已经实现的功能到， doc/vN.M.M 目录中
- 自主迭代版本号, 切开发分支 dev_vx.x.x , 并且 tag 经过验证的分支到 vN.X.Y, X Y都属于0-9，N可以不断增加
- 每次开发完独立新功能都commit 并提交
- 每10次 commit / 所有已有新功能开发完成后, 进行一次实际的部署，和问题修复，并提交改进 commit
- 没有新需求时, 循环执行以下步骤
   - 根据项目目标README.md 思考其他能够优化用户体验的功能与需求
   - review 代码，进行全局优化
   - e2e 验证功能，确保功能都正常

---

项目目标 README.md
支持多人贡献的 web agent 平台, 让用户可以便捷的使用到云端 claude

---
## 新需求
请重新梳理并管理以下需求

增加

/user/repo/auth
- list 管理用户 repo 拉取凭证
- 新增 http token or   ssh key

/user/repo/
- repo list管理
- 新增 repo 填写代码仓库地址， 选择 /user/repo/auth， 或者新建 auth , 用于下载代码 到 /work/<repo_name>, 默认分支 main 或者用户填写分支
- 验证 repo 信息是否可以在临时用于 拉取 depth=1 repo， 并且 push tmp_testpush_时间戳 分支， 没有拉取，直接禁止保存
   - 没有推送权限，进行警告， 并且 list 表示 readonly repo
- 创建 worker 时, 可以选择多个 repo 下载到 /work/<repo> 目录，



/user/ext/skills
/user/ext/agent/config
/user/ext/env
支持用户发布, skills, 
自动隐藏敏感信息的 env，agent config
支持其他用户，在 skills 界面， env 界面， config 界面从 ext 中导入对应的类型


admin 增加各种 user 的监控机制，user 消耗的存储总空间
- worker 个数，消耗空间
- skills 个数，消耗空间
- user 消耗的 token 数目总和
- 各种便于对比的 折现图， 按照小时， 天为单位， 支持常用日期下拉框，1d 3d 30d 90d 180d 360d

各种文件预览支持浏览器新 tab 打开，并且支持 
  - 浏览 md 渲染， raw 格式, 
  - 美化的 json  jsonl
  - csv raw, 表格

所有web复杂表单创建编辑界面，支持自动草稿保存服务器

---

## 待修复缺陷
修复后请自动更新状态
http://192.168.31.101:5173/workers/b630cc05-1487-4132-a8ca-62e1cb69b252/workspace/terminal
- 修复终端显示范围太小，没有占满整个空间的问题
- 修复terminal 默认布局狭小问题，优化各种 外部的父元素空间占用，确保 terminal 占用默认就可以占用较大空间，并且 terminal 内置的显示和换行高度 与 距离 都设置与 web 一致

worker 容器中，默认支持中文 utf8, 并且默认容器时区，系统时区， 都设置为上海


---

## 平台状态

```
28 tests | lint | mypy | TSC | API:8000 | Web:5173 | ~1580 phases | 265 commits
Auth | Container | QA(streaming+sidebar) | Dev | Terminal(tmux+fullscreen) | Admin | Infra | i18n(en/zh)
```

---

## 已完成

| Range | Status |
|-------|--------|
| P1-P1560 | ✅ |

<details>
<summary>P1-P428 · 核心功能</summary>

- P1-P20: 项目骨架、Dockerfile、docker-compose、FastAPI + React 脚手架
- P21-P80: Auth (JWT + bcrypt)、容器管理 (docker-py)、Agent配置CRUD
- P81-P200: 前端 Login/Dashboard/Workspace/Admin + xterm.js + SSE streaming
- P201-P400: 对话持久化、文件操作、容器资源限制、用户自助注册
- P401-P428: 暗色代码高亮 · 滚动按钮 · 刷新时间 · 点击复制 · 版本号 · 重试按钮 · Tooltip · Copy All · 会话数 · Ctrl+C · 自动聚焦 · 确认框 · 时间戳 · Spinner · 配额 · 会话标题 · 信息栏 · 折叠 · 复制路径 · 消息徽章 · 端口复制

</details>

<details>
<summary>P1521-P1560 · 终端重构 & QA优化 & i18n & 品牌</summary>

- 终端: Docker多路复用协议解析 · 彩色PS1 · tmux会话持久化 · bashrc部署 · PTY resize · WebLinks · ResizeObserver
- QA: 历史侧边栏(可折叠) · 会话持久化 · retry修复
- 终端增强: 全屏弹出(/terminal) · URL可寻址tab UUID · 多tab保留
- i18n: 中英文切换(100+字符串, antd locale, 默认英文)
- 品牌: Stock Agent → K-Agent 全量重命名
- Agent配置: 完整字段(opus/sonnet/subagent) · settings.json容器同步
- 多Worker: 后端支持每用户多容器(worker) · worker列表/创建/删除API

</details>

---

## 当前任务 · Phase P1561-P1600

### 一、Worker 体系前端 (P1561-P1575)

| # | 任务 | 状态 | 依赖 | 验证 |
|---|------|------|------|------|
| 1.1 | **WorkerList 页面** — `/workers` 展示用户所有worker，支持创建/启动/停止/删除 | ✅ done | 1.2 | TSC clean |
| 1.2 | **Workspace 适配 workerId** — `WorkspacePage` 从 URL 读取 `workerId`，API调用携带 `worker_id` 参数 | ✅ done | — | TSC clean |
| 1.3 | **AppLayout 菜单更新** — Dashboard→Workers→Workspace 导航流，worker列表作为入口 | ✅ done | 1.1 | TSC clean |
| 1.4 | **Dashboard 适配多worker** — 展示所有worker状态列表，而非单一容器 | ✅ done | 1.1 | TSC clean |

**测试步骤 — Worker体系:**
```
1. 登录 → 导航到 /workers → 页面显示 "No workers yet"
2. 点击 "Create Worker" → 输入名称 "dev" → 确认
3. 列表出现 worker "dev"，状态为 "running" 或 "creating"
4. 点击 "Open" → 跳转到 /workers/{id}/workspace/qa
5. QA页面正常加载，发送 "hello" → 收到回复
6. 返回 /workers → 点击 Stop → worker状态变为 "stopped"
7. 再次 Start → 状态恢复 "running"
8. Delete → worker从列表移除
```

---

### 二、User/Admin 路由前缀分离 (P1576-P1580)

| # | 任务 | 状态 | 依赖 | 验证 |
|---|------|------|------|------|
| 2.1 | **后端路由重构** — 用户API加 `/user/api` 前缀，Admin API加 `/admin/api` 前缀 | 🔲 | — | pytest 28/28 pass |
| 2.2 | **前端 API client 更新** — baseURL 改为 `/user/api`，admin 相关调用使用 `/admin/api` | 🔲 | 2.1 | TSC clean |
| 2.3 | **前端路由重构** — `/workspace/:tab` → `/user/worker/:workerId/:tab`，添加 `/user/agent-config`、`/user/env`、`/user/skills` | 🔲 | 1.2 | TSC clean |

---

### 三、Worker 创建增强 (P1581-P1585)

| # | 任务 | 状态 | 依赖 | 验证 |
|---|------|------|------|------|
| 3.1 | **创建时选择 agent-config** — WorkerList 创建对话框增加下拉选择已有的 agent-config | ✅ done | 1.1 | TSC clean |
| 3.2 | **创建时选择 env group** — 下拉选择 env 分组 (默认 default) | ✅ done | 四、Env体系 | TSC clean |
| 3.3 | **创建时选择 skills group** — 下拉选择 skills 分组 (默认 default) | 🔲 | 五、Skills体系 | 见测试3 |
| 3.4 | **Worker 启动时注入** — 启动容器时: 写入 `~/.claude/settings.json`、解压 skills 到 `~/.claude/skills/`、注入 env vars | 🔲 | 3.1,3.2,3.3 | 见测试3 |

**测试步骤 — Worker创建增强:**
```
1. 先创建 2 组 agent-config (通过 /agent-config)
2. 先创建 2 组 env (通过 /user/env)
3. 先上传 2 组 skills (通过 /user/skills)
4. /workers → Create Worker → 选择 agent-config="config-2", env="prod", skills="python-tools"
5. Worker 启动后 → 打开 Terminal → cat ~/.claude/settings.json → 包含 config-2 的 env
6. ls ~/.claude/skills/ → 包含 python-tools 的 skills
7. env | grep MY_CUSTOM_VAR → 包含 prod env 分组的变量
```

---

### 四、Env 管理体系 (P1586-P1590)

| # | 任务 | 状态 | 依赖 | 验证 |
|---|------|------|------|------|
| 4.1 | **EnvGroup 模型 & 迁移** — 数据库表 `env_groups(user_id, name, vars_json, created_at)` | ✅ done | — | pytest |
| 4.2 | **Env API CRUD** — `GET/POST/PUT/DELETE /user/api/env/groups` + `GET /user/api/env/groups/:id/vars` | ✅ done | 4.1 | pytest |
| 4.3 | **EnvEditor 页面** — `/user/env` 展示分组列表，编辑 key=value 变量，支持复制分组 | ✅ done | 4.2 | TSC clean |
| 4.4 | **Terminal 新建时注入 env** — 新建 terminal tab 时读取最新 env 分组并设置环境变量 | 🔲 | 4.2 | 见测试4 |
| 4.5 | **注释生效场景** — 界面提示: "运行中的 terminal 不受 env 变更影响，需新开 tab 生效" | ✅ done | 4.3 | UI Review |

**测试步骤 — Env体系:**
```
1. /user/env → 默认有 "default" 分组(空)
2. 新建分组 "prod" → 添加 VAR_A=hello, VAR_B=world
3. 创建 Worker 选择 env="prod"
4. Terminal: echo $VAR_A → "hello"
5. 修改 env 分组 "prod" → VAR_A=updated
6. 新建 Terminal tab → echo $VAR_A → "updated" (旧tab仍是 "hello")
```

---

### 五、Skills 管理体系 (P1591-P1595)

| # | 任务 | 状态 | 依赖 | 验证 |
|---|------|------|------|------|
| 5.1 | **SkillGroup 模型 & 存储** — DB表 + CAS存储目录 `./data/skills/{sha256}.tar.gz` | 🔲 | — | pytest |
| 5.2 | **Skills API** — 上传(zip/tar.gz/单文件/openskills url)、列表、删除、按分组管理 | 🔲 | 5.1 | pytest |
| 5.3 | **SkillsPage 页面** — `/user/skills` 拖拽上传、分组管理、预览skills内容、自然语言生成 | 🔲 | 5.2 | TSC clean |
| 5.4 | **自然语言生成 Skills** — 调用默认 agent-config 生成 skill 文件，保存到指定分组 | 🔲 | 5.2 | E2E |
| 5.5 | **Skills Hub 链接** — 页面显示常用 skills hub 站点链接，支持 openskills install | 🔲 | 5.3 | UI Review |
| 5.6 | **Worker 启动时部署 Skills** — 解压分组 skills 到 `~/.claude/skills/` 目录 | 🔲 | 5.1, 3.4 | 见测试5 |
| 5.7 | **从Worker回传Skills** — 运行中/暂停的worker可选择skills上传到分组 | 🔲 | 5.2 | E2E |

**测试步骤 — Skills体系:**
```
1. /user/skills → 默认 "default" 分组(空)
2. 上传 python-tools.tar.gz → 解压后包含 python-tools/ 目录
3. 预览: 显示 skill 文件列表和内容
4. 创建 Worker 选择 skills="default"
5. Terminal: ls ~/.claude/skills/ → 包含 python-tools/
6. 自然语言: "生成一个 git helper skill" → 自动生成并添加到分组
7. 从 Worker 回传: 在 worker terminal 中创建 ~/.claude/skills/my-skill/
   → 在 Skills 页面选择该 worker → "Upload to group" → 成功
```

---

### 六、Admin 全局管控 (P1596-P1600)

| # | 任务 | 状态 | 依赖 | 验证 |
|---|------|------|------|------|
| 6.1 | **全局 Worker 配额** — `MAX_GLOBAL_WORKERS` 环境变量 (默认8)，admin API 可修改 | 🔲 | — | pytest |
| 6.2 | **单用户 Worker 上限** — `MAX_USER_WORKERS` 环境变量 (默认3)，admin 可为特定用户设置 | 🔲 | 6.1 | pytest |
| 6.3 | **Worker CPU/Mem Limit** — admin 可为单个 worker 设置资源限制 (默认不限) | 🔲 | — | pytest |
| 6.4 | **Admin 全局 Worker 视图** — `/admin/monitoring` 显示所有worker状态、所属用户、资源使用 | 🔲 | 6.1 | UI Review |
| 6.5 | **Admin API 限制总Worker数** — `PUT /admin/api/settings` 修改 `max_global_workers` | 🔲 | 6.1 | pytest |

**测试步骤 — Admin管控:**
```
1. Admin 设置 MAX_GLOBAL_WORKERS=2
2. 用户A创建2个worker → 成功
3. 用户A创建第3个 → "Global worker limit (2) reached"
4. Admin 设置用户A MAX_USER_WORKERS=1 → 用户A无法创建第2个
5. Admin 设置某worker CPU limit=0.5, MEM limit=512m → docker inspect 确认
6. /admin/monitoring → 显示所有worker及资源使用
```

---

## 完整 E2E 验证流程

```
1. 注册新用户 "testuser"
2. 创建 agent-config (选择 claude driver, 填写 auth_token)
3. 创建 env 分组 "dev" (添加 DEBUG=true)
4. 上传 skills (包含一个自定义 skill)
5. 创建 Worker "dev-worker":
   - agent-config: default
   - env: dev
   - skills: default
6. 等待 Worker running → 打开 QA tab:
   - 发送 "1+1=?" → 正确返回 "2"
   - 发送 "What is your name?" → 正确回复
   - 多轮对话: "My name is Alice" → "What is my name?" → 记住 "Alice"
7. 打开 Terminal:
   - echo $DEBUG → "true"
   - ls ~/.claude/skills/ → 包含上传的 skill
   - cat ~/.claude/settings.json → 包含正确的 env 配置
   - claude -p "1+1=?" → 正确输出 "2"
8. 打开 Dev Mode:
   - 文件树显示 /work 目录
   - 创建文件 test.txt → 写入 "hello"
   - Terminal: cat /work/test.txt → "hello"
9. 停止 Worker → 状态变为 stopped
10. 重启 Worker → QA/Terminal/Dev 均恢复正常
11. 删除 Worker → 列表移除
12. Admin 查看全局监控 → 显示各用户worker状态
```

---

## 架构决策记录

- **Worker = Container**: 每个 worker 对应一个 Docker 容器，数据目录 `./data/{user_id}/{worker_name}/`
- **Skills 存储**: CAS (content-addressable storage)，SHA256 去重，tar.gz 压缩
- **Env 注入时机**: 容器启动时 + 新建 terminal tab 时 (运行中 terminal 不更新)
- **路由前缀**: `/user/api/*` 用户接口，`/admin/api/*` 管理员接口
- **配额层级**: 全局上限 > 单用户上限 > 单worker资源限制
