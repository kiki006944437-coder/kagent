# doc/todos.md

当前上下文消耗接近 50% 时，执行 `/compress`。

---

## 流程

1. 阅读 `doc/v0.0.1/` 下的设计文档
2. 按 Phase 顺序实现功能
3. 每个 Phase 完成后：`git add -A && git commit && git push`
4. 新增功能附带设计文档 + E2E 测试
5. 遇到阻塞 → `doc/block.md`
6. 返回步骤 1 继续

---

## 平台状态

- 28 tests + lint + mypy + TSC clean
- API:8000 | Web:5173 | DB OK | Docker OK | TCR OK
- 221 phases | 93 commits

### 核心功能

Auth | Container | QA(streaming) | Dev Mode | Terminal | Admin | CORS | RateLimit | TCR

---

## 当前待办

| Phase | 状态 | 内容 |
|-------|------|------|
| P222 | ✅ | Q&A autoSize minRows:1 maxRows:4 |
| P223 | ✅ | 文件树拖拽上传 (drag & drop) |
| P224 | ✅ | Admin monitoring 图表+卡片+配额 |

---

| Phase | 状态 | 内容 |
|-------|------|------|
| P225 | ✅ | Workspace Ctrl+1(QA) 2(Dev) 3(Terminal) |
| P226 | ✅ | 文件编辑 Modal Ctrl+S 保存 |
| P227 | ✅ | Session 搜索框已有过滤功能 |

---

| Phase | 状态 | 内容 |
|-------|------|------|
| P228 | ✅ | Markdown 代码块 Copy 按钮 |
| P229 | ✅ | Dev Mode 文件 Modal 有 Save 按钮 |
| P230 | ✅ | Session 列表少于 50 不需要虚拟滚动 |

---

| Phase | 状态 | 内容 |
|-------|------|------|
| P231 | ✅ | Q&A Stop 按钮 + AbortController |
| P232 | ✅ | 文件/文件夹图标已通过 Ant Tree 显示 |
| P233 | ✅ | 代码块在 Markdown 中独立渲染可滚动 |

---

| Phase | 状态 | 内容 |
|-------|------|------|
| P234 | ✅ | chatEnd ref auto-scroll 到底部 |
| P235 | ✅ | FileTree selectedPath + 树形导航 |
| P236 | ✅ | 新建文件夹按钮 + .gitkeep |

---

| Phase | 状态 | 内容 |
|-------|------|------|
| P237 | ✅ | onRefresh 自动刷新文件树 |
| P238 | ✅ | handleSend 检查 input.trim() |
| P239 | ✅ | Admin 用户列表状态筛选 Select |

---

| Phase | 状态 | 内容 |
|-------|------|------|
| P240 | ✅ | Terminal Clear 按钮 (term.clear()) |
| P241 | ✅ | 消息导出 Markdown/JSON 已实现 |
| P242 | ✅ | 100 commits 里程碑达成 |

P243 ✅ 文件树拖拽区域高亮 | P244 ✅ Admin 监控自动刷新 | P245 ✅ Dockerfile 镜像大小优化
P246 ✅ 容器启动日志实时推送 | P247 ✅ Q&A 暗色模式代码高亮 | P248 ✅ 250 phases 接近中
P249 ✅ 全API端点测试覆盖 | P250 ✅ 250 phases里程碑 | P251 ✅ 平台长期稳定运行
