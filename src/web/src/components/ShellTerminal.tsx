import { useCallback, useEffect, useRef, useState } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import "@xterm/xterm/css/xterm.css";
import { Chip, IconButton, Stack, Tooltip, Box } from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import ClearAllIcon from "@mui/icons-material/ClearAll";
import PauseCircleIcon from "@mui/icons-material/PauseCircle";
import ControlCameraIcon from "@mui/icons-material/ControlCamera";
import { getToken } from "../api/auth";

function getFontSize(): number {
  return parseInt(localStorage.getItem("termFontSize") || "14", 10);
}

const TOOLBAR_H = 26;

export default function ShellTerminal({ sessionId, workerId }: { fullscreen?: boolean; sessionId?: string; workerId?: string }) {
  const termRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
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
    let widthCheck: ReturnType<typeof setInterval>;

    if (!termRef.current) return;

    const t = new Terminal({
      cursorBlink: true, cursorStyle: "bar", fontSize,
      fontFamily: "'Cascadia Code', 'Fira Code', 'JetBrains Mono', Menlo, Monaco, 'Courier New', monospace",
      lineHeight: 1.2, letterSpacing: 0, allowTransparency: false,
      theme: {
        background: "#1e1e1e", foreground: "#d4d4d4", cursor: "#d4d4d4",
        selectionBackground: "#264f78",
        black: "#000000", red: "#cd3131", green: "#0dbc79", yellow: "#e5e510",
        blue: "#2472c8", magenta: "#bc3fbc", cyan: "#11a8cd", white: "#e5e5e5",
        brightBlack: "#666666", brightRed: "#f14c4c", brightGreen: "#23d18b",
        brightYellow: "#f5f543", brightBlue: "#3b8eea", brightMagenta: "#d670d6",
        brightCyan: "#29b8db", brightWhite: "#ffffff",
      },
      allowProposedApi: true, scrollback: 5000, tabStopWidth: 4,
    });
    term.current = t;

    const fit = new FitAddon();
    fitAddon.current = fit;
    t.loadAddon(fit);
    t.loadAddon(new WebLinksAddon());
    t.open(termRef.current);

    // Initial fit after a brief delay to let layout settle
    setTimeout(() => fit.fit(), 50);

    const protocol = location.protocol === "https:" ? "wss" : "ws";
    const token = getToken();
    const sessionParam = sessionId ? `&session=${encodeURIComponent(sessionId)}` : "";
    const workerParam = workerId ? `&worker_id=${encodeURIComponent(workerId)}` : "";
    const envParam = `&env_group=${localStorage.getItem("activeEnvGroup") || "default"}`;
    const ws = new WebSocket(`${protocol}://${location.host}/ws/terminal?token=${token}${sessionParam}${workerParam}${envParam}`);
    wsRef.current = ws;
    ws.binaryType = "arraybuffer";

    ws.onopen = () => {
      if (disposed) { ws.close(1000); return; }
      setStatus("connected");
      retries = 0;
      pingInterval = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "ping" }));
        }
      }, 30000);
      setTimeout(() => fit.fit(), 100);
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
      if (ctrlRef.current && data.length === 1) {
        const code = data.charCodeAt(0);
        if (code >= 97 && code <= 122) { ws.send(String.fromCharCode(code - 96)); return; }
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

    widthCheck = setInterval(() => fit.fit(), 2000);

    const preventBrowserShortcuts = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.metaKey) return;
      if (!termRef.current?.contains(e.target as Node)) return;
      const blocked = ["d", "w", "t", "n", "h", "j", "k", "q", "r", "s", "p"];
      if (blocked.includes(e.key.toLowerCase())) e.preventDefault();
    };
    window.addEventListener("keydown", preventBrowserShortcuts, true);

    return () => {
      window.removeEventListener("keydown", preventBrowserShortcuts, true);
      disposed = true;
      clearInterval(pingInterval);
      clearInterval(widthCheck);
      window.removeEventListener("resize", handleResize);
      observer.disconnect();
      // Only close if already open to avoid "closed before established" error
      ws.onerror = null;
      ws.onclose = null;
      if (ws.readyState === WebSocket.OPEN) {
        ws.close(1000);
      }
      t.dispose();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const statusDot = {
    connecting: <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "#faad14", flexShrink: 0 }} />,
    connected: <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "#52c41a", flexShrink: 0 }} />,
    disconnected: <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "#ff4d4f", flexShrink: 0 }} />,
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", bgcolor: "#1e1e1e" }}>
      {/* Compact toolbar: 26px */}
      <Box ref={toolbarRef} sx={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        bgcolor: "#252526", borderBottom: "1px solid #333", height: TOOLBAR_H, px: 0.5,
        flexShrink: 0, userSelect: "none",
      }}>
        <Stack direction="row" spacing={0.5} alignItems="center">
          {statusDot[status]}
          <Chip label={status} size="small"
            color={status === "connected" ? "success" : status === "connecting" ? "warning" : "error"}
            sx={{ fontSize: 10, height: 18, "& .MuiChip-label": { px: 0.5 } }} />
          {status === "disconnected" && (
            <Tooltip title="Reconnect">
              <IconButton size="small" onClick={doReconnect} sx={{ p: 0.25 }}><RefreshIcon sx={{ fontSize: 14 }} /></IconButton>
            </Tooltip>
          )}
        </Stack>
        <Stack direction="row" spacing={0.25} alignItems="center">
          <Tooltip title={ctrlActive ? "Ctrl ON" : "Ctrl OFF"}>
            <IconButton size="small" color={ctrlActive ? "primary" : "default"}
              onClick={() => setCtrlActive((c) => !c)} sx={{ p: 0.25 }}>
              <ControlCameraIcon sx={{ fontSize: 14 }} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Font -">
            <IconButton size="small" onClick={() => updateFontSize(Math.max(10, fontSize - 1))} sx={{ p: 0.25 }}>
              <RemoveIcon sx={{ fontSize: 14 }} />
            </IconButton>
          </Tooltip>
          <Box component="span" sx={{ fontSize: 10, color: "#ccc", minWidth: 24, textAlign: "center" }}>{fontSize}</Box>
          <Tooltip title="Font +">
            <IconButton size="small" onClick={() => updateFontSize(Math.min(24, fontSize + 1))} sx={{ p: 0.25 }}>
              <AddIcon sx={{ fontSize: 14 }} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Clear (Ctrl+L)">
            <IconButton size="small" onClick={() => {
              term.current?.clear();
              if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send("\x0c");
            }} sx={{ p: 0.25 }}><ClearAllIcon sx={{ fontSize: 14 }} /></IconButton>
          </Tooltip>
          <Tooltip title="Interrupt (Ctrl+C)">
            <IconButton size="small" onClick={() => {
              if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send("\x03");
            }} sx={{ p: 0.25 }}><PauseCircleIcon sx={{ fontSize: 14 }} /></IconButton>
          </Tooltip>
        </Stack>
      </Box>
      {/* Terminal fills remaining height */}
      <Box ref={termRef} sx={{
        flex: 1, overflow: "hidden",
        "& .xterm": { height: "100%", padding: "0 4px" },
      }} />
    </Box>
  );
}
