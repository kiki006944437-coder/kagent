import { useEffect, useRef, useState, useCallback } from "react";
import { Box, TextField, Button, Dialog, DialogTitle, DialogContent, DialogActions, Stack, Typography, IconButton, List, ListItemButton, Chip, CircularProgress, Divider } from "@mui/material";
import SendIcon from "@mui/icons-material/Send";
import CompressIcon from "@mui/icons-material/Compress";
import AddIcon from "@mui/icons-material/Add";
import MessageIcon from "@mui/icons-material/Message";
import DownloadIcon from "@mui/icons-material/Download";
import DeleteIcon from "@mui/icons-material/Delete";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import ShareIcon from "@mui/icons-material/Share";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { useToast } from "../hooks/useToast";
import api from "../api/client";
import ContextBar from "./ContextBar";
import FileTree from "./FileTree";
import MarkdownMessage from "./MarkdownMessage";

interface ChatMessage { role: "user" | "assistant"; content: string; timestamp: number }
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

interface Session { id: string; title: string; tags?: string; pinned?: boolean; created_at: string | null; message_count?: number }

export default function DocumentMode({ workerId }: { workerId?: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [threshold, setThreshold] = useState(30);
  const [fileRefresh, setFileRefresh] = useState(0);
  const [filePath, setFilePath] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileContent, setFileContent] = useState("");
  const [fileLoading, setFileLoading] = useState(false);
  const [scrolledUp, setScrolledUp] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [compressing, setCompressing] = useState(false);
  const chatContainer = useRef<HTMLDivElement>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionSearch, setSessionSearch] = useState("");
  const [searchResults, setSearchResults] = useState<{ conversation_id: string; conversation_title: string; role: string; snippet: string }[]>([]);
  const [searching, setSearching] = useState(false);
  const [useRegex, setUseRegex] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [codeSearch, setCodeSearch] = useState("");
  const [codeResults, setCodeResults] = useState<{ file: string; line: number; content: string }[]>([]);
  const [codeSearching, setCodeSearching] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedSessions, setSelectedSessions] = useState<Set<string>>(new Set());
  const [tagFilter, setTagFilter] = useState("");
  const [editingTitle, setEditingTitle] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [tagEditId, setTagEditId] = useState<string | null>(null);
  const [tagEditValue, setTagEditValue] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const chatEnd = useRef<HTMLDivElement>(null);
  const { success, error } = useToast();

  useEffect(() => {
    api.get("/users/me/agent-config").then(({ data }) => setThreshold(data.data.compress_threshold || 30));
    loadSessions();
  }, []);

  useEffect(() => {
    if (scrolledUp) setUnreadCount((c) => c + 1);
    else chatEnd.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function loadSessions() {
    try {
      const { data } = await api.get("/conversation/sessions");
      const list = data.data.sessions;
      setSessions(list);
      if (list.length > 0 && !sessionId) { setSessionId(list[0].id); loadMessages(list[0].id); }
    } catch { /* ignore */ }
  }

  async function loadMessages(id: string) {
    try {
      const { data } = await api.get(`/conversation/sessions/${id}/messages`);
      setMessages(data.data.messages.map((m: { role: string; content: string }) => ({ role: m.role, content: m.content, timestamp: Date.now() })));
    } catch { setMessages([]); }
  }

  const handleNewSession = useCallback(() => { setSessionId(null); setMessages([]); }, []);
  const handleSelectSession = useCallback((id: string) => { setSessionId(id); loadMessages(id); }, []);

  async function handleRenameSave() {
    if (!editingTitle || !editValue.trim()) { setEditingTitle(null); return; }
    try { await api.put(`/conversation/sessions/${editingTitle}/rename`, null, { params: { title: editValue.trim() } }); loadSessions(); }
    catch { error("Rename failed"); }
    setEditingTitle(null);
  }

  async function handleTagSave() {
    if (!tagEditId) return;
    try { await api.put(`/conversation/sessions/${tagEditId}/tags`, { tags: tagEditValue }); loadSessions(); }
    catch { error("Tag update failed"); }
    setTagEditId(null);
  }

  async function handleDeleteSession(id: string) {
    try { await api.delete(`/conversation/sessions/${id}`); if (sessionId === id) { setSessionId(null); setMessages([]); } loadSessions(); success("Session deleted"); }
    catch { error("Delete failed"); }
  }

  async function handleSend() {
    if (!input.trim()) return;
    let finalInput = input;
    const fileRefs = input.match(/@([^\s]+)/g);
    if (fileRefs) {
      for (const ref of fileRefs) {
        const fp = ref.slice(1);
        try { const { data } = await api.get("/containers/files/read", { params: { path: "/" + fp } }); finalInput = finalInput.replace(ref, `\n--- File: ${fp} ---\n${data.data?.content || "(empty)"}\n---\n`); }
        catch { /* keep @ref */ }
      }
    }
    const msg: ChatMessage = { role: "user", content: finalInput, timestamp: Date.now() };
    setMessages((m) => [...m, msg]); setInput(""); setSending(true);
    try {
      const recent = messages.slice(-20).map((m) => ({ role: m.role, content: m.content }));
      const { data } = await api.post("/conversation/send", { prompt: msg.content, history: recent, conversation_id: sessionId, worker_id: workerId || undefined });
      const reply: ChatMessage = { role: "assistant", content: data.data.response, timestamp: Date.now() };
      setMessages((m) => [...m, reply]);
      if (!sessionId) { setSessionId(data.data.conversation_id); loadSessions(); }
    } catch { error("Failed to send message — is the container running?"); }
    finally { setSending(false); }
  }

  async function handleCompress() {
    setCompressing(true);
    try { await api.post("/conversation/send", { prompt: "/compress", worker_id: workerId || undefined }); success("Context compressed"); }
    catch { error("Compress failed"); }
    finally { setCompressing(false); }
    setFileRefresh((k) => k + 1);
  }

  async function handleFileSelect(path: string, name: string) {
    setFilePath(path); setFileName(name); setFileContent(""); setFileLoading(true);
    try { const { data } = await api.get("/containers/files/read", { params: { path } }); setFileContent(data.data?.content || "(empty)"); }
    catch { setFileContent("Failed to read file"); }
    finally { setFileLoading(false); }
  }

  async function handleFileSave() {
    try { await api.post("/containers/files/write", { path: filePath, content: fileContent }); success("File saved"); setFilePath(""); }
    catch { error("Failed to save file"); }
  }

  const SIDEBAR_W = 250;

  return (
    <Box sx={{ display: "flex", height: "100%", bgcolor: "background.paper" }}>
      <Box sx={{ width: SIDEBAR_W, bgcolor: "#fafafa", borderRight: 1, borderColor: "divider", overflow: "auto", flexShrink: 0, display: "flex", flexDirection: "column" }}>
        <Box sx={{ p: 1, borderBottom: 1, borderColor: "divider" }}>
          <TextField size="small" placeholder={useRegex ? "Regex pattern..." : "Search sessions..."} fullWidth value={sessionSearch}
            onChange={(e) => { setSessionSearch(e.target.value); setSearchResults([]); }}
            onKeyDown={async (e: React.KeyboardEvent<HTMLInputElement>) => {
              if (e.key === "Enter") { const q = (e.target as HTMLInputElement).value.trim(); if (!q || q.length < 2) return; setSearching(true); try { const params: Record<string, string | number | boolean> = { q, limit: 10 }; if (useRegex) params.regex = true; if (fromDate) params.from_date = fromDate; if (toDate) params.to_date = toDate; const { data } = await api.get("/conversation/search", { params }); setSearchResults(data.data?.results || []); } catch { setSearchResults([]); } finally { setSearching(false); } }
            }} sx={{ mb: 0.5 }} />
          <Stack direction="row" gap={0.5} sx={{ mb: 0.5 }} flexWrap="wrap" alignItems="center">
            <Chip label={useRegex ? "Regex ON" : "Text"} size="small" color={useRegex ? "warning" : "default"} variant="outlined"
              onClick={() => setUseRegex(!useRegex)} sx={{ fontSize: 10 }} />
            <TextField type="date" size="small" label="From" InputLabelProps={{ shrink: true, sx: { fontSize: 11 } }}
              value={fromDate} onChange={(e) => setFromDate(e.target.value)}
              sx={{ "& input": { fontSize: 10, py: 0.25 }, width: 90 }} />
            <TextField type="date" size="small" label="To" InputLabelProps={{ shrink: true, sx: { fontSize: 11 } }}
              value={toDate} onChange={(e) => setToDate(e.target.value)}
              sx={{ "& input": { fontSize: 10, py: 0.25 }, width: 90 }} />
          </Stack>
          {tagFilter && (
            <Chip label={`Tag: ${tagFilter}`} size="small" color="secondary" onDelete={() => setTagFilter("")} sx={{ mb: 0.5, fontSize: 11 }} />
          )}
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="body2" fontWeight={600}>Sessions ({sessions.length})</Typography>
            <Stack direction="row" gap={0.5}>
              <IconButton size="small" onClick={handleNewSession}><AddIcon fontSize="small" /></IconButton>
              {sessions.length > 0 && (
                <IconButton size="small" href="/api/conversation/export-all" target="_blank"><DownloadIcon fontSize="small" /></IconButton>
              )}
              {selectMode && selectedSessions.size > 0 && (
                <IconButton size="small" color="error" onClick={async () => {
                  try { await api.post("/conversation/sessions/bulk-delete", [...selectedSessions]); success(`${selectedSessions.size} deleted`); setSelectedSessions(new Set()); setSelectMode(false); loadSessions(); }
                  catch { error("Failed"); }
                }}><DeleteIcon fontSize="small" /></IconButton>
              )}
              <Button size="small" sx={{ fontSize: 10, minWidth: 0, px: 0.5 }}
                onClick={() => { setSelectMode(!selectMode); setSelectedSessions(new Set()); }}>
                {selectMode ? "Done" : "Select"}
              </Button>
              {sessionId && (<>
                <IconButton size="small" onClick={async () => {
                  try { const { data } = await api.post(`/conversation/sessions/${sessionId}/share`); await navigator.clipboard.writeText(window.location.origin + data.data?.share_url); success("Share link copied!"); }
                  catch { error("Failed to share"); }
                }}><ShareIcon fontSize="small" /></IconButton>
                <IconButton size="small" href={`/api/conversation/sessions/${sessionId}/export`} target="_blank"><DownloadIcon fontSize="small" /></IconButton>
              </>)}
            </Stack>
          </Stack>
        </Box>
        {searchResults.length > 0 && (
          <Box sx={{ borderBottom: 1, borderColor: "divider", p: 1 }}>
            <Typography variant="caption" color="text.disabled">Message search ({searchResults.length} results)</Typography>
            {searchResults.map((r, i) => (
              <Box key={i} onClick={() => { handleSelectSession(r.conversation_id); setSearchResults([]); setSessionSearch(""); }}
                sx={{ cursor: "pointer", py: 0.5, borderBottom: "1px solid #f5f5f5" }}>
                <Typography variant="caption" fontWeight={600}>{r.conversation_title}</Typography>
                <Box sx={{ fontSize: 10, color: "text.secondary", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  <Chip label={r.role} color={r.role === "user" ? "primary" : "success"} size="small" sx={{ fontSize: 9, mr: 0.5 }} />
                  {r.snippet}
                </Box>
              </Box>
            ))}
          </Box>
        )}
        {searching && <CircularProgress size={16} sx={{ mx: "auto", my: 1 }} />}
        <List dense disablePadding sx={{ flex: 1, overflow: "auto" }}>
          {sessions.filter((s) => {
            const matchSearch = (s.title || "").toLowerCase().includes(sessionSearch.toLowerCase());
            const matchTag = !tagFilter || (s.tags || "").split(",").some((t) => t.trim() === tagFilter);
            return matchSearch && matchTag;
          }).map((s) => (
            <ListItemButton key={s.id} selected={s.id === sessionId || (selectMode && selectedSessions.has(s.id))}
              onClick={() => selectMode ? setSelectedSessions((prev) => { const n = new Set(prev); n.has(s.id) ? n.delete(s.id) : n.add(s.id); return n; }) : handleSelectSession(s.id)}
              onDoubleClick={() => { if (!selectMode) { setEditingTitle(s.id); setEditValue(s.title || ""); } }}
              sx={{ px: 1, py: 0.5 }}>
              {selectMode && (
                <Box component="span" sx={{ mr: 0.5, color: selectedSessions.has(s.id) ? "primary.main" : "text.disabled" }}>
                  {selectedSessions.has(s.id) ? "☑" : "☐"}
                </Box>
              )}
              <Box component="span" sx={{ cursor: "pointer", mr: 0.5, fontSize: 11, color: s.pinned ? "primary.main" : "text.disabled" }}
                onClick={(e: React.MouseEvent) => { e.stopPropagation(); api.post(`/conversation/sessions/${s.id}/pin`).then(() => loadSessions()).catch(() => {}); }}>
                {s.pinned ? "📌" : "📍"}
              </Box>
              <MessageIcon sx={{ mr: 0.5, fontSize: 12, color: "text.disabled", flexShrink: 0 }} />
              {editingTitle === s.id ? (
                <TextField size="small" autoFocus value={editValue} onChange={(e) => setEditValue(e.target.value)}
                  onKeyDown={(e: React.KeyboardEvent) => { if (e.key === "Enter") handleRenameSave(); if (e.key === "Escape") setEditingTitle(null); }}
                  onBlur={handleRenameSave} sx={{ flex: 1, fontSize: 12 }} />
              ) : (
                <Typography variant="caption" noWrap sx={{ flex: 1 }}>{s.title || "Chat"}</Typography>
              )}
              <Typography variant="caption" color="text.disabled" sx={{ mr: 0.5 }}>{relativeTime(s.created_at)}</Typography>
              {s.tags && s.tags.split(",").filter(Boolean).map((t) => (
                <Chip key={t} label={t} size="small" color="secondary" variant="outlined" sx={{ fontSize: 9, mr: 0.25 }}
                  onClick={(e: React.MouseEvent) => { e.stopPropagation(); setTagFilter(t); }} />
              ))}
              {tagEditId === s.id ? (
                <TextField size="small" autoFocus value={tagEditValue} onChange={(e) => setTagEditValue(e.target.value)}
                  onKeyDown={(e: React.KeyboardEvent) => { if (e.key === "Enter") handleTagSave(); if (e.key === "Escape") setTagEditId(null); }}
                  onBlur={handleTagSave} placeholder="tag1, tag2" sx={{ width: 80, fontSize: 10 }} />
              ) : (
                <IconButton size="small" sx={{ fontSize: 9, p: 0 }} onClick={(e: React.MouseEvent) => { e.stopPropagation(); setTagEditId(s.id); setTagEditValue(s.tags || ""); }}>🏷</IconButton>
              )}
              <IconButton size="small" color="error" onClick={(e: React.MouseEvent) => { e.stopPropagation(); setConfirmDelete(s.id); }}>
                <DeleteIcon sx={{ fontSize: 12 }} />
              </IconButton>
            </ListItemButton>
          ))}
        </List>
        <Divider />
        <TextField size="small" placeholder="Search code (grep)..." fullWidth
          value={codeSearch}
          onChange={(e) => { setCodeSearch(e.target.value); setCodeResults([]); }}
          onKeyDown={async (e: React.KeyboardEvent<HTMLInputElement>) => {
            if (e.key === "Enter") {
              const q = (e.target as HTMLInputElement).value.trim();
              if (!q || q.length < 2) return;
              setCodeSearching(true);
              try {
                const { data } = await api.get("/containers/grep", {
                  params: { q, path: ".", worker_id: workerId || undefined },
                });
                setCodeResults(data.data?.results || []);
              } catch { setCodeResults([]); }
              finally { setCodeSearching(false); }
            }
          }}
          slotProps={{ input: { sx: { fontSize: 11, "& input": { py: 0.25 } } } }}
          sx={{ mx: 0.5, my: 0.25, width: "auto" }} />
        {codeResults.length > 0 && (
          <Box sx={{ borderBottom: 1, borderColor: "divider", maxHeight: 150, overflow: "auto" }}>
            <Typography variant="caption" color="text.disabled" sx={{ px: 1.5, py: 0.25, display: "block" }}>
              {codeResults.length} result{codeResults.length > 1 ? "s" : ""} for "{codeSearch}"
            </Typography>
            {codeResults.map((r, i) => (
              <Box key={i} onClick={() => handleFileSelect(r.file, r.file.split("/").pop() || r.file)}
                sx={{ cursor: "pointer", px: 1.5, py: 0.25, "&:hover": { bgcolor: "action.hover" } }}>
                <Typography variant="caption" fontWeight={600} color="primary.main" noWrap>{r.file}:{r.line}</Typography>
                <Typography variant="caption" noWrap display="block" color="text.secondary">{r.content}</Typography>
              </Box>
            ))}
          </Box>
        )}
        {codeSearching && <CircularProgress size={12} sx={{ mx: "auto", my: 0.5 }} />}
        <Box sx={{ fontWeight: 600, px: 1.5, py: 0.5, fontSize: 12, bgcolor: "#f5f5f5" }}>Workspace Files</Box>
        <Box sx={{ flex: 1, overflow: "auto" }}>
          <FileTree refreshKey={fileRefresh} workerId={workerId} onFileSelect={handleFileSelect} onRefresh={() => setFileRefresh((k) => k + 1)} />
        </Box>
      </Box>
      <Box sx={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        {sessionId && (
          <Typography variant="body2" fontWeight={600} sx={{ px: 2, py: 0.5, borderBottom: 1, borderColor: "divider" }}>
            {sessions.find((s) => s.id === sessionId)?.title || "Chat"}
          </Typography>
        )}
        <ContextBar threshold={threshold} onCompress={handleCompress} />
        <Box ref={chatContainer} sx={{ flex: 1, overflow: "auto", p: 2 }} onScroll={() => {
          const el = chatContainer.current;
          if (el) setScrolledUp(el.scrollHeight - el.scrollTop - el.clientHeight > 100);
        }}>
          {messages.length === 0 && (
            <Typography textAlign="center" color="text.disabled" sx={{ mt: 10, fontSize: 16 }}>
              Start a conversation with Claude
            </Typography>
          )}
          {messages.map((m, i) => (
            <Box key={i} sx={{ mb: 2, textAlign: m.role === "user" ? "right" : "left" }}>
              <Box sx={{
                display: "inline-block", maxWidth: "80%", p: "8px 16px", borderRadius: 1,
                bgcolor: m.role === "user" ? "primary.main" : "background.paper",
                color: m.role === "user" ? "primary.contrastText" : "text.primary",
                border: m.role === "assistant" ? 1 : 0, borderColor: "divider",
              }}>
                {m.role === "assistant" ? <MarkdownMessage content={m.content} workerId={workerId} /> : m.content}
              </Box>
            </Box>
          ))}
          <div ref={chatEnd} />
          {scrolledUp && (<>
            <IconButton size="small" sx={{ position: "absolute", top: 8, right: 32, bgcolor: "background.paper" }}
              onClick={() => chatContainer.current?.scrollTo({ top: 0, behavior: "smooth" })}><KeyboardArrowUpIcon /></IconButton>
            <IconButton size="small" sx={{ position: "absolute", bottom: 80, right: 32, bgcolor: "background.paper" }}
              onClick={() => { chatEnd.current?.scrollIntoView({ behavior: "smooth" }); setUnreadCount(0); }}>
              {unreadCount > 0 && <Chip label={unreadCount} color="primary" size="small" />}
              <KeyboardArrowDownIcon />
            </IconButton>
          </>)}
        </Box>
        <Box sx={{ p: 1, borderTop: 1, borderColor: "divider", display: "flex", gap: 1 }}>
          <Button startIcon={<CompressIcon />} onClick={handleCompress} loading={compressing} size="small">Compress</Button>
          <Button startIcon={<ContentCopyIcon />} size="small" disabled={messages.length === 0}
            onClick={() => {
              const text = messages.map((m) => `${m.role === "user" ? "You" : "Claude"}:\n${m.content}\n`).join("\n");
              navigator.clipboard.writeText(text); success("Conversation copied");
            }}>Copy</Button>
          <Button size="small" disabled={messages.length === 0} onClick={() => {
            const text = messages.map((m) => `## ${m.role === "user" ? "You" : "Claude"}\n\n${m.content}\n\n---\n`).join("\n");
            const w = window.open("", "_blank", "width=800,height=600");
            if (w) {
              w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Conversation</title>
<style>body{font-family:system-ui,sans-serif;max-width:720px;margin:2rem auto;padding:0 1rem;line-height:1.6;color:#222}
h2{margin:1.5rem 0 0.5rem;font-size:1rem}hr{margin:1.5rem 0;border:0;border-top:1px solid #eee}
pre{background:#f5f5f5;padding:1rem;border-radius:4px;overflow-x:auto}@media print{body{margin:0}}</style></head>
<body>${text.replace(/\n/g,"<br>").replace(/```(\w*)\n([\s\S]*?)```/g,"<pre><code>$2</code></pre>")}</body></html>`);
              w.document.close();
            }
          }}>Print</Button>
          <Button startIcon={<RestartAltIcon />} size="small" disabled={!sessionId}
            onClick={async () => {
              if (!sessionId) return;
              try {
                await api.post(`/conversation/sessions/${sessionId}/regenerate`);
                const lastUserMsg = [...messages].reverse().find((m) => m.role === "user");
                if (lastUserMsg) { setMessages((m) => m.filter((x) => x.role !== "assistant" || x.timestamp < lastUserMsg.timestamp)); setInput(lastUserMsg.content); }
              } catch { error("Regenerate failed"); }
            }}>Regenerate</Button>
          <Box sx={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <TextField size="small" fullWidth multiline minRows={1} maxRows={6} autoFocus
              value={input} onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); handleSend(); } }}
              onPaste={async (e: React.ClipboardEvent) => {
                const items = e.clipboardData.items;
                for (let i = 0; i < items.length; i++) {
                  if (items[i].type.startsWith("image/")) {
                    e.preventDefault();
                    const file = items[i].getAsFile();
                    if (!file) continue;
                    const form = new FormData(); form.append("file", file);
                    try {
                      const { data } = await api.post("/containers/files/upload", form, { params: { path: "/" } });
                      const fname = data.data?.name || file.name || "pasted-image.png";
                      const path = "/" + fname;
                      const imgRef = `![${fname}](${path})`;
                      setInput((prev) => prev + (prev ? "\n" : "") + imgRef + "\n");
                      success(`Image uploaded: ${fname}`);
                    } catch { error("Image upload failed"); }
                    break;
                  }
                }
              }}
              placeholder="Type a message... (Ctrl+Enter to send, paste images)"
              slotProps={{ htmlInput: { maxLength: 4000 } }} />
            <Typography variant="caption" color="text.disabled" sx={{ textAlign: "right", mt: 0.25 }}>
              ~{Math.round(input.length / 4)} tokens{input.length > 500 ? " · " + input.length + " chars" : ""}
            </Typography>
          </Box>
          <Button variant="contained" endIcon={<SendIcon />} loading={sending} onClick={handleSend}>Send</Button>
        </Box>
      </Box>

      <Dialog open={!!filePath} onClose={() => setFilePath("")} maxWidth="md" fullWidth>
        <DialogTitle>{fileName}</DialogTitle>
        <DialogContent>
          {fileLoading ? <CircularProgress /> : (
            <>
              {/\.(png|jpg|jpeg|gif|svg|webp|bmp|ico)$/i.test(fileName) && (
                <img src={`/api/containers/files/download?path=${encodeURIComponent(filePath)}`}
                  alt={fileName} style={{ maxWidth: "100%", maxHeight: 300, marginBottom: 12 }} />
              )}
              <TextField multiline value={fileContent} onChange={(e) => setFileContent(e.target.value)}
                onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); handleFileSave(); } }}
                fullWidth sx={{ fontFamily: "monospace", fontSize: 13, "& textarea": { minHeight: 300 } }} />
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFilePath("")}>Close</Button>
          <Button onClick={() => window.open(`/file-view?path=${encodeURIComponent(filePath)}&worker_id=${workerId || ""}`, "_blank")}>Open in Viewer</Button>
          <Button variant="contained" onClick={handleFileSave}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!confirmDelete} onClose={() => setConfirmDelete(null)}>
        <DialogTitle>Delete session?</DialogTitle>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(null)}>Cancel</Button>
          <Button color="error" onClick={() => { if (confirmDelete) handleDeleteSession(confirmDelete); setConfirmDelete(null); }}>Delete</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
