import { useEffect, useState } from "react";
import { Card, Timeline, Tag, Spin, Button, Empty, Typography } from "antd";
import {
  LoginOutlined, CloudServerOutlined, ThunderboltOutlined,
  MessageOutlined, ReloadOutlined,
} from "@ant-design/icons";
import api from "../api/client";

interface ActivityEvent {
  timestamp: string | null;
  event_type: string;
  detail: string;
  source: string;
}

const eventIcons: Record<string, React.ReactNode> = {
  "worker.created": <CloudServerOutlined style={{ color: "#52c41a" }} />,
  "worker.started": <ThunderboltOutlined style={{ color: "#1677ff" }} />,
  "worker.stopped": <ThunderboltOutlined style={{ color: "#faad14" }} />,
  login: <LoginOutlined style={{ color: "#1677ff" }} />,
  conversation_started: <MessageOutlined style={{ color: "#722ed1" }} />,
};

const eventColors: Record<string, string> = {
  "worker.created": "green",
  "worker.started": "blue",
  "worker.stopped": "orange",
  login: "blue",
  conversation_started: "purple",
};

function fmtTime(ts: string | null): string {
  if (!ts) return "-";
  const d = new Date(ts);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  if (diff < 60000) return "just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return d.toLocaleDateString();
}

export default function ActivityFeedPage() {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchFeed() {
    setLoading(true);
    try {
      const { data } = await api.get("/activity/feed", { params: { limit: 100 } });
      setEvents(data.data?.events || []);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }

  useEffect(() => { fetchFeed(); }, []);

  return (
    <Card
      title="Activity Feed"
      extra={<Button icon={<ReloadOutlined />} loading={loading} onClick={fetchFeed}>Refresh</Button>}
    >
      {events.length === 0 ? (
        <Empty description="No activity yet. Start a conversation or create a worker to see events." />
      ) : (
        <Spin spinning={loading}>
          <Timeline
            items={events.map((e) => ({
              dot: eventIcons[e.event_type] || undefined,
              children: (
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Tag color={eventColors[e.event_type] || "default"}>
                      {e.event_type}
                    </Tag>
                    <Typography.Text style={{ fontSize: 12, color: "#999" }}>
                      {fmtTime(e.timestamp)}
                    </Typography.Text>
                  </div>
                  <div style={{ marginTop: 4 }}>{e.detail}</div>
                </div>
              ),
            }))}
          />
        </Spin>
      )}
    </Card>
  );
}
