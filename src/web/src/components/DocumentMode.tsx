import { useEffect, useRef, useState, useCallback } from "react";
import { Input, Button, message, Layout, Modal, Space, Spin, List } from "antd";
import { SendOutlined, CompressOutlined, PlusOutlined, MessageOutlined, DownloadOutlined, DeleteOutlined, DownOutlined, UpOutlined, ShareAltOutlined, RedoOutlined } from "@ant-design/icons";
import api from "../api/client";
import ContextBar from "./ContextBar";
import FileTree from "./FileTree";
import MarkdownMessage from "./MarkdownMessage";

const { Sider, Content } = Layout;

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
  const [selectMode, setSelectMode] = useState(false);
  const [selectedSessions, setSelectedSessions] = useState<Set<string>>(new Set());
  const [tagFilter, setTagFilter] = useState("");
  const chatEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.get("/users/me/agent-config").then(({ data }) => setThreshold(data.data.compress_threshold || 30));
    loadSessions();
  }, []);

  useEffect(() => {
    if (scrolledUp) {
      setUnreadCount((c) => c + 1);
    } else {
      chatEnd.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  async function loadSessions() {
    try {
      const { data } = await api.get("/conversation/sessions");
      const list = data.data.sessions;
      setSessions(list);
      if (list.length > 0 && !sessionId) {
        setSessionId(list[0].id);
        loadMessages(list[0].id);
      }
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

  const handleNewSession = useCallback(() => {
    setSessionId(null);
    setMessages([]);
  }, []);

  const handleSelectSession = useCallback((id: string) => {
    setSessionId(id);
    loadMessages(id);
  }, []);

  const [editingTitle, setEditingTitle] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  async function handleRenameSession(id: string) {
    setEditingTitle(id);
    setEditValue(sessions.find((s) => s.id === id)?.title || "");
  }

  async function handleRenameSave() {
    if (!editingTitle || !editValue.trim()) { setEditingTitle(null); return; }
    try {
      await api.put(`/conversation/sessions/${editingTitle}/rename`, null, { params: { title: editValue.trim() } });
      loadSessions();
    } catch { message.error("Rename failed"); }
    setEditingTitle(null);
  }

  async function handleDeleteSession(id: string) {
    try {
      await api.delete(`/conversation/sessions/${id}`);
      if (sessionId === id) { setSessionId(null); setMessages([]); }
      loadSessions();
      message.success("Session deleted");
    } catch { message.error("Delete failed"); }
  }

  async function handleSend() {
    if (!input.trim()) return;
    // Resolve @file references
    let finalInput = input;
    const fileRefs = input.match(/@([^\s]+)/g);
    if (fileRefs) {
      for (const ref of fileRefs) {
        const filePath = ref.slice(1);
        try {
          const { data } = await api.get("/containers/files/read", { params: { path: "/" + filePath } });
          finalInput = finalInput.replace(ref, `\n--- File: ${filePath} ---\n${data.data?.content || "(empty)"}\n---\n`);
        } catch { /* file not found, keep @ref as-is */ }
      }
    }
    const msg: ChatMessage = { role: "user", content: finalInput, timestamp: Date.now() };
    setMessages((m) => [...m, msg]);
    setInput("");
    setSending(true);
    try {
      const recent = messages.slice(-20).map((m) => ({ role: m.role, content: m.content }));
      const { data } = await api.post("/conversation/send", {
        prompt: msg.content, history: recent, conversation_id: sessionId, worker_id: workerId || undefined,
      });
      const reply: ChatMessage = { role: "assistant", content: data.data.response, timestamp: Date.now() };
      setMessages((m) => [...m, reply]);
      if (!sessionId) {
        setSessionId(data.data.conversation_id);
        loadSessions();
      }
    } catch {
      message.error("Failed to send message — is the container running?");
    } finally {
      setSending(false);
    }
  }

  async function handleCompress() {
    setCompressing(true);
    try {
      await api.post("/conversation/send", { prompt: "/compress", worker_id: workerId || undefined });
      message.success("Context compressed");
    } catch { message.error("Compress failed"); }
    finally { setCompressing(false); }
    setFileRefresh((k) => k + 1);
  }

  async function handleFileSelect(path: string, name: string) {
    setFilePath(path); setFileName(name); setFileContent(""); setFileLoading(true);
    try {
      const { data } = await api.get("/containers/files/read", { params: { path } });
      setFileContent(data.data?.content || "(empty)");
    } catch { setFileContent("Failed to read file"); }
    finally { setFileLoading(false); }
  }

  async function handleFileSave() {
    try {
      await api.post("/containers/files/write", { path: filePath, content: fileContent });
      message.success("File saved"); setFilePath("");
    } catch { message.error("Failed to save file"); }
  }

  return (
    <Layout style={{ background: "#fff", height: "100%" }}>
      <Sider width={220} style={{ background: "#fafafa", borderRight: "1px solid #f0f0f0", overflow: "auto" }}>
        <div style={{ padding: "8px 12px", borderBottom: "1px solid #f0f0f0" }}>
          <Space style={{ width: "100%", justifyContent: "space-between" }}>
          <Input size="small" placeholder="Search sessions..."
            value={sessionSearch}
            onChange={(e) => { setSessionSearch(e.target.value); setSearchResults([]); }}
            onPressEnter={async (e: any) => {
              const q = e.target.value.trim();
              if (!q || q.length < 2) return;
              setSearching(true);
              try {
                const { data } = await api.get("/conversation/search", { params: { q, limit: 10 } });
                setSearchResults(data.data?.results || []);
              } catch { setSearchResults([]); }
              finally { setSearching(false); }
            }}
            allowClear
            style={{ marginBottom: 4 }} />
          {tagFilter && (
            <Tag closable onClose={() => setTagFilter("")} color="purple" style={{ marginBottom: 4, fontSize: 11 }}>
              Tag: {tagFilter}
            </Tag>
          )}
            <span style={{ fontWeight: 600, fontSize: 13 }}>Sessions ({sessions.length})</span>
            <Space size={4}>
              <Button size="small" type="text" icon={<PlusOutlined />} onClick={handleNewSession} />
              {sessions.length > 0 && (
                <Button size="small" type="text" icon={<DownloadOutlined />}
                  href="/api/conversation/export-all" target="_blank"
                  title="Export all conversations as ZIP" />
              )}
              {selectMode && selectedSessions.size > 0 && (
                <Popconfirm title={`Delete ${selectedSessions.size} sessions?`} onConfirm={async () => {
                  try {
                    await api.post("/conversation/sessions/bulk-delete", [...selectedSessions]);
                    message.success(`${selectedSessions.size} sessions deleted`);
                    setSelectedSessions(new Set());
                    setSelectMode(false);
                    if (selectedSessions.has(sessionId || "")) { setSessionId(null); setMessages([]); }
                    loadSessions();
                  } catch { message.error("Failed"); }
                }}>
                  <Button size="small" type="text" danger icon={<DeleteOutlined />} />
                </Popconfirm>
              )}
              <Button size="small" type="text" onClick={() => { setSelectMode(!selectMode); setSelectedSessions(new Set()); }}
                style={{ color: selectMode ? "#1677ff" : "#999", fontWeight: selectMode ? 600 : 400 }}>
                {selectMode ? "Done" : "Select"}
              </Button>
              {sessionId && (<>
                <Button size="small" type="text" icon={<ShareAltOutlined />}
                  title="Share conversation"
                  onClick={async () => {
                    try {
                      const { data } = await api.post(`/conversation/sessions/${sessionId}/share`);
                      await navigator.clipboard.writeText(window.location.origin + data.data?.share_url);
                      message.success("Share link copied!");
                    } catch { message.error("Failed to share"); }
                  }} />
                <Button size="small" type="text" icon={<DownloadOutlined />}
                  href={`/api/conversation/sessions/${sessionId}/export`} target="_blank" />
              </>)}
            </Space>
          </Space>
        </div>
        {searchResults.length > 0 && (
          <div style={{ borderBottom: "1px solid #f0f0f0", padding: "4px 12px" }}>
            <div style={{ fontSize: 10, color: "#999", marginBottom: 4 }}>
              Message search ({searchResults.length} results)
            </div>
            {searchResults.map((r, i) => (
              <div key={i}
                onClick={() => { handleSelectSession(r.conversation_id); setSearchResults([]); setSessionSearch(""); }}
                style={{ cursor: "pointer", padding: "4px 0", borderBottom: "1px solid #f5f5f5" }}>
                <div style={{ fontSize: 11, fontWeight: 600 }}>{r.conversation_title}</div>
                <div style={{ fontSize: 10, color: "#666", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  <Tag color={r.role === "user" ? "blue" : "green"} style={{ fontSize: 9, lineHeight: "14px", padding: "0 2px" }}>
                    {r.role}
                  </Tag>
                  {r.snippet}
                </div>
              </div>
            ))}
          </div>
        )}
        <Spin spinning={searching} size="small">
        <List
          size="small"
          dataSource={sessions.filter((s) => {
            const matchSearch = (s.title || "").toLowerCase().includes(sessionSearch.toLowerCase());
            const matchTag = !tagFilter || (s.tags || "").split(",").some((t) => t.trim() === tagFilter);
            return matchSearch && matchTag;
          })}
          locale={{ emptyText: "No sessions yet — Start a chat in Q&A!" }}
          renderItem={(s) => (
            <List.Item
              onClick={() => selectMode
                ? setSelectedSessions((prev) => { const n = new Set(prev); n.has(s.id) ? n.delete(s.id) : n.add(s.id); return n; })
                : handleSelectSession(s.id)}
              onDoubleClick={() => { if (!selectMode) handleRenameSession(s.id); }}
              style={{ cursor: "pointer", padding: "4px 12px", background: selectMode && selectedSessions.has(s.id) ? "#e6f4ff" : s.id === sessionId ? "#f0f0f0" : undefined }}
            >
              {selectMode && (
                <span style={{ marginRight: 6, color: selectedSessions.has(s.id) ? "#1677ff" : "#ccc", fontSize: 14 }}>
                  {selectedSessions.has(s.id) ? "☑" : "☐"}
                </span>
              )}
              <span
                onClick={(e) => { e.stopPropagation(); api.post(`/conversation/sessions/${s.id}/pin`).then(() => loadSessions()).catch(() => {}); }}
                style={{ cursor: "pointer", marginRight: 6, fontSize: 11, color: s.pinned ? "#1677ff" : "#ccc" }}
                title={s.pinned ? "Unpin" : "Pin to top"}
              >{s.pinned ? "📌" : "📍"}</span>
              <MessageOutlined style={{ marginRight: 8, fontSize: 12, color: "#999" }} />
              {editingTitle === s.id ? (
                <Input size="small" value={editValue} autoFocus
                  onChange={(e) => setEditValue(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleRenameSave(); if (e.key === "Escape") setEditingTitle(null); }}
                  onBlur={handleRenameSave}
                  style={{ flex: 1, fontSize: 12, height: 20 }} />
              ) : (
                <span style={{ fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
                  {s.title || "Chat"}
                </span>
              )}
              <span style={{ fontSize: 10, color: "#bbb", marginRight: 4 }}>{relativeTime(s.created_at)}</span>
              {s.tags && s.tags.split(",").filter(Boolean).map((t) => (
                <Tag key={t} color="purple" style={{ fontSize: 9, lineHeight: "14px", padding: "0 2px", margin: "0 2px 0 0" }}
                  onClick={(e) => { e.stopPropagation(); setTagFilter(t); }}>{t}</Tag>
              ))}
              {(s.message_count ?? 0) > 0 && (
                <span style={{ fontSize: 10, color: "#999" }}>{s.message_count}</span>
              )}
              {tagEditId === s.id ? (
                <Input size="small" value={tagEditValue} autoFocus
                  onChange={(e) => setTagEditValue(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleTagSave(); if (e.key === "Escape") setTagEditId(null); }}
                  onBlur={handleTagSave}
                  placeholder="tag1, tag2"
                  style={{ width: 80, fontSize: 10, height: 18 }}
                  onClick={(e) => e.stopPropagation()} />
              ) : (
                <Button size="small" type="text" style={{ fontSize: 9, padding: "0 2px" }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setTagEditId(s.id);
                    setTagEditValue(s.tags || "");
                  }}>🏷</Button>
              )}
              <Button size="small" type="text" danger icon={<DeleteOutlined />}
                onClick={(e) => { e.stopPropagation(); handleDeleteSession(s.id); }} />
            </List.Item>
          )}
        />
        </Spin>
        <div style={{ padding: "8px 12px", fontWeight: 600, borderBottom: "1px solid #f0f0f0", borderTop: "1px solid #f0f0f0", marginTop: 8 }}>
          Workspace Files
        </div>
        <FileTree refreshKey={fileRefresh} workerId={workerId} onFileSelect={handleFileSelect} onRefresh={() => setFileRefresh((k) => k + 1)} />
      </Sider>
      <Content style={{ display: "flex", flexDirection: "column" }}>
        {sessionId && (
          <div style={{ padding: "4px 16px", fontSize: 13, fontWeight: 600, borderBottom: "1px solid #f0f0f0", background: "#fff" }}>
            {sessions.find((s) => s.id === sessionId)?.title || "Chat"}
          </div>
        )}
        <ContextBar threshold={threshold} onCompress={handleCompress} />
        <div ref={chatContainer} style={{ flex: 1, overflow: "auto", padding: 16 }} onScroll={() => {
          const el = chatContainer.current;
          if (el) setScrolledUp(el.scrollHeight - el.scrollTop - el.clientHeight > 100);
        }}>
          {messages.length === 0 && (
            <div style={{ textAlign: "center", color: "#999", marginTop: 80 }}>
              <p style={{ fontSize: 16 }}>Start a conversation with Claude</p>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} style={{ marginBottom: 16, textAlign: m.role === "user" ? "right" : "left" }}>
              <div style={{
                display: "inline-block", maxWidth: "80%", padding: "8px 16px", borderRadius: 8,
                background: m.role === "user" ? "#1677ff" : "#fff",
                color: m.role === "user" ? "#fff" : "#000",
                border: m.role === "assistant" ? "1px solid #d9d9d9" : "none",
              }}>
                {m.role === "assistant" ? <MarkdownMessage content={m.content} workerId={workerId} /> : m.content}
              </div>
            </div>
          ))}
          <div ref={chatEnd} />
          {scrolledUp && (
            <>
              <Button shape="circle" icon={<UpOutlined />} size="small"
                style={{ position: "absolute", top: 8, right: 32, opacity: 0.8, zIndex: 1 }}
                onClick={() => chatContainer.current?.scrollTo({ top: 0, behavior: "smooth" })} />
              <Button shape="circle" icon={<DownOutlined />} size="small"
                style={{ position: "absolute", bottom: 80, right: 32, opacity: 0.9 }}
                onClick={() => { chatEnd.current?.scrollIntoView({ behavior: "smooth" }); setUnreadCount(0); }}>
                {unreadCount > 0 && unreadCount}
              </Button>
            </>
          )}
        </div>
        <div style={{ padding: "8px 16px", borderTop: "1px solid #f0f0f0", display: "flex", gap: 8 }}>
          <Button icon={<CompressOutlined />} onClick={handleCompress} loading={compressing}>Compress</Button>
          <Button icon={<CopyOutlined />} onClick={() => {
            const text = messages.map((m) => `${m.role === "user" ? "You" : "Claude"}:\n${m.content}\n`).join("\n");
            navigator.clipboard.writeText(text);
            message.success("Conversation copied");
          }} disabled={messages.length === 0}>Copy All</Button>
          <Button icon={<RedoOutlined />} onClick={async () => {
            if (!sessionId) return;
            try {
              await api.post(`/conversation/sessions/${sessionId}/regenerate`);
              // Re-send the last user message
              const lastUserMsg = [...messages].reverse().find((m) => m.role === "user");
              if (lastUserMsg) {
                setMessages((m) => m.filter((x) => x.role !== "assistant" || x.timestamp < lastUserMsg.timestamp));
                setInput(lastUserMsg.content);
              }
            } catch { message.error("Regenerate failed"); }
          }} disabled={!sessionId}>Regenerate</Button>
          <Input.TextArea autoFocus value={input} onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); handleSend(); } }}
            placeholder="Type a message... (Ctrl+Enter to send)" autoSize={{ minRows: 1, maxRows: 6 }} showCount maxLength={4000} />
          <Button type="primary" icon={<SendOutlined />} loading={sending} onClick={handleSend}>Send</Button>
        </div>
      </Content>
      <Modal title={fileName} open={!!filePath} onCancel={() => setFilePath("")}
        footer={
          <Space>
            <Button onClick={() => setFilePath("")}>Close</Button>
            <Button onClick={() => window.open(`/file-view?path=${encodeURIComponent(filePath)}&worker_id=${workerId || ""}`, "_blank")}>
              Open in Viewer
            </Button>
            <Button type="primary" onClick={handleFileSave}>Save</Button>
          </Space>
        }
        width={700} styles={{ body: { maxHeight: "60vh", overflow: "auto" } }}>
        {fileLoading ? <Spin /> : (
          <>
            {/\.(png|jpg|jpeg|gif|svg|webp|bmp|ico)$/i.test(fileName) && (
              <img src={`/api/containers/files/download?path=${encodeURIComponent(filePath)}`}
                alt={fileName} style={{ maxWidth: "100%", maxHeight: 300, marginBottom: 12, display: "block" }} />
            )}
            <Input.TextArea value={fileContent} onChange={(e) => setFileContent(e.target.value)}
              onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); handleFileSave(); } }}
              style={{ fontFamily: "monospace", fontSize: 13, minHeight: 300 }} />
          </>
        )}
      </Modal>
    </Layout>
  );
}
