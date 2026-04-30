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

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) return;

    const proto = location.protocol === "https:" ? "wss" : "ws";
    const url = `${proto}://${location.host}/ws/notifications?token=${token}`;

    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout>;

    function connect() {
      ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg.type === "ping") return;
          // Handle broadcast announcements separately
          if (msg.type === "announcement") {
            setAnnouncement(msg.detail);
            return;
          }
          const notif: Notification = { ...msg, timestamp: Date.now() };
          setNotifications((prev) => [notif, ...prev].slice(0, 50));
          setUnread((n) => n + 1);
        } catch { /* ignore malformed messages */ }
      };

      ws.onclose = () => {
        reconnectTimer = setTimeout(connect, 5000);
      };

      ws.onerror = () => {
        ws?.close();
      };
    }

    connect();

    return () => {
      clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  function markAllRead() {
    setUnread(0);
  }

  return { notifications, unread, announcement, markAllRead };
}
