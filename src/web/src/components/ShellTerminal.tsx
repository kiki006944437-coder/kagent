import { useCallback, useEffect, useRef, useState } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { Tag, Button, Space } from "antd";
import { ReloadOutlined, PlusOutlined, MinusOutlined, ClearOutlined, PauseCircleOutlined } from "@ant-design/icons";
import { getToken } from "../api/auth";

export default function ShellTerminal() {
  const termRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const term = useRef<Terminal | null>(null);
  const [status, setStatus] = useState<"connecting" | "connected" | "disconnected">("connecting");
  const [key, setKey] = useState(0);
  const [fontSize, setFontSize] = useState(() => {
    return parseInt(localStorage.getItem("termFontSize") || "14", 10);
  });

  const updateFontSize = (s: number) => {
    setFontSize(s);
    localStorage.setItem("termFontSize", String(s));
  };

  const doReconnect = useCallback(() => setKey((k) => k + 1), []);

  useEffect(() => {
    let retries = 0;
    const maxRetries = 3;

    if (!termRef.current) return;

    const t = new Terminal({
      cursorBlink: true,
      fontSize,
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
      setStatus("connected");
      t.writeln(`\x1b[32m● Connected ${new Date().toLocaleTimeString()}\x1b[0m`);
    };

    ws.onmessage = (ev) => {
      if (ev.data instanceof Blob) {
        ev.data.arrayBuffer().then((buf) => t.write(new Uint8Array(buf)));
      } else {
        t.write(ev.data);
      }
    };

    ws.onclose = () => {
      setStatus("disconnected");
      t.writeln(`\x1b[31m○ Disconnected ${new Date().toLocaleTimeString()}\x1b[0m`);
    };

    ws.onerror = () => {
      setStatus("disconnected");
      if (retries < maxRetries) {
        retries++;
        t.write(`\r\n\x1b[33mReconnecting (${retries}/${maxRetries})...\x1b[0m\r\n`);
        setTimeout(doReconnect, 2000 * retries);
      } else {
        t.write("\r\n\x1b[31mConnection failed after 3 retries.\x1b[0m\r\n");
      }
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
  }, [key, fontSize]);

  const statusTag = {
    connecting: <Tag color="orange" style={{ margin: "4px 8px" }}>Connecting...</Tag>,
    connected: <Tag color="green" style={{ margin: "4px 8px" }}>Connected</Tag>,
    disconnected: <Tag color="red" style={{ margin: "4px 8px" }}>Disconnected</Tag>,
  };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Space size={4} style={{ margin: "4px 8px" }}>
          {statusTag[status]}
          {status === "disconnected" && (
            <Button size="small" icon={<ReloadOutlined />} onClick={doReconnect}>Reconnect</Button>
          )}
        </Space>
        <Space size={4} style={{ margin: "4px 8px" }}>
          <Button size="small" icon={<MinusOutlined />} onClick={() => updateFontSize(Math.max(10, fontSize - 1))} />
          <span style={{ fontSize: 12 }}>{fontSize}px</span>
          <Button size="small" icon={<PlusOutlined />} onClick={() => updateFontSize(Math.min(24, fontSize + 1))} />
          <Button size="small" icon={<ClearOutlined />} onClick={() => term.current?.clear()} />
          <Button size="small" icon={<PauseCircleOutlined />} onClick={() => {
            if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send("\x03");
            if (term.current) term.current.write("^C\r\n");
          }} title="Ctrl+C" />
        </Space>
      </div>
      <div
        ref={termRef}
        style={{ width: "100%", height: "calc(100vh - 320px)", background: "#1e1e1e" }}
      />
    </div>
  );
}
