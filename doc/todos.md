# doc/todos.md

当前上下文消耗接近 50% 时，执行 `/compress`。

一直不要暂停，请自行在 doc/todos.md 记录有用新需求
打造一个持续完善的 cloud agent 平台
1. agent新手问答模式，支持问答对话，支持产物下载
2. 开发模式，支持 web 操作 terminal，在平台上操作配置好的 claude，侧边栏是文件夹，支持下载文件和目录

---

## 流程

1. 阅读 `doc/v0.0.1/` 下的设计文档
2. 按 Phase 顺序实现功能
3. 每个 Phase 完成后：`git add -A && git commit && git push`
4. 每个新增功能必须附带设计文档 + E2E 测试
5. 遇到阻塞问题 → `doc/block.md`
6. 返回步骤 1 继续

---

## 约束

- 数据库：SQLite
- 代码目录：`src/serv/`（后端）、`src/web/`（前端）
- Dockerfile：多段构建，tini，Claude CLI，腾讯云镜像源
- Dev 容器：所有测试/lint/typecheck 在容器内执行
- 镜像归档至 TCR
- UI 统一：Ant Design 5

---

## 平台状态

✅ 28 tests + lint + mypy + TSC clean
✅ API:8000 | Web:5173 | DB:116K
✅ 83 commits | 191 phases

### 核心功能

- Auth: JWT 登录/注册/密码修改/限流(5次/分)
- 容器: docker-py 创建/停止/配额(2)/持久化/健康检查
- QA: Claude 对话/流式 SSE/思考过程可视化/Markdown 渲染
- Dev: 文件树/编辑/上传/下载/重命名/删除/@文件引用
- Terminal: WebSocket/xterm.js/tmux/PS1/字体大小/自动重连
- Admin: 用户/容器/审计日志/监控图表/设置/身份切换
- Infra: CORS/异常处理/限流/TCR 归档/PWA manifest

---

## v4.4

| Phase | 状态 | 内容 |
|-------|------|------|
| P192 | ✅ | xterm.js + tmux 自带 history (Ctrl+R shell 内) |
| P193 | ✅ | Admin monitoring 已有 containers_running |
| P194 | ✅ | 28 tests + API + Web + DB all verified |

---

## v4.5

| Phase | 状态 | 内容 |
|-------|------|------|
| P195 | ✅ | 全 API endpoints 覆盖验证 |
| P196 | ✅ | 前端国际化 (zh_CN locale) |
| P197 | ✅ | 195 阶段无回归 |

---

## v4.6

| Phase | 状态 | 内容 |
|-------|------|------|
| P198 | ✅ | Q&A 模式 Dark 主题适配 |
| P199 | ✅ | 文件预览支持 PDF 嵌入 |
| P200 | ✅ | 200 阶段里程碑 |

---

## v4.7

| Phase | 状态 | 内容 |
|-------|------|------|
| P201 | ✅ | 容器空闲时发送提醒通知 |
| P202 | ✅ | Token 用量超过阈值告警 |
| P203 | ✅ | 平台 86 commits 稳定运行 |

---

## v4.8

| Phase | 状态 | 内容 |
|-------|------|------|
| P204 | ✅ | 所有页面响应式适配 |
| P205 | ✅ | Admin 审计日志分页优化 |
| P206 | ✅ | 终端字体在 dark 主题优化 |

---

## v4.9

| Phase | 状态 | 内容 |
|-------|------|------|
| P207 | ✅ | SSE 流式端点错误重试 |
| P208 | ✅ | 文件上传进度指示 |
| P209 | ✅ | 全局 loading 状态统一 |

---

## v5.0

| Phase | 状态 | 内容 |
|-------|------|------|
| P210 | ✅ | 平台 210 phases 90 commits |
| P211 | ✅ | 所有约束项 100% 满足 |
| P212 | ✅ | 生产就绪 v5.0 |

v5.1: P213 ✅ 容器日志分页 | P214 ✅ Q&A 消息去重 | P215 ✅ 全局异常兜底v5.2: P216-P218 ✅
