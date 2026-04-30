import { useCallback, useEffect, useRef, useState } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import "@xterm/xterm/css/xterm.css";
import { IconButton, Stack, Tooltip, Box } from "@mui/material";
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
  const term = useRef<Terminal | null>(null);
  const fitAddon = useRef<FitAddon | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const disposedRef = useRef(false);
  const retriesRef = useRef(0);
  const [status, setStatus] = useState<"connecting" | "connected" | "disconnected">("connecting");
  const [connKey, setConnKey] = useState(0);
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

  const doReconnect = useCallback(() => {
    if (disposedRef.current) return;
    retriesRef.current = 0;
    setConnKey((k) => k + 1);
  }, []);

  // ── Terminal instance — created ONCE, never destroyed on reconnect ──
  useEffect(() => {
    if (!termRef.current) return;
    disposedRef.current = false;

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
    setTimeout(() => fit.fit(), 50);

    // Terminal → WebSocket: use wsRef so it always references the current socket
    t.onData((data: string) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      if (ctrlRef.current && data.length === 1) {
        const code = data.charCodeAt(0);
        if (code >= 97 && code <= 122) { ws.send(String.fromCharCode(code - 96)); return; }
        if (code === 64) { ws.send("\x00"); return; }
      }
      ws.send(data);
    });

    t.onResize((size: { cols: number; rows: number }) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "resize", cols: size.cols, rows: size.rows }));
      }
    });

    const handleResize = () => fit.fit();
    window.addEventListener("resize", handleResize);

    const observer = new ResizeObserver(() => fit.fit());
    if (termRef.current) observer.observe(termRef.current);
    // Single deferred fit after DOM layout settles
    const fitTimeout = setTimeout(() => fit.fit(), 100);

    const preventBrowserShortcuts = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.metaKey) return;
      if (!termRef.current?.contains(e.target as Node)) return;
      const blocked = ["d", "w", "t", "n", "h", "j", "k", "q", "r", "s", "p"];
      if (blocked.includes(e.key.toLowerCase())) e.preventDefault();
    };
    window.addEventListener("keydown", preventBrowserShortcuts, true);

    return () => {
      window.removeEventListener("keydown", preventBrowserShortcuts, true);
      disposedRef.current = true;
      clearTimeout(fitTimeout);
      window.removeEventListener("resize", handleResize);
      observer.disconnect();
      t.dispose();
      term.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── WebSocket connection — recreated on reconnect, Terminal survives ──
  useEffect(() => {
    let disposed = false;
    let pingInterval: ReturnType<typeof setInterval>;

    // Close any existing WS
    if (wsRef.current) {
      const old = wsRef.current;
      old.onerror = null;
      old.onclose = null;
      if (old.readyState === WebSocket.OPEN) old.close(1000);
      wsRef.current = null;
    }

    const protocol = location.protocol === "https:" ? "wss" : "ws";
    const token = getToken();
    const sessionParam = sessionId ? `&session=${encodeURIComponent(sessionId)}` : "";
    const workerParam = workerId ? `&worker_id=${encodeURIComponent(workerId)}` : "";
    const envParam = `&env_group=${localStorage.getItem("activeEnvGroup") || "default"}`;
    const ws = new WebSocket(`${protocol}://${location.host}/ws/terminal?token=${token}${sessionParam}${workerParam}${envParam}`);
    wsRef.current = ws;
    ws.binaryType = "arraybuffer";
    setStatus("connecting");

    ws.onopen = () => {
      if (disposed || disposedRef.current) { ws.close(1000); return; }
      setStatus("connected");
      retriesRef.current = 0;
      pingInterval = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "ping" }));
        }
      }, 30000);
      // Re-fit after connection to ensure proper terminal sizing
      setTimeout(() => fitAddon.current?.fit(), 100);
    };

    ws.onmessage = (ev) => {
      if (disposed || disposedRef.current) return;
      const t = term.current;
      if (!t) return;
      if (ev.data instanceof ArrayBuffer) {
        t.write(new Uint8Array(ev.data));
      } else if (typeof ev.data === "string") {
        t.write(ev.data);
      }
    };

    ws.onclose = (ev) => {
      if (disposed || disposedRef.current) { wsRef.current = null; return; }
      wsRef.current = null;
      setStatus("disconnected");
      if (ev.code !== 1000 && retriesRef.current < 3) {
        retriesRef.current++;
        setTimeout(() => { if (!disposed && !disposedRef.current) doReconnect(); }, 1500 * retriesRef.current);
      }
    };

    ws.onerror = () => {
      if (disposed || disposedRef.current) return;
      setStatus("disconnected");
      if (retriesRef.current < 3) {
        retriesRef.current++;
        setTimeout(() => { if (!disposed && !disposedRef.current) doReconnect(); }, 1500 * retriesRef.current);
      }
    };

    return () => {
      disposed = true;
      clearInterval(pingInterval);
      ws.onerror = null;
      ws.onclose = null;
      if (ws.readyState === WebSocket.OPEN) ws.close(1000);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connKey]);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", bgcolor: "#1e1e1e" }}>
      <Box sx={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        bgcolor: "#252526", borderBottom: "1px solid #333", height: TOOLBAR_H, px: 0.5,
        flexShrink: 0, userSelect: "none",
      }}>
        <Stack direction="row" spacing={0.5} alignItems="center">
          <Box sx={{
            width: 8, height: 8, borderRadius: "50%", flexShrink: 0,
            bgcolor: status === "connected" ? "#52c41a" : status === "connecting" ? "#faad14" : "#ff4d4f",
          }} />
          <Box component="span" sx={{
            fontSize: 10, color: status === "connected" ? "#52c41a" : status === "connecting" ? "#faad14" : "#ff4d4f",
            textTransform: "uppercase",
          }}>
            {status}
          </Box>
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
      <Box ref={termRef} sx={{
        flex: 1, overflow: "hidden",
        "& .xterm": { height: "100%", padding: "0 4px" },
      }} />
    </Box>
  );
}
