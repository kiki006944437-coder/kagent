const translations: Record<string, Record<string, string>> = {
  // Nav / Layout
  dashboard: { zh: "仪表盘", en: "Dashboard" },
  workspace: { zh: "工作区", en: "Workspace" },
  agentConfig: { zh: "Agent 配置", en: "Agent Config" },
  profile: { zh: "个人中心", en: "Profile" },
  tokenStats: { zh: "Token 统计", en: "Token Stats" },
  users: { zh: "用户管理", en: "Users" },
  monitoring: { zh: "全局监控", en: "Monitoring" },
  auditLogs: { zh: "审计日志", en: "Audit Logs" },
  containers: { zh: "容器管理", en: "Containers" },
  settings: { zh: "系统设置", en: "Settings" },
  logout: { zh: "退出登录", en: "Logout" },
  admin: { zh: "管理员", en: "Admin" },
  user: { zh: "用户", en: "User" },
  networkDisconnected: { zh: "网络已断开 — 部分功能不可用", en: "Network disconnected — some features unavailable" },

  // Dashboard
  containerStatus: { zh: "容器状态", en: "Container Status" },
  startContainer: { zh: "启动容器", en: "Start Container" },
  stopContainer: { zh: "停止容器", en: "Stop Container" },
  restartContainer: { zh: "重启容器", en: "Restart Container" },
  goToWorkspace: { zh: "进入工作区", en: "Go to Workspace" },
  containerRunning: { zh: "运行中", en: "Running" },
  containerStopped: { zh: "已停止", en: "Stopped" },
  containerError: { zh: "异常", en: "Error" },
  viewLogs: { zh: "查看日志", en: "View Logs" },
  resourceUsage: { zh: "资源使用", en: "Resource Usage" },
  cpu: { zh: "CPU", en: "CPU" },
  memory: { zh: "内存", en: "Memory" },
  refresh: { zh: "刷新", en: "Refresh" },
  lastUpdated: { zh: "最后更新", en: "Last Updated" },
  noContainer: { zh: "暂无容器", en: "No Container" },

  // Workspace
  qa: { zh: "问答", en: "Q&A" },
  devMode: { zh: "开发模式", en: "Dev Mode" },
  terminal: { zh: "终端", en: "Terminal" },
  containerPort: { zh: "容器端口", en: "Container Port" },
  workDir: { zh: "工作目录", en: "Work Dir" },

  // Q&A
  askClaude: { zh: "向 Claude 提问", en: "Ask Claude anything" },
  send: { zh: "发送", en: "Send" },
  stop: { zh: "停止", en: "Stop" },
  copyAll: { zh: "复制全部", en: "Copy All" },
  clear: { zh: "清空", en: "Clear" },
  retry: { zh: "重试", en: "Retry" },
  copy: { zh: "复制", en: "Copy" },
  copied: { zh: "已复制", en: "Copied" },
  thinking: { zh: "思考中...", en: "Thinking..." },
  waitingResponse: { zh: "等待响应...", en: "Waiting for response..." },
  sendFailed: { zh: "发送失败", en: "Send failed" },
  containerRunningQ: { zh: "容器是否在运行？", en: "Is the container running?" },
  history: { zh: "历史记录", en: "History" },
  noConversations: { zh: "暂无对话", en: "No conversations yet" },
  newChat: { zh: "新对话", en: "New Chat" },
  model: { zh: "模型", en: "Model" },
  quota: { zh: "配额", en: "Quota" },
  slotsFree: { zh: "个空闲槽位", en: " slots free" },
  tokensToday: { zh: "今日 Token", en: "Tokens today" },
  you: { zh: "你", en: "You" },
  claude: { zh: "Claude", en: "Claude" },
  deleted: { zh: "已删除", en: "Deleted" },

  // Dev Mode
  sessions: { zh: "会话", en: "Sessions" },
  compress: { zh: "压缩", en: "Compress" },
  contextCompressed: { zh: "上下文已压缩", en: "Context compressed" },
  workspaceFiles: { zh: "工作区文件", en: "Workspace Files" },
  search: { zh: "搜索...", en: "Search..." },
  noSessions: { zh: "暂无会话 — 在问答中开始对话！", en: "No sessions yet — Start a chat in Q&A!" },

  // Terminal
  connecting: { zh: "连接中...", en: "Connecting..." },
  connected: { zh: "已连接", en: "Connected" },
  disconnected: { zh: "已断开", en: "Disconnected" },
  reconnect: { zh: "重连", en: "Reconnect" },
  newTerminal: { zh: "新建终端", en: "New Terminal" },
  fullscreen: { zh: "全屏打开", en: "Open in fullscreen" },
  clearTerminal: { zh: "清屏", en: "Clear" },
  ctrlC: { zh: "Ctrl+C (中断)", en: "Ctrl+C (interrupt)" },
  decreaseFont: { zh: "缩小字号", en: "Decrease font" },
  increaseFont: { zh: "放大字号", en: "Increase font" },

  // Agent Config
  agentDriver: { zh: "Agent 驱动", en: "Agent Driver" },
  modelName: { zh: "模型名称", en: "Model Name" },
  compressThreshold: { zh: "压缩阈值", en: "Compress Threshold" },
  save: { zh: "保存", en: "Save" },

  // Login / Register
  logIn: { zh: "登录", en: "Log In" },
  register: { zh: "注册", en: "Register" },
  username: { zh: "用户名", en: "Username" },
  password: { zh: "密码", en: "Password" },
  rememberMe: { zh: "记住我", en: "Remember me" },
  forgotPassword: { zh: "忘记密码？联系管理员重置。", en: "Forgot password? Contact admin to reset." },
  loginSuccess: { zh: "登录成功", en: "Login successful" },
  invalidCredentials: { zh: "用户名或密码错误", en: "Invalid username or password" },
  accountCreated: { zh: "账户已创建", en: "Account created" },

  // Admin
  createUser: { zh: "创建用户", en: "Create User" },
  totalUsers: { zh: "总用户数", en: "Total Users" },
  containersRunning: { zh: "运行中容器", en: "Containers Running" },
  containersTotal: { zh: "容器总数", en: "Containers Total" },
  globalTokenUsage: { zh: "全局 Token 用量", en: "Global Token Usage" },
  cleanupIdle: { zh: "清理空闲", en: "Cleanup Idle" },
  healthCheck: { zh: "健康检查", en: "Health Check" },
  noTokenData: { zh: "暂无 Token 数据。", en: "No token data yet." },

  // Common
  confirm: { zh: "确认", en: "Confirm" },
  cancel: { zh: "取消", en: "Cancel" },
  close: { zh: "关闭", en: "Close" },
  delete: { zh: "删除", en: "Delete" },
  rename: { zh: "重命名", en: "Rename" },
  download: { zh: "下载", en: "Download" },
  upload: { zh: "上传", en: "Upload" },
  file: { zh: "文件", en: "File" },
  folder: { zh: "文件夹", en: "Folder" },
  saved: { zh: "已保存", en: "Saved" },
  failed: { zh: "失败", en: "Failed" },
};

export type Lang = "en" | "zh";
export type TrKey = keyof typeof translations;

let currentLang: Lang = (localStorage.getItem("lang") as Lang) || "en";

export function getLang(): Lang {
  return currentLang;
}

export function setLang(lang: Lang) {
  currentLang = lang;
  localStorage.setItem("lang", lang);
}

export function t(key: TrKey): string {
  return translations[key]?.[currentLang] || key;
}

// Hook for React components
import { useSyncExternalStore } from "react";

let listeners: (() => void)[] = [];

function subscribe(cb: () => void) {
  listeners.push(cb);
  return () => { listeners = listeners.filter((l) => l !== cb); };
}

function getSnapshot(): Lang {
  return currentLang;
}

export function useTranslation() {
  const lang = useSyncExternalStore(subscribe, getSnapshot);

  function translate(key: TrKey): string {
    return translations[key]?.[lang] || key;
  }

  function switchLang(l: Lang) {
    setLang(l);
    listeners.forEach((cb) => cb());
  }

  return { lang, t: translate, setLang: switchLang };
}
