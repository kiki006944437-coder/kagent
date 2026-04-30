import { useEffect, useState, useRef } from "react";

export interface Notification {
  type: string;
  detail: string;
  data: Record<string, unknown>;
  timestamp: number;
}

export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const wsRef = useRef<WebSocket | null>(null);
  const disposedRef = useRef(false);

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) return;

    disposedRef.current = false;
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const url = `${proto}://${location.host}/ws/notifications?token=${token}`;
    let ws: WebSocket | null = null;
    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout>;

    function connect() {
      if (disposed || disposedRef.current) return;
      ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed || disposedRef.current) {
          ws?.close(1000);
          return;
        }
      };

      ws.onmessage = (e) => {
        if (disposed || disposedRef.current) return;
        try {
          const msg = JSON.parse(e.data);
          if (msg.type === "ping") return;
          if (msg.type === "announcement") {
            setAnnouncement(msg.detail);
            return;
          }
          const notif: Notification = { ...msg, timestamp: Date.now() };
          setNotifications((prev) => [notif, ...prev].slice(0, 50));
          setUnread((n) => n + 1);
          // Sound cue via Web Audio API (short beep)
          try {
            const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
            if (ctx.state === "suspended") ctx.resume();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.value = 880;
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
            osc.connect(gain).connect(ctx.destination);
            osc.start(); osc.stop(ctx.currentTime + 0.12);
          } catch { /* ignore */ }
          // Desktop notification for supported browsers
          if (Notification.permission === "granted" && document.hidden) {
            try {
              new Notification("K-Agent — " + (msg.type || "Notification"), {
                body: msg.detail?.slice(0, 120) || "",
                icon: "/favicon.svg",
                tag: "k-agent-notif",
              });
            } catch { /* ignore */ }
          }
        } catch { /* ignore malformed messages */ }
      };

      ws.onclose = () => {
        wsRef.current = null;
        if (disposed || disposedRef.current) return;
        reconnectTimer = setTimeout(connect, 5000);
      };

      ws.onerror = () => {
        if (disposed || disposedRef.current) return;
        // onclose will fire after onerror, triggering reconnect
      };
    }

    connect();

    return () => {
      disposed = true;
      disposedRef.current = true;
      clearTimeout(reconnectTimer);
      if (ws) {
        ws.onerror = null;
        ws.onclose = null;
        if (ws.readyState === WebSocket.OPEN) ws.close(1000);
      }
    };
  }, []);

  function markAllRead() {
    setUnread(0);
  }

  return { notifications, unread, announcement, markAllRead };
}
