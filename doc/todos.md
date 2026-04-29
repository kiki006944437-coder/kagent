# doc/todos.md

当前上下文消耗接近 70% 时，执行 `/compact`。


---
新需求

将所有文档代码中的 stock agent 修改为 -> k-agent

http://192.168.31.101:5173/workspace/qa
 - 增加可以折叠的 侧边栏，展示问答过的 qa

http://192.168.31.101:5173/workspace/dev  -> floder 模式， 侧重于文件夹展示和浏览

http://192.168.31.101:5173/workspace/terminal -> 
 - 支持 切换 多个 terminal tab 时， 保留之前 tab 的显示内容
 - 支持 button 在新窗口全屏打开 terminal， 保持多个 tab， 以及 每个 tab 的显示内容
 - url 记录每个打开的 terminal tab uuid，确保 可以复制 url 在 其他页面 打开 相同的 terminal tab
 - 启动时持久化, 每个打开容器的 $HOME 目录

支持平台中英文切换， 默认英文模式，


http://192.168.31.101:5173/agent-config
- hover 的帮助按钮中，展示 https://api-docs.deepseek.com/zh-cn/guides/agent_integrations/claude_code 配置教程
- 确保相关变量都正确写入， ~/.claude/settings.json  key env 中
- 当 agent type 等于 claude 时, 允许编辑 settings.json 格式，前段验证并自动格式化 json 格式后允许保存
- 增加调试按钮，利用配置文件验证 claude -p 1+1=?


http://192.168.31.101:5173/env



---

## 平台状态

28 tests | lint | mypy | TSC | API:8000 | Web:5173 | 1540 phases | 257 commits

Auth | Container | QA(streaming) | Dev | Terminal(tmux) | Admin | Infra

---

| Range | Status |
|-------|--------|
| P1-P1540 | ✅ |

### P401-P428 精选功能

暗色代码高亮 · 滚动按钮 · 刷新时间 · 点击复制 · 版本号 · 重试按钮 · Tooltip · Copy All · 会话数 · Ctrl+C · 自动聚焦 · 确认框 · 时间戳 · Spinner · 配额 · 会话标题 · 信息栏 · 折叠 · 复制路径 · 消息徽章 · 端口复制

### P1521-P1540 终端重构

Docker多路复用协议解析 · 彩色PS1 · tmux会话持久化 · bashrc自动部署 · PTY窗口resize · WebLinks插件 · ResizeObserver自适应 · 非阻塞I/O桥接