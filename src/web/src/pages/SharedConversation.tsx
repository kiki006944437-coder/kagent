import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Box, CircularProgress, Typography, Card, CardContent, Chip, AppBar, Toolbar } from "@mui/material";
import MessageIcon from "@mui/icons-material/Message";
import api from "../api/client";
import MarkdownMessage from "../components/MarkdownMessage";

interface SharedMsg { role: string; content: string; created_at: string | null }

export default function SharedConversationPage() {
  const { token } = useParams<{ token: string }>();
  const [title, setTitle] = useState("");
  const [messages, setMessages] = useState<SharedMsg[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/conversation/shared/${token}`);
        setTitle(data.data?.title || "Shared Chat");
        setMessages(data.data?.messages || []);
      } catch {
        setError("This shared conversation is not available.");
      }
      finally { setLoading(false); }
    })();
  }, [token]);

  if (loading) return <Box sx={{ display: "flex", justifyContent: "center", mt: 10 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <AppBar position="static" color="default" elevation={0} sx={{ borderBottom: 1, borderColor: "divider" }}>
        <Toolbar sx={{ gap: 2 }}>
          <Typography variant="h6">{title}</Typography>
          <Chip label="Shared" color="primary" size="small" />
        </Toolbar>
      </AppBar>
      <Box sx={{ maxWidth: 800, mx: "auto", p: 3 }}>
        {error ? (
          <Box sx={{ textAlign: "center", py: 10, color: "text.disabled" }}>
            <Typography>{error}</Typography>
          </Box>
        ) : (
          <Box>
            {messages.map((m, i) => (
              <Card
                key={i}
                sx={{
                  mb: 1.5,
                  bgcolor: m.role === "assistant" ? "#f6ffed" : "#f0f5ff",
                }}
              >
                <CardContent sx={{ py: 1, "&:last-child": { pb: 1 } }}>
                  <Typography variant="caption">
                    <MessageIcon fontSize="inherit" sx={{ mr: 0.5, verticalAlign: "middle" }} />
                    {m.role === "user" ? "User" : "Claude"}
                    {m.created_at && (
                      <Typography component="span" variant="caption" color="text.disabled" sx={{ ml: 1 }}>
                        {new Date(m.created_at).toLocaleString()}
                      </Typography>
                    )}
                  </Typography>
                  <Box sx={{ mt: 0.5, fontSize: 13 }}>
                    {m.role === "assistant" ? (
                      <MarkdownMessage content={m.content} />
                    ) : (
                      <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>{m.content}</Typography>
                    )}
                  </Box>
                </CardContent>
              </Card>
            ))}
          </Box>
        )}
        <Typography variant="caption" color="text.disabled" textAlign="center" sx={{ mt: 3, display: "block" }}>
          Shared from K-Agent
        </Typography>
      </Box>
    </Box>
  );
}
