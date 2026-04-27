import { useEffect, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { getToken } from "../api/auth";

export default function ShellTerminal() {
  const termRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const term = useRef<Terminal | null>(null);

  useEffect(() => {
    if (!termRef.current) return;

    const t = new Terminal({
      cursorBlink: true,
      fontSize: 14,
      fontFamily: "Menlo, Monaco, 'Courier New', monospace",
      theme: { background: "#1e1e1e", foreground: "#d4d4d4" },
    });
    term.current = t;

    const fitAddon = new FitAddon();
    t.loadAddon(fitAddon);
    t.open(termRef.current);
    fitAddon.fit();

    const protocol = location.protocol === "https:" ? "wss" : "ws";
    const token = getToken();
    const ws = new WebSocket(`${protocol}://${location.host}/ws/terminal?token=${token}`);
    wsRef.current = ws;

    ws.onopen = () => {
      t.write("Connected to container\r\n");
    };

    ws.onmessage = (ev) => {
      if (ev.data instanceof Blob) {
        ev.data.arrayBuffer().then((buf) => t.write(new Uint8Array(buf)));
      } else {
        t.write(ev.data);
      }
    };

    ws.onclose = () => {
      t.write("\r\nDisconnected\r\n");
    };

    ws.onerror = () => {
      t.write("\r\nConnection error\r\n");
    };

    t.onData((data: string) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(data);
      }
    });

    t.onResize((size: { cols: number; rows: number }) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "resize", cols: size.cols, rows: size.rows }));
      }
    });

    const handleResize = () => fitAddon.fit();
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      ws.close();
      t.dispose();
    };
  }, []);

  return (
    <div
      ref={termRef}
      style={{ width: "100%", height: "calc(100vh - 280px)", background: "#1e1e1e" }}
    />
  );
}
