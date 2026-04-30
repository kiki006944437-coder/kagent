# Terminal 组件设计文档

> 基于 xterm.js 的 Web 终端模拟方案，为 K-Agent 提供交互式 Shell 能力。

## 为什么选择 xterm.js

xterm.js 是 Web 终端模拟的工业标准——VS Code、Hyper、Theia 以及无数开发者工具都基于它构建。其架构将终端仿真（解析器、缓冲区、输入处理）与渲染（DOM 或 Canvas）分离，Addon 系统支持模块化扩展而不污染核心代码。

**候选方案对比：**

| 库 | 优点 | 缺点 | 结论 |
|---|------|------|------|
| **xterm.js** | VS Code 同款品质；Addon 生态（fit, web-links, ligatures, unicode）；活跃维护；Canvas + DOM 双渲染器；5000+ 行回滚 | React 中需手动管理生命周期 | **选用** |
| **hterm**（Chromium） | ChromeOS Secure Shell 所用；随 libapps 框架分发 | 强依赖 Chromium libapps；文档稀疏；无 npm 包 | 放弃——耦合过重 |
| **ttyd**（iframe） | 无需前端代码；libwebsockets 实现完整 Linux PTY | 笨重；无法 React 集成；无法自定义样式；每次连接都有额外开销 | 放弃——太笨重 |
| **自研 WebGL** | 完全控制；海量输出时性能最优 | 数月工作量；仅 VT100/xterm 转义序列解析就极其庞大 | 放弃——不划算 |

## 架构

### xterm.js 内部分层

```
┌──────────────────────────────────────┐
│  Terminal（浏览器层）                 │  ← DOM 集成、剪贴板、鼠标
│  ├─ Viewport（滚动管理）              │
│  ├─ RenderService → DomRenderer      │
│  ├─ SelectionService（选区）          │
│  ├─ Linkifier（URL 识别）             │
│  ├─ CharSizeService（字体度量）       │
│  └─ CompositionHelper（输入法）       │
├──────────────────────────────────────┤
│  CoreTerminal（平台无关层）           │
│  ├─ InputHandler（转义序列处理）      │
│  ├─ BufferService（行列/光标管理）    │
│  ├─ BufferSet（正常屏 + 备用屏）      │
│  ├─ WriteBuffer（同步/异步写入）      │
│  ├─ CoreService（数据事件）           │
│  └─ Parser（DCS/OSC/CSI 序列解析）   │
└──────────────────────────────────────┘
```

### 我们的集成架构

```
浏览器                      FastAPI 后端             Docker 容器
───────                     ───────────────         ────────────────
xterm.js ──onData──▶   WebSocket ──▶  terminal.py ──▶  Docker exec
  ▲                         │                           (tmux attach
  │                         │                            或 bash -i)
  └──write(data)◀──  WebSocket ◀── docker_to_ws ◀──  socket.recv
                            │
                   DockerMultiplexParser
                   （剥离 8 字节头部）
```

关键设计决策：

1. **Terminal 实例生命周期独立于 WebSocket** —— Terminal 在 `useEffect([], [])` 中创建一次。WebSocket 通过 `connKey` 变化触发重建。断开重连时保留回滚缓冲区和视觉状态。

2. **Docker exec + tmux** —— 每个 Terminal Tab 映射到一个 tmux session（`tmux new-session -A -s <name>`），用户获得持久会话和 detach/reattach 能力。

3. **多路复用解析器** —— Docker 的 `exec_start(socket=True)` 输出带有 8 字节头部 `[stream:1][reserved:3][size:4]`。在转发给 xterm 之前必须剥离。

4. **窗口大小同步** —— `xterm.onResize` 通过 WebSocket 发送 `{type: "resize", cols, rows}`；后端调用 `docker.api.exec_resize()`。

## 关键模式

### 1. Terminal 实例生命周期

```typescript
// 一次创建 —— 断开重连后仍然存活
useEffect(() => {
  const t = new Terminal({ ... });
  const fit = new FitAddon();
  t.loadAddon(fit);
  t.open(containerRef.current);
  // ...
  return () => { t.dispose(); term.current = null; };
}, []); // ← 空依赖：仅在挂载时运行一次

// WebSocket 重连 —— Terminal 持续存在
useEffect(() => {
  const ws = new WebSocket(url);
  ws.onmessage = (ev) => term.current?.write(data);
  ws.onclose = () => { if (!disposed) doReconnect(); };
  return () => ws.close();
}, [connKey]); // ← 触发重连时重新运行
```

**为何重要：** 每次重连（或 React 重渲染）时销毁并重建 Terminal 会导致可见闪烁、丢失回滚缓冲区、重置光标位置。Terminal 与 WebSocket 的生命周期必须解耦。

### 2. 使用 FitAddon 响应式适配

```typescript
const fit = new FitAddon();
t.loadAddon(fit);
t.open(parent);

// DOM 布局稳定后首次适配
setTimeout(() => fit.fit(), 100);

// ResizeObserver —— 最可靠，处理所有布局变化
new ResizeObserver(() => fit.fit()).observe(parent);

// window resize —— 处理视口变化
window.addEventListener("resize", () => fit.fit());
```

**FitAddon 如何计算行列数：**
1. 获取父元素的计算宽度/高度
2. 减去 `.xterm` 元素的 padding（上下、左右）
3. 减去滚动条宽度（如果 scrollback > 0）
4. 除以测量到的字符单元格尺寸
5. 调用 `terminal.resize(cols, rows)` 设置 `.xterm` 的像素尺寸

**关键细节：** 字符单元格尺寸来自 `CharSizeService`——它使用 Terminal 配置的 `fontFamily` 和 `fontSize` 渲染测试字符（重复 32 次 'W'），然后测量 `offsetWidth / 32`。如果自定义字体尚未加载完毕，测量结果来自回退字体——后续字体加载完成后重新调用 fit 即可修正。

### 3. 字体选择

我们的字体栈：
```
'Cascadia Code', 'Fira Code', 'JetBrains Mono', Menlo, Monaco, 'Courier New', monospace
```

最佳实践：
- 始终使用等宽字体——比例字体会破坏列对齐
- 包含 Web 安全回退字体（Menlo, Monaco, Courier New）
- 以通用 `monospace` 结尾作为系统兜底
- `letterSpacing: 0` —— 任何字母间距都会干扰单元格宽度测量
- `lineHeight: 1.2` —— 可读的间距，同时不浪费垂直空间
- 考虑 `font-weight: normal` 以保证一致测量（粗体字符更宽）

### 4. WebSocket 二进制模式

```typescript
ws.binaryType = "arraybuffer";
ws.onmessage = (ev) => {
  if (ev.data instanceof ArrayBuffer) {
    t.write(new Uint8Array(ev.data));
  } else {
    t.write(ev.data);
  }
};
```

二进制模式对终端至关重要——转义序列、UTF-8 多字节字符和控制码必须原样传输。WebSocket 文本模式可能会损坏这些数据。

### 5. 正确的资源清理

```typescript
return () => {
  disposedRef.current = true;
  clearTimeout(fitTimeout);
  window.removeEventListener("resize", handleResize);
  observer.disconnect();
  t.dispose();  // 移除 DOM 元素、事件监听器、渲染器
  term.current = null;
};
```

每个监听器、观察者、定时器都必须清理。泄漏的 ResizeObserver 或事件监听器会在组件卸载后导致错误（尝试对已销毁的 Terminal 执行 fit）。

### 6. Ctrl 组合键处理

终端应用（vim、tmux、emacs）依赖 Ctrl+按键组合。浏览器默认拦截其中大量组合键：
- Ctrl+D → 添加书签
- Ctrl+W → 关闭标签页
- Ctrl+T → 新建标签页
- Ctrl+N → 新建窗口
- Ctrl+H → 历史侧边栏

我们的方案：在捕获阶段拦截终端需要拥有的按键，且仅在焦点位于终端内时生效：

```typescript
window.addEventListener("keydown", (e) => {
  if (!e.ctrlKey || e.metaKey) return;
  if (!termRef.current?.contains(e.target)) return;
  const blocked = ["d", "w", "t", "n", "h", "j", "k", "q", "r", "s", "p"];
  if (blocked.includes(e.key.toLowerCase())) e.preventDefault();
}, true); // ← 捕获阶段
```

## 常见陷阱与解决方案

### React 重渲染销毁 Terminal
**问题：** 父组件状态变化触发重渲染 → 子组件卸载 → Terminal 被销毁。
**方案：** `useEffect([], [])` 创建 Terminal 一次。使用 `useRef` 存放 Effect 所需的可变状态（wsRef、disposedRef）。绝不在 Terminal 组件链中放置会触发重渲染的 Terminal 相关状态。

### 容器 overflow 破坏 FitAddon 计算
**问题：** 父容器设置 `overflow: auto` → 创建可滚动区域 → 与 xterm viewport（也有滚动）冲突 → 双滚动条或尺寸计算错误。
**方案：** Terminal 父容器必须设置 `overflow: hidden`。xterm.js 通过 `.xterm-viewport { overflow-y: scroll }` 自行管理内部滚动。

### 字体加载竞态
**问题：** 自定义字体（Cascadia Code）在 Terminal 创建后才加载完成 → 初始 CharSizeService 测量使用回退字体 → 列数计算错误 → 字符溢出。
**方案：** 在 `document.fonts.ready` 回调中调用 `fit.fit()`。字体变更通过选项变更监听器内部触发 `CharSizeService.measure()`。

### .xterm 元素的 Padding
**问题：** 在 `.xterm` 上设置 `padding` 会减小渲染区域，但 FitAddon 会正确地从父容器尺寸中减去它。然而，如果在 `.xterm-screen` 上设置 padding，FitAddon **不会**将其计算在内 → 渲染区域比计算的更宽 → 溢出。
**规则：** 仅在 `.xterm` 上设置视觉 padding（FitAddon 会减去）。绝不在 `.xterm-screen` 上设置 padding。

### 事件处理器的闭包过期
**问题：** WebSocket 事件处理器（onmessage、onclose）在创建时捕获 ws 变量。如果 ws 被重新赋值，旧处理器引用了过期的 socket。
**方案：** 使用 `wsRef` 保存当前 WebSocket 引用。处理器读取 `wsRef.current` 而非闭包捕获的变量。

### scrollOnUserInput 必须开启
**问题：** 用户在历史记录中向上滚动后输入 → 输入发送到终端但视口仍停留在滚动位置 → 用户看不到自己输入的内容。
**方案：** xterm.js 默认选项 `scrollOnUserInput: true` 在键盘输入时自动滚动到底部。

### TERM 环境变量
**问题：** Docker exec 使用了错误的 `TERM` → 转义序列被错误解析 → 乱码输出。
**方案：** 始终在 exec 环境中设置 `TERM=xterm-256color`。这告知程序（tmux、vim 等）应发送哪些转义序列。

## WebSocket 协议

```
客户端 → 服务端：
  原始字节（键盘输入）          → 转发至 Docker PTY
  {"type": "resize", ...}     → exec_resize(cols, rows)
  {"type": "ping"}            → 心跳保活，无操作

服务端 → 客户端：
  原始字节（已解复用）          → xterm.write(data)
```

Ping 间隔：30 秒。防止代理/负载均衡器超时断开。后端忽略 ping 消息。

## 测试

E2E 测试验证：
- Terminal 页面无错误加载
- WebSocket 连接建立
- 窗口大小调整事件正确传播
- 多 Tab 创建与切换
- Ctrl 组合键拦截
- 字号调整

详见 `src/web/e2e/smoke.spec.ts` 和 `src/serv/tests/e2e/test_all_pages.py`。

## 当前实现诊断与优化建议

> 基于 `dev_v0.9.2` 分支代码审查，逐文件列出具体问题、优先级及修复方案。

### 诊断概览

| 严重度 | 数量 | 说明 |
|--------|------|------|
| 🔴 高 | 4 | 影响核心功能（布局、数据丢失、连接泄露） |
| 🟡 中 | 8 | 影响体验（闪烁、竞态、资源浪费） |
| 🟢 低 | 6 | 代码质量、健壮性 |

---

### ShellTerminal.tsx

#### 🔴 Bug #1: fit 延迟不可靠（第 77 行）

```typescript
// 当前代码
t.open(termRef.current);
setTimeout(() => fit.fit(), 50);
```

**问题：** 50ms 是硬编码的猜测值。在慢速设备、大量 DOM 节点或自定义字体尚未加载完毕时，50ms 内 DOM 布局尚未稳定，导致 fit 计算出的 cols/rows 基于错误的容器尺寸——这就是"字符宽度只有全屏 1/3"问题的根本原因之一。

**修复：**

```typescript
t.open(termRef.current);

// 方案 A：等待字体加载（推荐）
document.fonts.ready.then(() => fit.fit());

// 方案 B：双重保险
const fitAndObserve = () => {
  fit.fit();
  if (termRef.current) observer.observe(termRef.current);
};
document.fonts.ready.then(fitAndObserve);
```

#### 🟡 Bug #2: 缺少 `smoothScrollDuration: 0`（第 55 行）

**问题：** xterm.js 默认启用了平滑滚动动画。在远程终端场景下，网络延迟 + 平滑滚动 = 视觉上的"拖尾"效果，用户感知为响应迟钝。

**修复：** 在 Terminal 构造选项中添加 `smoothScrollDuration: 0`。

#### 🟡 Bug #3: `allowProposedApi: true` 未使用（第 68 行）

**问题：** 该选项开启实验性 API 访问权限，但代码中并未使用任何实验性 API。既无收益，又增加了潜在的 API 行为变更风险。

**修复：** 移除或改为 `false`。

#### 🟡 Bug #4: 重连后终端内容不清理（第 127-201 行）

**问题：** WebSocket 重连成功后，xterm 仍显示上一次连接的输出。如果后端 tmux session 已变更（如 session 被 kill），用户看到的是过时数据 + 新数据的混合，非常困惑。

**修复：** 在 `ws.onopen` 中，如果 `retriesRef.current > 0`（说明是重连），先 `t.reset()` 清屏并写一条提示：

```typescript
ws.onopen = () => {
  // ...
  if (retriesRef.current > 0) {
    t.reset();
    t.write(`\x1b[33m● Reconnected (attempt ${retriesRef.current})\x1b[0m\r\n`);
  }
  retriesRef.current = 0;
  // ...
};
```

#### 🟢 Bug #5: 快捷键拦截列表过于宽泛（第 109 行）

```typescript
const blocked = ["d", "w", "t", "n", "h", "j", "k", "q", "r", "s", "p"];
```

**问题：** Ctrl+S（emacs 保存、终端暂停输出）和 Ctrl+Q（终端恢复输出）被拦截导致终端内无法使用。Ctrl+R（bash 反向搜索）也可能受影响。

**修复：** 仅拦截确实会关闭/刷新页面的快捷键：

```typescript
const blocked = ["d", "w", "t", "n"];
```

#### 🟢 Bug #6: `ctrlRef` 模式存在微小竞态（第 32-33 行）

```typescript
const [ctrlActive, setCtrlActive] = useState(false);
const ctrlRef = useRef(false);
ctrlRef.current = ctrlActive;  // ← render 阶段同步
```

**问题：** `onData` 回调读取 `ctrlRef.current`，而 `setCtrlActive` 是异步的（通过 `setState`）。在 React 18 的自动批处理下问题不大，但严格模式或并发模式下可能出现：用户点击 Ctrl 按钮后立即按键，此时 `ctrlRef.current` 还是旧值。

**修复：** 将 `setCtrlActive` 替换为直接操作 ref + 触发重渲染：

```typescript
const ctrlRef = useRef(false);
const [, forceUpdate] = useReducer((x) => x + 1, 0);
const toggleCtrl = () => {
  ctrlRef.current = !ctrlRef.current;
  forceUpdate();
};
```

---

### MultiTerminal.tsx

#### 🔴 Bug #7: 非活跃 Tab 的 WebSocket 仍然连接（第 96-99 行）

```typescript
{terms.map((t) => (
  <Box key={t.key} sx={{ display: activeKey === t.key ? "flex" : "none", height: "100%", ... }}>
    <ShellTerminal key={t.key} sessionId={t.uuid} workerId={workerId} />
  </Box>
))}
```

**问题：** 用 `display: none` 隐藏非活跃 Tab，但 ShellTerminal 组件仍挂载，WebSocket 仍然连接并持续接收数据。每多开一个 Tab 就多一个活跃的 WebSocket + Docker exec 进程，后端资源线性增长。

**修复：** 方案 A（推荐）— 改为条件渲染，仅挂载活跃 Tab：

```typescript
{terms.map((t) => (
  activeKey === t.key && (
    <Box key={t.key} sx={{ height: "100%", ... }}>
      <ShellTerminal key={t.key} sessionId={t.uuid} workerId={workerId} />
    </Box>
  )
))}
```

但这意味着切换 Tab 时 Terminal 会重建 → 失去回滚历史。更好的方案 B —— 使用 `visibility: hidden` + 暂停写入：

```typescript
// ShellTerminal 接收 active prop
{terms.map((t) => (
  <Box key={t.key} sx={{ display: activeKey === t.key ? "flex" : "none", height: "100%", ... }}>
    <ShellTerminal key={t.key} sessionId={t.uuid} workerId={workerId} active={activeKey === t.key} />
  </Box>
))}
```

在 ShellTerminal 中：非活跃时不关闭 WS，但不渲染数据到 xterm（累积到 buffer，切回时一次性写入）。

#### 🟡 Bug #8: 无 Tab 数量上限

**问题：** 用户可以无限创建终端 Tab，每个占用一个 Docker exec 进程 + WebSocket 连接。

**修复：** 添加上限（如 5 个），超出时禁用添加按钮并给出 Tooltip 提示。

#### 🟢 Bug #9: localStorage 在状态初始化中读取（第 20 行）

```typescript
const [showHelp, setShowHelp] = useState(!localStorage.getItem("terminalHelpDismissed"));
```

**问题：** `useState` 的初始值在 SSR 或 fast refresh 时可能表现不一致。

**修复：** 使用惰性初始化：

```typescript
const [showHelp, setShowHelp] = useState(() => !localStorage.getItem("terminalHelpDismissed"));
```

---

### TerminalPage.tsx

#### 🔴 Bug #10: URL sessionId 变更不响应（第 15-20 行）

```typescript
const { sessionId } = useParams<{ sessionId?: string }>();
const initialUUID = sessionId || newUUID();
const [terms, setTerms] = useState<TermTab[]>([
  { key: "term-1", label: "Terminal 1", uuid: initialUUID },
]);
```

**问题：** `sessionId` 变化时（如用户从 `/terminal/abc` 导航到 `/terminal/xyz`），`useState` 的初始值不会更新，terminal 仍然连接到旧的 session。这是 React 的基本行为 —— `useState` 的初始值只在首次渲染时使用。

**修复：** 使用 `useEffect` 同步 URL 参数到 state：

```typescript
useEffect(() => {
  if (sessionId) {
    setTerms([{ key: "term-1", label: "Terminal 1", uuid: sessionId }]);
    setActiveKey("term-1");
  }
}, [sessionId]);
```

#### 🟡 Bug #11: 与 MultiTerminal 代码大量重复（第 7-49 行）

**问题：** `TerminalPage.tsx` 和 `MultiTerminal.tsx` 的 Tab 管理逻辑几乎完全相同（`newUUID`、`addTerminal`、`removeTerminal`、`activeKey` 状态管理），但各自维护了一份。任何修复需要改两处。

**修复：** 抽取 `useMultiTerminal` hook：

```typescript
// hooks/useMultiTerminal.ts
export function useMultiTerminal(initialSessionId?: string) {
  const [terms, setTerms] = useState<TermTab[]>(...);
  const [activeKey, setActiveKey] = useState(...);
  const addTerminal = () => { ... };
  const removeTerminal = (key: string) => { ... };
  return { terms, activeKey, setActiveKey, addTerminal, removeTerminal };
}
```

---

### Workspace.tsx

#### 🔴 Bug #12: `calc(100vh - 110px)` 不随动态元素调整（第 107 行）

```typescript
<Box sx={{ display: "flex", flexDirection: "column", height: "calc(100vh - 110px)" }}>
```

**问题：** 110px 假设了 AppBar（48px）+ 主区域 padding（16px）+ 其他（46px）。但当以下元素出现时高度完全失效：
- 系统公告 Alert（~48px）
- 空闲警告 Alert（~48px）
- 离线 Alert（~48px）

任何一个 Alert 出现，Workspace 高度就会溢出 → 触发 AppLayout 的 `overflow: auto` → 出现外层滚动条 → xterm viewport 与外层滚动条冲突 → fit 计算错误。

**修复：** 不使用硬编码高度，改用 flex 布局占满剩余空间：

```typescript
// Workspace.tsx 外层
<Box sx={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
```

同时 AppLayout 的 main Box 需要 `overflow: hidden` 而非 `overflow: auto`：

```typescript
// AppLayout.tsx 第 307 行
<Box component="main" sx={{ flexGrow: 1, p: ..., overflow: "hidden", display: "flex", flexDirection: "column" }}>
```

#### 🟡 Bug #13: 轮询间隔过短（第 55 行）

**问题：** 每 15 秒轮询 worker 状态 + 系统公告 + idle-timeout + health。其中 `admin/settings` 和 `idle-timeout` 都是低频变化的全局数据，15 秒一次是浪费。

**修复：** 分级轮询 —— worker 状态保持 15s，但公告/健康检查/闲置警告改为 60s。

---

### terminal.py（后端）

#### 🟡 Bug #14: `asyncio.gather` 无错误隔离（第 281-284 行）

```python
await asyncio.wait_for(
    asyncio.gather(docker_to_ws(), ws_to_docker()),
    timeout=86400,
)
```

**问题：** 如果 `docker_to_ws()` 抛出异常，`ws_to_docker()` 不会被自动取消——它将继续运行直到 `stop = True` 被设置（但异常路径中 `stop` 可能未被设置），导致 WebSocket 悬挂连接。

**修复（Python 3.11+）：**

```python
async with asyncio.TaskGroup() as tg:
    tg.create_task(docker_to_ws())
    tg.create_task(ws_to_docker())
```

Python 3.11 以下使用显式 try/finally 确保双方都被取消。

#### 🟡 Bug #15: resize 消息无节流（第 261-269 行）

```python
if obj.get("type") == "resize":
    rows = obj.get("rows")
    cols = obj.get("cols")
    if rows and cols:
        try:
            client.api.exec_resize(exec_id, height=rows, width=cols)
        except Exception:
            pass
```

**问题：** 用户拖拽浏览器窗口时，`xterm.onResize` 会在每帧触发。每个 resize 事件都发送 WebSocket 消息并调用 Docker API。拖拽 1 秒可能产生 60 个 resize 请求，对 Docker daemon 造成压力。

**修复：** 前端/后端任一端添加 debounce（推荐前端做，减少网络传输）：

```typescript
// ShellTerminal.tsx
let resizeTimer: ReturnType<typeof setTimeout>;
t.onResize((size) => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const ws = wsRef.current;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "resize", cols: size.cols, rows: size.rows }));
    }
  }, 150); // 150ms debounce
});
```

#### 🟡 Bug #16: Docker EOF 不发送关闭帧（第 233-237 行）

```python
else:
    logger.info("Docker PTY socket closed (EOF)")
    stop = True
    break
```

**问题：** Docker PTY 关闭时，只是设置 `stop = True` 退出循环。`ws_to_docker()` 检测到 `stop` 后也退出，`asyncio.gather` 完成。但 WebSocket 没有收到明确的关闭帧（close code），客户端 `ws.onclose` 会收到 `code: 1006`（abnormal closure）而非 `1000`（normal），触发不必要的重试逻辑。

**修复：**

```python
finally:
    # 正常关闭 → 客户端收到 1000，不会重试
    stop = True
    await ws.close(code=1000, reason="Session ended")
```

#### 🟢 Bug #17: Docker socket 设置为非阻塞但未处理部分写入（第 218 行）

```python
raw_sock.setblocking(False)
```

**问题：** `loop.sock_sendall` 理论上会处理非阻塞 socket 的部分写入（内部循环直到全部发送），但在高负载下如果发送缓冲区满，`BlockingIOError` 会导致当前数据块丢失。

**修复：** 添加 `BlockingIOError` 的显式重试逻辑或使用 `asyncio.wait_for` 包裹发送。

#### 🟢 Bug #18: `_ensure_bashrc` 每次连接都执行（第 191 行）

**问题：** 每次 WebSocket 连接都执行 `exec_create` + `exec_start` 来检查 `.bashrc`。对于频繁重连的场景，这增加了不必要的 Docker API 调用。

**修复：** 添加缓存——每个 container_id 的 bashrc 初始化状态缓存在内存中（使用 `functools.lru_cache` 或简单 dict），仅在首次连接时执行。

#### 🟢 Bug #19: 缺少连接数限制

**问题：** 没有对单用户的终端连接数进行限制。恶意或误操作可能耗尽 Docker 资源。

**修复：** 在 `terminal_ws` 中添加检查——查询当前用户的活跃终端连接数，超过上限（如 5 个）则拒绝新连接。

---

### 全局布局问题

#### 🟡 Bug #20: AppLayout main 区域 `overflow: auto` 与 Terminal 冲突（AppLayout.tsx:307）

```typescript
<Box component="main" sx={{ flexGrow: 1, p: ..., overflow: "auto" }}>
```

**问题：** 当 Workspace 内的 Terminal 高度计算不正确时，内容溢出 → main Box 出现外层滚动条 → xterm.js 不知道这个外层滚动条的存在 → fit 计算的宽度少了一个滚动条宽度 + 用户看到双滚动条。

**修复：**

```typescript
<Box component="main" sx={{
  flexGrow: 1, p: isNarrow ? "4px 6px" : "8px 16px",
  overflow: "hidden",  // 不让外层滚动
  display: "flex", flexDirection: "column",
  minHeight: 0,  // flex 子元素收缩必需
}}>
```

---

### 修复优先级排序

| 优先级 | Bug# | 影响 | 工作量 |
|--------|------|------|--------|
| 1 | #12 | 🔴 Workspace 终端布局彻底崩溃 | 中 |
| 2 | #7 | 🔴 多 Tab 资源泄露（每 Tab 一个 Docker exec） | 中 |
| 3 | #1 | 🔴 初始 fit 不可靠 → 宽度错误 | 小 |
| 4 | #10 | 🔴 URL 导航终端 session 不更新 | 小 |
| 5 | #20 | 🟡 双滚动条 + 宽度计算偏差 | 中 |
| 6 | #15 | 🟡 resize 洪泛 Docker API | 小 |
| 7 | #14 | 🟡 WebSocket 异常时悬挂连接 | 中 |
| 8 | #2 | 🟡 平滑滚动导致感知延迟 | 小 |
| 9 | #4 | 🟡 重连后内容混乱 | 小 |
| 10 | #16 | 🟡 异常关闭触发不必要的重试 | 小 |
| 11 | #11 | 🟡 TerminalPage/MultiTerminal 代码重复 | 中 |
| 12 | #13 | 🟢 轮询频率过高 | 小 |
| 13 | #6 | 🟢 Ctrl 切换竞态 | 小 |
| 14 | #3 | 🟢 不必要的 allowProposedApi | 小 |
| 15 | #5 | 🟢 快捷键拦截过宽 | 小 |
| 16 | #8 | 🟢 无 Tab 上限 | 小 |
| 17 | #9 | 🟢 localStorage 初始化 | 小 |
| 18 | #17 | 🟢 非阻塞 socket 写入 | 小 |
| 19 | #18 | 🟢 bashrc 重复创建 | 小 |
| 20 | #19 | 🟢 无连接数限制 | 小 |

## 参考资料

- [xterm.js GitHub](https://github.com/xtermjs/xterm.js) — 源码、Issue、Addon 文档
- [VT100 User Guide](https://vt100.net/docs/vt100-ug/) — 终端转义序列参考
- [XTerm Control Sequences](https://invisible-island.net/xterm/ctlseqs/ctlseqs.html) — 完整的 CSI/OSC 参考
- [xterm.js FitAddon 源码](https://github.com/xtermjs/xterm.js/blob/master/addons/addon-fit/src/FitAddon.ts) — 精确的尺寸计算算法
