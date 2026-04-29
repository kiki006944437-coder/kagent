import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Input, Button, message, Card, Space, Empty, Tooltip, Spin, notification, Popconfirm, Layout, List, Typography } from "antd";
import { SendOutlined, CopyOutlined, ReloadOutlined, ClearOutlined, MenuFoldOutlined, MenuUnfoldOutlined, MessageOutlined, DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import MarkdownMessage from "./MarkdownMessage";
import api from "../api/client";

const { Sider, Content } = Layout;
const { Text } = Typography;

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
  const navigate = useNavigate();
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [todayTokens, setTodayTokens] = useState(0);
  const [modelName, setModelName] = useState("");
  const [quotaRemaining, setQuotaRemaining] = useState<number | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<any>(null);
  const chatEnd = useRef<HTMLDivElement>(null);
  const suggestions = ["Explain quantum computing", "Write a Python script", "Debug this error", "Summarize a document", "Create a React component", "Optimize SQL query"];
  const [placeholder] = useState(suggestions[Math.floor(Math.random() * suggestions.length)]);

  useEffect(() => {
    api.get("/users/me/agent-config").then(({ data }) => setModelName(data.data?.model || "Claude"));
    api.get("/containers/status").then(({ data }) => {
      if (data.data) setQuotaRemaining((data.data.max_containers || 2) - (data.data.status === "running" ? 1 : 0));
    });
    loadSessions();
  }, []);

  useEffect(() => {
    api.get("/stats/tokens/summary").then(({ data }) => {
      setTodayTokens(data.data?.today?.total || 0);
    });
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

  function handleNewChat() {
    setSessionId(null);
    setMessages([]);
    inputRef.current?.focus();
  }

  function handleSelectSession(id: string) {
    setSessionId(id);
    loadMessages(id);
  }

  async function handleDeleteSession(id: string) {
    try {
      await api.delete(`/conversation/sessions/${id}`);
      if (sessionId === id) { setSessionId(null); setMessages([]); }
      loadSessions();
      message.success("Deleted");
    } catch { message.error("Delete failed"); }
  }

  async function handleRetry() {
    const userMsgs = messages.filter((m) => m.role === "user");
    if (userMsgs.length === 0) return;
    const lastUser = userMsgs[userMsgs.length - 1];
    setMessages((m) => m.slice(0, -1));
    doSend(lastUser.content);
  }

  function handleStop() {
    abortRef.current?.abort();
    setSending(false);
  }

  async function handleSend() {
    const text = input.trim();
    if (!text) return;
    setInput("");
    doSend(text);
  }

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
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          prompt,
          conversation_id: sessionId || undefined,
          worker_id: workerId || undefined,
        }),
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
        const { data } = await api.post("/conversation/send", {
          prompt,
          conversation_id: sessionId || undefined,
          worker_id: workerId || undefined,
        });
        setMessages((m) => m.map((msg2, i) =>
          i === m.length - 1 ? { ...msg2, content: data.data.response } : msg2
        ));
        if (!sessionId && data.data?.conversation_id) {
          setSessionId(data.data.conversation_id);
          await loadSessions();
        }
      } catch (e: any) {
        const key = `retry-${Date.now()}`;
        const detail = e.response?.data?.detail || e.response?.statusText || "";
        let desc = "Is your worker running?";
        if (detail.includes("No running worker") || detail.includes("Container not running"))
          desc = "No running worker. Start one from the Dashboard.";
        else if (detail.includes("401") || detail.includes("auth"))
          desc = "API authentication failed. Check your Agent Config token.";
        else if (detail.includes("timed out") || detail.includes("timeout"))
          desc = "Request timed out. The API may be slow or unreachable.";
        else if (detail)
          desc = detail;
        notification.error({
          message: "Send failed",
          description: desc,
          btn: <Space>
            <Button size="small" onClick={() => { notification.destroy(key); doSend(prompt); }}>Retry</Button>
            <Button size="small" onClick={() => { notification.destroy(key); navigate("/workers"); }}>Workers</Button>
          </Space>,
          key,
          duration: 0,
        });
        setMessages((m) => m.slice(0, -1));
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <Layout style={{ background: "#fff", height: "100%" }}>
      {sidebarOpen && (
        <Sider width={200} style={{ background: "#fafafa", borderRight: "1px solid #f0f0f0", overflow: "auto" }}>
          <div style={{ padding: "8px 12px", borderBottom: "1px solid #f0f0f0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontWeight: 600, fontSize: 13 }}>History</span>
            <Space size={2}>
              <Button size="small" type="text" icon={<PlusOutlined />} onClick={handleNewChat} />
              <Button size="small" type="text" icon={<MenuFoldOutlined />} onClick={() => setSidebarOpen(false)} />
            </Space>
          </div>
          <List
            size="small"
            dataSource={sessions}
            locale={{ emptyText: <div style={{ textAlign: "center", color: "#bbb", fontSize: 11, padding: 16 }}>No conversations yet</div> }}
            renderItem={(s) => (
              <List.Item
                onClick={() => handleSelectSession(s.id)}
                style={{ cursor: "pointer", padding: "6px 12px", background: s.id === sessionId ? "#e6f4ff" : undefined }}
              >
                <MessageOutlined style={{ marginRight: 8, fontSize: 11, color: "#999", flexShrink: 0 }} />
                <Text ellipsis style={{ fontSize: 11, flex: 1 }}>{s.title || "Chat"}</Text>
                <span style={{ fontSize: 10, color: "#bbb", marginRight: 2, flexShrink: 0 }}>{relativeTime(s.created_at)}</span>
                <Button size="small" type="text" danger icon={<DeleteOutlined />} style={{ fontSize: 10 }}
                  onClick={(e) => { e.stopPropagation(); handleDeleteSession(s.id); }} />
              </List.Item>
            )}
          />
        </Sider>
      )}
      <Content style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ textAlign: "center", padding: "4px 12px", fontSize: 12, color: "#999", background: "#fff", borderBottom: "1px solid #f0f0f0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Space size={4}>
            {!sidebarOpen && (
              <Button size="small" type="text" icon={<MenuUnfoldOutlined />} onClick={() => setSidebarOpen(true)} />
            )}
            <span>{modelName && `Model: ${modelName}`}{quotaRemaining !== null && ` | Quota: ${quotaRemaining} slots free`}</span>
          </Space>
          <Space size={8}>
            {messages.length > 0 && (<>
              <Button size="small" type="text" onClick={() => {
                const text = messages.map((m) => `${m.role === "user" ? "You" : "Claude"}: ${m.content}`).join("\n\n");
                navigator.clipboard.writeText(text);
                message.success("Copied all");
              }}>Copy All</Button>
              <Popconfirm title="Clear?" onConfirm={handleNewChat}>
                <Button size="small" type="text" icon={<ClearOutlined />}>Clear</Button>
              </Popconfirm>
            </>)}
            {todayTokens > 0 && <span>Tokens today: {todayTokens >= 1000 ? `${(todayTokens / 1000).toFixed(1)}K` : todayTokens}</span>}
          </Space>
        </div>
        <div style={{ flex: 1, display: "flex" }}>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", maxWidth: 700, margin: "0 auto", padding: 16 }}>
            <div style={{ flex: 1, overflow: "auto", padding: 16 }}>
              {sending && messages.length > 0 && messages[messages.length - 1].role === "user" && (
                <Card size="small" style={{ marginBottom: 12, background: "#fff", borderColor: "#d9d9d9" }}
                  title="Claude" extra={<span style={{ fontSize: 11, color: "#999" }}>Thinking...</span>}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", padding: 12 }}>
                    <Spin size="small" /><span style={{ color: "#999" }}>Waiting for response...</span>
                  </div>
                </Card>
              )}
              {messages.length === 0 ? (
                <div style={{ textAlign: "center", marginTop: 80 }}>
                  <Empty description="Ask Claude anything" />
                  <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", marginTop: 16 }}>
                    {["Explain quantum computing", "Write a Python script", "Debug this error", "Summarize a document"].map((s) => (
                      <Button key={s} size="small" onClick={() => { setInput(s); }}>{s}</Button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m, i) => (
                  <Card
                    key={i}
                    size="small"
                    className="msg-enter"
                    style={{
                      marginBottom: 12,
                      background: m.role === "user" ? "#e6f4ff" : "#fff",
                      borderColor: m.role === "user" ? "#91caff" : "#d9d9d9",
                    }}
                    title={m.role === "user" ? "You" : "Claude"}
                    extra={
                      <Space size={4}>
                        <span style={{ fontSize: 11, color: "#999" }}>{new Date(m.timestamp).toLocaleTimeString()}</span>
                        {m.role === "assistant" && (<>
                          <Tooltip title="Copy"><Button size="small" type="text" icon={<CopyOutlined />}
                            onClick={() => { navigator.clipboard.writeText(m.content); message.success("Copied"); }} /></Tooltip>
                          <Tooltip title="Retry"><Button size="small" type="text" icon={<ReloadOutlined />}
                            onClick={handleRetry} /></Tooltip>
                        </>)}
                      </Space>
                    }
                  >
                    <div style={{ fontSize: 14 }}>
                      {m.role === "assistant" && (m as any).thinking && (
                        <details style={{ marginBottom: 8 }}>
                          <summary style={{ color: "#999", cursor: "pointer", fontSize: 12 }}>Thinking...</summary>
                          <div style={{ color: "#666", fontSize: 12, marginTop: 4, padding: 8, background: "#f5f5f5", borderRadius: 4, whiteSpace: "pre-wrap" }}>{(m as any).thinking}</div>
                        </details>
                      )}
                      {m.role === "assistant" ? <MarkdownMessage content={m.content} /> : m.content}
                    </div>
                  </Card>
                ))
              )}
              <div ref={chatEnd} />
            </div>
            <div style={{ display: "flex", gap: 8, padding: "8px 0" }}>
              <Input.TextArea
                ref={inputRef}
                autoFocus
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                placeholder={`e.g. "${placeholder}"`}
                autoSize={{ minRows: 1, maxRows: 4 }}
                showCount maxLength={4000}
              />
              {sending ? (
                <Button danger onClick={handleStop}>Stop</Button>
              ) : (
                <Button type="primary" icon={<SendOutlined />} onClick={handleSend}>Send</Button>
              )}
            </div>
          </div>
        </div>
      </Content>
    </Layout>
  );
}
