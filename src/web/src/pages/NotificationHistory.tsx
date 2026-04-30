import { useEffect, useState } from "react";
import { Card, CardContent, Box, Chip, CircularProgress, Button, Typography, Stack, Divider } from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import NotificationsIcon from "@mui/icons-material/Notifications";
import LoginIcon from "@mui/icons-material/Login";
import CloudIcon from "@mui/icons-material/Cloud";
import BoltIcon from "@mui/icons-material/Bolt";
import MessageIcon from "@mui/icons-material/Message";
import api from "../api/client";

interface Event {
  timestamp: string | null;
  event_type: string;
  detail: string;
  source: string;
}

const icons: Record<string, React.ReactNode> = {
  login: <LoginIcon fontSize="small" />,
  "worker.created": <CloudIcon fontSize="small" sx={{ color: "#52c41a" }} />,
  "worker.started": <BoltIcon fontSize="small" sx={{ color: "#1677ff" }} />,
  "worker.stopped": <BoltIcon fontSize="small" sx={{ color: "#faad14" }} />,
  conversation_started: <MessageIcon fontSize="small" sx={{ color: "#722ed1" }} />,
};

const colors: Record<string, "success" | "primary" | "warning" | "secondary" | "default"> = {
  login: "primary", "worker.created": "success", "worker.started": "primary",
  "worker.stopped": "warning", conversation_started: "secondary",
};

function fmtTime(ts: string | null): string {
  if (!ts) return "-";
  return new Date(ts).toLocaleString();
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
    <Box sx={{ maxWidth: 700, mx: "auto" }}>
      <Card>
        <CardContent>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Typography variant="h6"><NotificationsIcon fontSize="small" sx={{ mr: 0.5 }} />Notification History</Typography>
            <Button startIcon={<RefreshIcon />} loading={loading} onClick={fetchEvents}>Refresh</Button>
          </Stack>
          {events.length === 0 ? (
            <Box sx={{ textAlign: "center", py: 5, color: "text.disabled" }}>
              <Typography>No notifications yet.</Typography>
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
                      {icons[e.event_type] || <NotificationsIcon fontSize="small" />}
                    </Box>
                    {i < events.length - 1 && <Divider orientation="vertical" sx={{ position: "absolute", left: 15, top: 40, bottom: 0, height: "auto" }} />}
                    <Box>
                      <Stack direction="row" alignItems="center" gap={1}>
                        <Chip label={e.event_type} color={colors[e.event_type] || "default"} size="small" />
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
    </Box>
  );
}
