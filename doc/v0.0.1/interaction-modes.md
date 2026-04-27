# Interaction Modes v0.0.1

## Overview

Workspace 页面支持两种交互模式，通过 Tab 切换：

```
┌──────────────────────────────────────────────┐
│  [Document Mode]  [Shell Mode]               │
├──────────────────────────────────────────────┤
│                                              │
│  (active mode content)                       │
│                                              │
└──────────────────────────────────────────────┘
```

---

## 1. Document Mode（文档模式）

面向非技术用户，傻瓜式操作。

### UI Layout

```
┌──────────┬───────────────────────────────────┐
│ File     │ Chat Area                         │
│ Tree     │                                   │
│          │ [User]: 帮我写一个 Python 脚本     │
│  src/    │                                   │
│  data/   │ [Claude]: 好的，以下是脚本...      │
│          │                                   │
│          ├───────────────────────────────────┤
│          │ Context: ████████░░ 32% [⚙ 30%]  │
│          ├───────────────────────────────────┤
│          │ [Input box........................]│
└──────────┴──────────────────────────────────────────────────┘
```

### Behavior

| Feature | Description |
|---------|-------------|
| Context Bar | 实时显示上下文使用百分比，进度条颜色：绿(<30%) → 黄(30%-50%) → 红(>50%) |
| Auto-Compress | 当上下文超过用户配置阈值（默认30%），自动执行 `/compress` |
| File Tree | 读取容器的 `/data` 目录结构，支持点击查看文件内容 |
| Threshold Config | 用户可在 AgentConfig 页面设置 `compress_threshold`（默认30%） |

---

## 2. Shell Mode（Shell 模式）

面向技术用户，完整终端体验。

### UI Layout

```
┌──────────────────────────────────────────────┐
│  Shell Terminal (xterm.js)                   │
│  ┌──────────────────────────────────────────┐│
│  │ user@container:/data$ ls                 ││
│  │ project/  logs/  workspace/              ││
│  │ user@container:/data$ tmux new -s work   ││
│  │ [tmux session started]                   ││
│  │ ...                                      ││
│  └──────────────────────────────────────────┘│
└──────────────────────────────────────────────┘
```

### Behavior

| Feature | Description |
|---------|-------------|
| xterm.js | 全功能终端，WebSocket 连接到用户容器的 bash |
| tmux | 容器内预装 tmux，用户可创建/挂起/恢复会话 |
| Session Persist | tmux 会话在页面刷新/关闭后仍存活，用户重新连接即可恢复 |
| Full Permissions | root in container，可执行任意操作 |

### WebSocket Protocol

```
Client → Server:  { "type": "input", "data": "ls\n" }
Server → Client:  { "type": "output", "data": "file1 file2\r\n" }

// Resize
Client → Server:  { "type": "resize", "cols": 120, "rows": 40 }

// tmux attach on connect
Server: 自动执行 `tmux attach -d` 或 `tmux new -s main`
```

---

## 3. Data Model Extension

```python
# agent_configs 表新增字段
compress_threshold: int = 30  # 上下文百分比阈值（默认30%）
```
