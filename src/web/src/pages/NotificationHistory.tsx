import { useEffect, useState } from "react";
import { Card, Timeline, Tag, Button, Spin, Empty } from "antd";
import { ReloadOutlined, LoginOutlined, CloudServerOutlined, ThunderboltOutlined, MessageOutlined, BellOutlined } from "@ant-design/icons";
import api from "../api/client";

interface Event {
  timestamp: string | null;
  event_type: string;
  detail: string;
  source: string;
}

const icons: Record<string, React.ReactNode> = {
  login: <LoginOutlined />,
  "worker.created": <CloudServerOutlined style={{ color: "#52c41a" }} />,
  "worker.started": <ThunderboltOutlined style={{ color: "#1677ff" }} />,
  "worker.stopped": <ThunderboltOutlined style={{ color: "#faad14" }} />,
  conversation_started: <MessageOutlined style={{ color: "#722ed1" }} />,
};

const colors: Record<string, string> = {
  login: "blue", "worker.created": "green", "worker.started": "blue",
  "worker.stopped": "orange", conversation_started: "purple",
};

function fmtTime(ts: string | null): string {
  if (!ts) return "-";
  const d = new Date(ts);
  return d.toLocaleString();
}

export default function NotificationHistoryPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchEvents() {
    setLoading(true);
    try {
      const { data } = await api.get("/activity/feed", { params: { limit: 200 } });
      setEvents(data.data?.events || []);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }

  useEffect(() => { fetchEvents(); }, []);

  return (
    <Card
      title={<><BellOutlined /> Notification History</>}
      extra={<Button icon={<ReloadOutlined />} loading={loading} onClick={fetchEvents}>Refresh</Button>}
      style={{ maxWidth: 700, margin: "0 auto" }}
    >
      {events.length === 0 ? (
        <Empty description="No notifications yet." />
      ) : (
        <Spin spinning={loading}>
          <Timeline
            items={events.map((e) => ({
              dot: icons[e.event_type] || undefined,
              children: (
                <div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <Tag color={colors[e.event_type] || "default"}>{e.event_type}</Tag>
                    <span style={{ fontSize: 11, color: "#999" }}>{fmtTime(e.timestamp)}</span>
                  </div>
                  <div style={{ marginTop: 2, fontSize: 13 }}>{e.detail}</div>
                </div>
              ),
            }))}
          />
        </Spin>
      )}
    </Card>
  );
}
