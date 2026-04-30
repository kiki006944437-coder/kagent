import { useEffect, useRef, useState } from "react";
import { Box, TextField, Button, Card, CardContent, Stack, CircularProgress, Typography, IconButton, List, ListItemButton, ListItemText, Dialog, DialogTitle, DialogActions, Tooltip } from "@mui/material";
import SendIcon from "@mui/icons-material/Send";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import RefreshIcon from "@mui/icons-material/Refresh";
import ClearAllIcon from "@mui/icons-material/ClearAll";
import MenuOpenIcon from "@mui/icons-material/MenuOpen";
import MenuIcon from "@mui/icons-material/Menu";
import MessageIcon from "@mui/icons-material/Message";
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";
import { useToast } from "../hooks/useToast";
import MarkdownMessage from "./MarkdownMessage";
import api from "../api/client";

interface ChatMessage { role: "user" | "assistant"; content: string; timestamp: number; thinking?: string }
interface Session { id: string; title: string; created_at: string | null; message_count?: number }

function relativeTime(d: string | null): string {
  if (!d) return "";
  const diff = Date.now() - new Date(d).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}

export default function QAMode({ workerId }: { workerId?: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [todayTokens, setTodayTokens] = useState(0);
  const [modelName, setModelName] = useState("");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const chatEnd = useRef<HTMLDivElement>(null);
  const { success, error } = useToast();
  const suggestions = ["Explain quantum computing", "Write a Python script", "Debug this error", "Summarize a document", "Create a React component", "Optimize SQL query"];
  const [placeholder] = useState(suggestions[Math.floor(Math.random() * suggestions.length)]);

  useEffect(() => {
    api.get("/users/me/agent-config").then(({ data }) => setModelName(data.data?.model || "Claude"));
    loadSessions();
  }, []);

  useEffect(() => {
    api.get("/stats/tokens/summary").then(({ data }) => setTodayTokens(data.data?.today?.total || 0));
  }, [messages]);

  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  async function loadSessions() {
    try {
      const { data } = await api.get("/conversation/sessions");
      setSessions(data.data.sessions || []);
    } catch { /* ignore */ }
  }

  async function loadMessages(id: string) {
    try {
      const { data } = await api.get(`/conversation/sessions/${id}/messages`);
      setMessages(data.data.messages.map((m: { role: string; content: string }) => ({
        role: m.role, content: m.content, timestamp: Date.now(),
      })));
    } catch { setMessages([]); }
  }

  function handleNewChat() { setSessionId(null); setMessages([]); inputRef.current?.focus(); }
  function handleSelectSession(id: string) { setSessionId(id); loadMessages(id); }

  async function handleDeleteSession(id: string) {
    try { await api.delete(`/conversation/sessions/${id}`); if (sessionId === id) { setSessionId(null); setMessages([]); } loadSessions(); success("Deleted"); }
    catch { error("Delete failed"); }
  }

  function handleStop() { abortRef.current?.abort(); setSending(false); }

  async function handleSend() { const text = input.trim(); if (!text) return; setInput(""); doSend(text); }

  async function doSend(prompt: string) {
    if (!prompt.trim()) return;
    const msg: ChatMessage = { role: "user", content: prompt, timestamp: Date.now() };
    const assistantMsg: ChatMessage = { role: "assistant", content: "", timestamp: Date.now() };
    setMessages((m) => [...m, msg, assistantMsg]);
    setSending(true);
    setTimeout(() => inputRef.current?.focus(), 100);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const token = localStorage.getItem("access_token");
      const response = await fetch("/api/conversation/stream", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ prompt, conversation_id: sessionId || undefined, worker_id: workerId || undefined }),
        signal: controller.signal,
      });
      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader");
      const decoder = new TextDecoder();
      let fullContent = "";
      let thinking = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        for (const line of text.split("\n")) {
          if (line.startsWith("data: ")) {
            try {
              const evt = JSON.parse(line.slice(6));
              if (evt.type === "assistant" && evt.message?.content) {
                for (const block of evt.message.content) {
                  if (block.type === "thinking") thinking += (block.thinking || "");
                  if (block.type === "text") fullContent += block.text;
                }
                setMessages((m) => m.map((msg, i) =>
                  i === m.length - 1 ? { ...msg, content: fullContent, thinking: thinking || undefined } : msg
                ));
              }
            } catch { /* partial */ }
          }
        }
      }
      if (!sessionId) { await loadSessions(); }
    } catch {
      try {
        const { data } = await api.post("/conversation/send", { prompt, conversation_id: sessionId || undefined, worker_id: workerId || undefined });
        setMessages((m) => m.map((msg2, i) => i === m.length - 1 ? { ...msg2, content: data.data.response } : msg2));
        if (!sessionId && data.data?.conversation_id) { setSessionId(data.data.conversation_id); await loadSessions(); }
      } catch (e: any) {
        const detail = e.response?.data?.detail || e.response?.statusText || "";
        error(detail || "Send failed — is your worker running?");
        setMessages((m) => m.slice(0, -1));
      }
    } finally { setSending(false); }
  }

  const SIDEBAR_W = 220;

  return (
    <Box sx={{ display: "flex", height: "100%", bgcolor: "background.paper" }}>
      {sidebarOpen && (
        <Box sx={{ width: SIDEBAR_W, bgcolor: "#fafafa", borderRight: 1, borderColor: "divider", overflow: "auto", flexShrink: 0 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 1, borderBottom: 1, borderColor: "divider" }}>
            <Typography variant="body2" fontWeight={600}>History</Typography>
            <Stack direction="row" gap={0.5}>
              <IconButton size="small" onClick={handleNewChat}><AddIcon fontSize="small" /></IconButton>
              <IconButton size="small" onClick={() => setSidebarOpen(false)}><MenuOpenIcon fontSize="small" /></IconButton>
            </Stack>
          </Stack>
          <List dense disablePadding>
            {sessions.length === 0 ? (
              <Box sx={{ textAlign: "center", color: "text.disabled", fontSize: 11, py: 2 }}>No conversations yet</Box>
            ) : sessions.map((s) => (
              <ListItemButton key={s.id} selected={s.id === sessionId}
                onClick={() => handleSelectSession(s.id)}
                sx={{ px: 1.5, py: 0.5 }}>
                <MessageIcon sx={{ mr: 1, fontSize: 11, color: "text.disabled", flexShrink: 0 }} />
                <ListItemText primary={s.title || "Chat"} primaryTypographyProps={{ fontSize: 11, noWrap: true }} />
                <Typography variant="caption" color="text.disabled" sx={{ mr: 0.5, flexShrink: 0 }}
                  onClick={(e: React.MouseEvent) => { e.stopPropagation(); handleDeleteSession(s.id); }}>
                  {relativeTime(s.created_at)}
                </Typography>
                <IconButton size="small" sx={{ fontSize: 10 }}
                  onClick={(e: React.MouseEvent) => { e.stopPropagation(); handleDeleteSession(s.id); }}><DeleteIcon sx={{ fontSize: 12 }} /></IconButton>
              </ListItemButton>
            ))}
          </List>
        </Box>
      )}
      <Box sx={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ px: 1.5, py: 0.5, borderBottom: 1, borderColor: "divider" }}>
          <Stack direction="row" spacing={0.5} alignItems="center">
            {!sidebarOpen && <IconButton size="small" onClick={() => setSidebarOpen(true)}><MenuIcon fontSize="small" /></IconButton>}
            <Typography variant="caption" color="text.disabled">
              {modelName && `Model: ${modelName}`}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center">
            {messages.length > 0 && (<>
              <IconButton size="small" onClick={() => {
                const text = messages.map((m) => `${m.role === "user" ? "You" : "Claude"}: ${m.content}`).join("\n\n");
                navigator.clipboard.writeText(text); success("Copied all");
              }}><ContentCopyIcon fontSize="small" /></IconButton>
              <IconButton size="small" onClick={() => setConfirmClear(true)}><ClearAllIcon fontSize="small" /></IconButton>
            </>)}
            {todayTokens > 0 && <Typography variant="caption" color="text.disabled">Tokens: {todayTokens >= 1000 ? `${(todayTokens/1000).toFixed(1)}K` : todayTokens}</Typography>}
          </Stack>
        </Stack>
        <Box sx={{ flex: 1, display: "flex" }}>
          <Box sx={{ flex: 1, display: "flex", flexDirection: "column", maxWidth: 700, mx: "auto", p: 2 }}>
            <Box sx={{ flex: 1, overflow: "auto", p: 2 }}>
              {sending && messages.length > 0 && messages[messages.length - 1].role === "user" && (
                <Card sx={{ mb: 1.5, bgcolor: "background.paper" }}>
                  <CardContent sx={{ py: 1, "&:last-child": { pb: 1 } }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <CircularProgress size={16} />
                      <Typography variant="body2" color="text.secondary">Waiting for response...</Typography>
                    </Stack>
                  </CardContent>
                </Card>
              )}
              {messages.length === 0 ? (
                <Box sx={{ textAlign: "center", mt: 10 }}>
                  <Typography variant="body1" color="text.disabled">Ask Claude anything</Typography>
                  <Stack direction="row" spacing={1} justifyContent="center" flexWrap="wrap" sx={{ mt: 2 }}>
                    {["Explain quantum computing", "Write a Python script", "Debug this error", "Summarize a document"].map((s) => (
                      <Button key={s} size="small" variant="outlined" onClick={() => setInput(s)}>{s}</Button>
                    ))}
                  </Stack>
                </Box>
              ) : (
                messages.map((m, i) => (
                  <Card key={i} sx={{ mb: 1.5, bgcolor: m.role === "user" ? "#e6f4ff" : "background.paper", borderColor: m.role === "user" ? "#91caff" : "divider" }}>
                    <CardContent sx={{ py: 1, "&:last-child": { pb: 1 } }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
                        <Typography variant="caption" fontWeight={600}>{m.role === "user" ? "You" : "Claude"}</Typography>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <Tooltip title={new Date(m.timestamp).toLocaleString()}>
                            <Typography variant="caption" color="text.disabled" sx={{ cursor: "default" }}>{new Date(m.timestamp).toLocaleTimeString()}</Typography>
                          </Tooltip>
                          {m.role === "assistant" && (<>
                            <IconButton size="small" onClick={() => { navigator.clipboard.writeText(m.content); success("Copied"); }}><ContentCopyIcon sx={{ fontSize: 14 }} /></IconButton>
                            <IconButton size="small" onClick={async () => {
                              const userMsgs = messages.filter((x) => x.role === "user");
                              if (userMsgs.length === 0) return;
                              const lastUser = userMsgs[userMsgs.length - 1];
                              setMessages((x) => x.slice(0, -1));
                              doSend(lastUser.content);
                            }}><RefreshIcon sx={{ fontSize: 14 }} /></IconButton>
                          </>)}
                        </Stack>
                      </Stack>
                      {m.role === "assistant" && (m as any).thinking && (
                        <details style={{ marginBottom: 8 }}>
                          <summary style={{ color: "#999", cursor: "pointer", fontSize: 12 }}>Thinking...</summary>
                          <Box sx={{ color: "text.secondary", fontSize: 12, mt: 0.5, p: 1, bgcolor: "#f5f5f5", borderRadius: 1, whiteSpace: "pre-wrap" }}>{(m as any).thinking}</Box>
                        </details>
                      )}
                      <Box sx={{ fontSize: 14 }}>
                        {m.role === "assistant" ? <MarkdownMessage content={m.content} /> : m.content}
                      </Box>
                    </CardContent>
                  </Card>
                ))
              )}
              <div ref={chatEnd} />
            </Box>
            <Box sx={{ display: "flex", gap: 1, py: 1 }}>
              <Box sx={{ flex: 1 }}>
                <TextField multiline minRows={1} maxRows={4} fullWidth autoFocus size="small"
                  value={input} onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                  placeholder={`e.g. "${placeholder}"`}
                  slotProps={{ htmlInput: { maxLength: 4000 } }} />
                <Typography variant="caption" color="text.disabled" sx={{ textAlign: "right", mt: 0.25, display: "block" }}>
                  ~{Math.round(input.length / 4)} tokens{input.length > 500 ? " · " + input.length + " chars" : ""}
                </Typography>
              </Box>
              {sending ? (
                <Button color="error" onClick={handleStop}>Stop</Button>
              ) : (
                <Button variant="contained" endIcon={<SendIcon />} onClick={handleSend}>Send</Button>
              )}
            </Box>
          </Box>
        </Box>
      </Box>
      <Dialog open={confirmClear} onClose={() => setConfirmClear(false)}>
        <DialogTitle>Clear conversation?</DialogTitle>
        <DialogActions>
          <Button onClick={() => setConfirmClear(false)}>Cancel</Button>
          <Button onClick={() => { handleNewChat(); setConfirmClear(false); }}>Clear</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
