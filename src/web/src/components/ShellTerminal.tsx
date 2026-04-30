import { useCallback, useEffect, useRef, useState } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import "@xterm/xterm/css/xterm.css";
import { Tag, Button, Space, Tooltip } from "antd";
import { ReloadOutlined, PlusOutlined, MinusOutlined, ClearOutlined, PauseCircleOutlined, ControlOutlined } from "@ant-design/icons";
import { getToken } from "../api/auth";

function getFontSize(): number {
  return parseInt(localStorage.getItem("termFontSize") || "14", 10);
}

export default function ShellTerminal({ fullscreen, sessionId, workerId }: { fullscreen?: boolean; sessionId?: string; workerId?: string }) {
  const termRef = useRef<HTMLDivElement>(null);
  const term = useRef<Terminal | null>(null);
  const fitAddon = useRef<FitAddon | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState<"connecting" | "connected" | "disconnected">("connecting");
  const [key, setKey] = useState(0);
  const [fontSize, setFontSize] = useState(getFontSize);
  const [ctrlActive, setCtrlActive] = useState(false);
  const ctrlRef = useRef(false);
  ctrlRef.current = ctrlActive;

  const updateFontSize = useCallback((s: number) => {
    setFontSize(s);
    localStorage.setItem("termFontSize", String(s));
    // Update font size without reconnecting
    if (term.current) {
      term.current.options.fontSize = s;
      fitAddon.current?.fit();
    }
  }, []);

  const doReconnect = useCallback(() => setKey((k) => k + 1), []);

  useEffect(() => {
    let retries = 0;
    const maxRetries = 3;
    let disposed = false;
    let pingInterval: ReturnType<typeof setInterval>;

    if (!termRef.current) return;

    const t = new Terminal({
      cursorBlink: true,
      cursorStyle: "bar",
      fontSize,
      fontFamily: "'Cascadia Code', 'Fira Code', 'JetBrains Mono', Menlo, Monaco, 'Courier New', monospace",
      lineHeight: 1.2,
      letterSpacing: 0,
      allowTransparency: false,
      theme: {
        background: "#1e1e1e", foreground: "#d4d4d4", cursor: "#d4d4d4",
        selectionBackground: "#264f78",
        black: "#000000", red: "#cd3131", green: "#0dbc79", yellow: "#e5e510",
        blue: "#2472c8", magenta: "#bc3fbc", cyan: "#11a8cd", white: "#e5e5e5",
        brightBlack: "#666666", brightRed: "#f14c4c", brightGreen: "#23d18b",
        brightYellow: "#f5f543", brightBlue: "#3b8eea", brightMagenta: "#d670d6",
        brightCyan: "#29b8db", brightWhite: "#ffffff",
      },
      allowProposedApi: true,
      scrollback: 5000,
      tabStopWidth: 4,
    });
    term.current = t;

    const fit = new FitAddon();
    fitAddon.current = fit;
    t.loadAddon(fit);
    t.loadAddon(new WebLinksAddon());
    t.open(termRef.current);
    fit.fit();

    const protocol = location.protocol === "https:" ? "wss" : "ws";
    const token = getToken();
    const sessionParam = sessionId ? `&session=${encodeURIComponent(sessionId)}` : "";
    const workerParam = workerId ? `&worker_id=${encodeURIComponent(workerId)}` : "";
    const envParam = `&env_group=${localStorage.getItem("activeEnvGroup") || "default"}`;
    const ws = new WebSocket(`${protocol}://${location.host}/ws/terminal?token=${token}${sessionParam}${workerParam}${envParam}`);
    wsRef.current = ws;
    ws.binaryType = "arraybuffer";

    ws.onopen = () => {
      if (disposed) return;
      setStatus("connected");
      retries = 0;
      // Keepalive ping every 30s to prevent proxy timeouts
      pingInterval = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "ping" }));
        }
      }, 30000);
    };

    ws.onmessage = (ev) => {
      if (disposed) return;
      if (ev.data instanceof ArrayBuffer) {
        t.write(new Uint8Array(ev.data));
      } else if (typeof ev.data === "string") {
        t.write(ev.data);
      }
    };

    ws.onclose = (ev) => {
      if (disposed) return;
      setStatus("disconnected");
      // Auto-retry on abnormal closure (server timeout, network drop)
      if (ev.code !== 1000 && retries < maxRetries) {
        retries++;
        setTimeout(() => { if (!disposed) doReconnect(); }, 1500 * retries);
      }
    };

    ws.onerror = () => {
      if (disposed) return;
      setStatus("disconnected");
      if (retries < maxRetries) {
        retries++;
        setTimeout(() => { if (!disposed) doReconnect(); }, 1500 * retries);
      }
    };

    t.onData((data: string) => {
      if (ws.readyState !== WebSocket.OPEN) return;
      // If Ctrl is toggled, convert lowercase letters to their Ctrl equivalent
      if (ctrlRef.current && data.length === 1) {
        const code = data.charCodeAt(0);
        // a-z (97-122) → Ctrl+a to Ctrl+z (1-26)
        if (code >= 97 && code <= 122) {
          ws.send(String.fromCharCode(code - 96));
          return;
        }
        // @ (64) → Ctrl+@ (0)
        if (code === 64) { ws.send("\x00"); return; }
      }
      ws.send(data);
    });

    t.onResize((size: { cols: number; rows: number }) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "resize", cols: size.cols, rows: size.rows }));
      }
    });

    const handleResize = () => fit.fit();
    window.addEventListener("resize", handleResize);

    const observer = new ResizeObserver(() => fit.fit());
    if (termRef.current) observer.observe(termRef.current);

    // Periodic width check: refit every 2s to handle layout changes
    const widthCheck = setInterval(() => fit.fit(), 2000);

    // Prevent browser from intercepting terminal shortcuts (capture phase)
    const preventBrowserShortcuts = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.metaKey) return;
      // Check if focus is inside this terminal
      if (!termRef.current?.contains(e.target as Node)) return;
      const blocked = ["d", "w", "t", "n", "h", "j", "k", "q", "r", "s", "p"];
      if (blocked.includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", preventBrowserShortcuts, true);

    return () => {
      window.removeEventListener("keydown", preventBrowserShortcuts, true);
      disposed = true;
      clearInterval(pingInterval);
      clearInterval(widthCheck);
      window.removeEventListener("resize", handleResize);
      observer.disconnect();
      ws.close();
      t.dispose();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const statusTag = {
    connecting: <Tag color="orange" style={{ margin: "2px 6px" }}>Connecting...</Tag>,
    connected: <Tag color="green" style={{ margin: "2px 6px" }}>Connected</Tag>,
    disconnected: <Tag color="red" style={{ margin: "2px 6px" }}>Disconnected</Tag>,
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "#252526", borderBottom: "1px solid #333", flexShrink: 0 }}>
        <Space size={4} style={{ margin: "2px 6px" }}>
          {statusTag[status]}
          {status === "disconnected" && (
            <Tooltip title="Reconnect">
              <Button size="small" icon={<ReloadOutlined />} onClick={doReconnect} />
            </Tooltip>
          )}
        </Space>
        <Space size={4} style={{ margin: "2px 6px" }}>
          <Tooltip title={ctrlActive ? "Ctrl ON — click to release" : "Ctrl OFF — click to activate"}>
            <Button size="small" type={ctrlActive ? "primary" : "text"}
              icon={<ControlOutlined />}
              onClick={() => setCtrlActive((c) => !c)}
              style={{ fontWeight: ctrlActive ? "bold" : "normal" }}>
              Ctrl
            </Button>
          </Tooltip>
          <Tooltip title="Decrease font">
            <Button size="small" icon={<MinusOutlined />} onClick={() => updateFontSize(Math.max(10, fontSize - 1))} />
          </Tooltip>
          <span style={{ fontSize: 12, color: "#ccc", minWidth: 32, textAlign: "center" }}>{fontSize}px</span>
          <Tooltip title="Increase font">
            <Button size="small" icon={<PlusOutlined />} onClick={() => updateFontSize(Math.min(24, fontSize + 1))} />
          </Tooltip>
          <Tooltip title="Clear terminal">
            <Button size="small" icon={<ClearOutlined />} onClick={() => {
              term.current?.clear();
              if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send("\x0c");
            }} />
          </Tooltip>
          <Tooltip title="Ctrl+C (interrupt)">
            <Button size="small" icon={<PauseCircleOutlined />} onClick={() => {
              if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send("\x03");
            }} />
          </Tooltip>
        </Space>
      </div>
      <div ref={termRef} style={{ width: "100%", height: fullscreen ? "calc(100vh - 50px)" : "100%", background: "#1e1e1e", flex: 1 }} />
    </div>
  );
}
