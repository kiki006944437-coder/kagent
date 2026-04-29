# doc/todos.md

当前上下文消耗接近 70% 时，执行 `/compact`。


---
新需求

将所有文档代码中的 stock agent 修改为 -> k-agent

user 和 admin 接口携带不同前缀进行区分

workspace->worker

http://192.168.31.101:5173/user/worker/list
  - 单个用户支持创建多个容器作为不同的 worker
  - 创建 worker 是支持选择不同的 agent-config  ， env， 默认都选择 default
  - 支持选择 skills group ，默认 default，注入到 ~/.claude/skills/ 目录中

http://192.168.31.101:5173/user/worker/<worker-id>/qa
 - 增加可以折叠的 侧边栏，展示问答过的 qa

http://192.168.31.101:5173/user/worker/<worker-id/dev  -> floder 模式， 侧重于文件夹展示和浏览

http://192.168.31.101:5173/user/worker/<worker-id>/terminal -> 
 - 默认布局尽可能 让 终端占到更多的 空间，
 - 增加 help 界面，推荐用户 在 tmux 中将 agent 挂到后台执行, 防止 terminal 断开连接
 - 支持 切换 多个 terminal tab 时， 保留之前 tab 的显示内容
 - 支持 button 在新窗口全屏打开 terminal， 保持多个 tab， 以及 每个 tab 的显示内容
 - url 记录每个打开的 terminal tab uuid，确保 可以复制 url 在 其他页面 打开 相同的 terminal tab
 - 启动时持久化, 每个打开容器的 $HOME 目录


http://192.168.31.101:5173/user/agent-config
- 支持设置多组不同的 agent-config
- hover 的帮助按钮中，展示 
    - https://api-docs.deepseek.com/zh-cn/guides/agent_integrations/claude_code 配置教程
    - https://code.claude.com/docs/zh-CN/settings
      
- 确保相关变量都正确写入， ~/.claude/settings.json  key env 中
- 当 agent type 等于 claude 时, 允许编辑 settings.json 格式，前段验证并自动格式化 json 格式后允许保存
- 增加调试按钮，利用配置文件验证 claude -p 1+1=?
- run worker 之前， 对应的 worker-id/home/.claude/settings.json  目录

http://192.168.31.101:5173/user/env
- env 支持分组， 默认分组是 default
- 设置用户级别的 env
- 支持编辑 env 用于容器启动时注入容器， 启动新的 terminal tab，也会设置对应env分组的最新 env 
   增加注释描述生效场景，已经运行中的 terminal 不会更新 env

http://192.168.31.101:5173/user/skills
- skills 支持分组， 默认为default 分组，支持
- 支持上传包含 skills 目录的文件夹 or zip or tar.gz 压缩包，一次上传多个一级 skills
- 支持上传单个 skills 保留skills 目录名称  or zip or tar.gz 压缩包
- 允许用户输入自然语言，生成 skills (需要 user 的 default agent config 正常工作)
- 支持从新标签页面打开常用 skills hub 站点 方便用户查找 常用 skills
- 支持 openskills install 的 skills url 或 id
- 所有上传的 skills 按照 cas 存储为 tar.gz 的压缩包, run worker 之前， 解压到对应的 worker-id/home/.claude/skills 目录, 挂载到 容器的 ~/.claude
- 支持从 worker 运行中，or 暂停 的 worker 选择 skills 上传到对应 skills group， 多选所有  worker-id/home/.claude/skills 中的一级 skills


支持 admin 查看全局运行的worker 数量 和对应的用户
- 取消全局 worker 的固定限制， 支持 admin api 限制全局worker， 默认 8个 worker 全局， 
- 默认不设置 worker 的 cpu mem limit， 支持 管理员设置 单个 worker cpu mem limit， 
- 支持 管理员设置 单个 user worker 上限， 默认 一个人 3个 worker


支持平台中英文切换， 默认英文模式，

以上功能都需要进行e2e 验证

增加端到端的测试， 确保创建好的 worker ，terminal 可以正确读取 skills ，正确 输出 1+1=? , 正确执行多轮测试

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