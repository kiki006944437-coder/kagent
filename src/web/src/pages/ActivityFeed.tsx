import { useEffect, useState } from "react";
import { Card, CardContent, Box, Chip, CircularProgress, Button, Typography, Stack, Divider } from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import LoginIcon from "@mui/icons-material/Login";
import CloudIcon from "@mui/icons-material/Cloud";
import BoltIcon from "@mui/icons-material/Bolt";
import MessageIcon from "@mui/icons-material/Message";
import api from "../api/client";

interface ActivityEvent {
  timestamp: string | null;
  event_type: string;
  detail: string;
  source: string;
}

const eventIcons: Record<string, React.ReactNode> = {
  "worker.created": <CloudIcon sx={{ color: "#52c41a" }} fontSize="small" />,
  "worker.started": <BoltIcon sx={{ color: "#1677ff" }} fontSize="small" />,
  "worker.stopped": <BoltIcon sx={{ color: "#faad14" }} fontSize="small" />,
  login: <LoginIcon sx={{ color: "#1677ff" }} fontSize="small" />,
  conversation_started: <MessageIcon sx={{ color: "#722ed1" }} fontSize="small" />,
};

const eventColors: Record<string, "success" | "primary" | "warning" | "secondary" | "default"> = {
  "worker.created": "success",
  "worker.started": "primary",
  "worker.stopped": "warning",
  login: "primary",
  conversation_started: "secondary",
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
    <Card>
      <CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
          <Typography variant="h6">Activity Feed</Typography>
          <Button startIcon={<RefreshIcon />} loading={loading} onClick={fetchFeed}>Refresh</Button>
        </Stack>
        {events.length === 0 ? (
          <Box sx={{ textAlign: "center", py: 5, color: "text.disabled" }}>
            <Typography>No activity yet. Start a conversation or create a worker to see events.</Typography>
          </Box>
        ) : (
          <>
            {loading && <CircularProgress size={24} sx={{ display: "block", mx: "auto", mb: 1 }} />}
            <Stack spacing={0}>
              {events.map((e, i) => (
                <Box key={i} sx={{ position: "relative", pl: 5, pb: i < events.length - 1 ? 2.5 : 0 }}>
                  <Box sx={{
                    position: "absolute", left: 0, top: 4,
                    width: 32, height: 32, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
                    bgcolor: "action.hover",
                  }}>
                    {eventIcons[e.event_type] || <BoltIcon fontSize="small" />}
                  </Box>
                  {i < events.length - 1 && <Divider orientation="vertical" sx={{ position: "absolute", left: 15, top: 40, bottom: 0, height: "auto" }} />}
                  <Box>
                    <Stack direction="row" alignItems="center" gap={1}>
                      <Chip label={e.event_type} color={eventColors[e.event_type] || "default"} size="small" />
                      <Typography variant="caption" color="text.disabled">{fmtTime(e.timestamp)}</Typography>
                    </Stack>
                    <Typography variant="body2" sx={{ mt: 0.5 }}>{e.detail}</Typography>
                  </Box>
                </Box>
              ))}
            </Stack>
          </>
        )}
      </CardContent>
    </Card>
  );
}
