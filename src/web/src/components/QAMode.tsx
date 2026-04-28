import { useEffect, useRef, useState } from "react";
import { Input, Button, message, Card, Space, Empty, Tooltip, Spin } from "antd";
import { SendOutlined, DownloadOutlined, CopyOutlined, ReloadOutlined } from "@ant-design/icons";
import MarkdownMessage from "./MarkdownMessage";
import api from "../api/client";

interface ChatMessage { role: "user" | "assistant"; content: string; timestamp: number }

export default function QAMode() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [artifacts, setArtifacts] = useState<{ name: string; path: string }[]>([]);
  const [todayTokens, setTodayTokens] = useState(0);
  const chatEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.get("/stats/tokens/summary").then(({ data }) => {
      setTodayTokens(data.data?.today?.total || 0);
    });
  }, [messages]);

  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  async function handleRetry() {
    // Re-send last user message
    const userMsgs = messages.filter((m) => m.role === "user");
    if (userMsgs.length === 0) return;
    const lastUser = userMsgs[userMsgs.length - 1];
    setMessages((m) => m.slice(0, -1)); // remove last assistant response
    setInput(lastUser.content);
    handleSend();
  }

  async function handleSend() {
    if (!input.trim()) return;
    const msg: ChatMessage = { role: "user", content: input, timestamp: Date.now() };
    setMessages((m) => [...m, msg]);
    setInput("");
    setSending(true);
    try {
      const recent = messages.slice(-20).map((m) => ({ role: m.role, content: m.content }));
      const { data } = await api.post("/conversation/send", { prompt: msg.content, history: recent });
      const reply: ChatMessage = { role: "assistant", content: data.data.response, timestamp: Date.now() };
      setMessages((m) => [...m, reply]);
      // Check for artifact references in response (file paths)
      const filePattern = /\/data\/([^\s\n]+)/g;
      let match;
      while ((match = filePattern.exec(reply.content)) !== null) {
        const filePath = "/" + match[1];
        if (!artifacts.find((a) => a.path === filePath)) {
          setArtifacts((a) => [...a, { name: match![1].split("/").pop() || match![1], path: filePath }]);
        }
      }
    } catch {
      message.error("Failed — is the container running?");
    } finally {
      setSending(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 280px)", background: "#fafafa" }}>
      {todayTokens > 0 && (
        <div style={{ textAlign: "center", padding: "4px 0", fontSize: 12, color: "#999", background: "#fff", borderBottom: "1px solid #f0f0f0" }}>
          Tokens used today: {todayTokens >= 1000 ? `${(todayTokens / 1000).toFixed(1)}K` : todayTokens}
        </div>
      )}
      <div style={{ flex: 1, display: "flex" }}>
      {/* Main chat area */}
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
                  {m.role === "assistant" ? <MarkdownMessage content={m.content} /> : m.content}
                </div>
              </Card>
            ))
          )}
          <div ref={chatEnd} />
        </div>
        <div style={{ display: "flex", gap: 8, padding: "8px 0" }}>
          <Input.TextArea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
            placeholder="Ask Claude a question... (Enter to send)"
            autoSize={{ minRows: 1, maxRows: 4 }}
            showCount maxLength={4000}
          />
          <Button type="primary" icon={<SendOutlined />} loading={sending} onClick={handleSend}>Send</Button>
        </div>
      </div>

      {/* Artifacts sidebar */}
      {artifacts.length > 0 && (
        <div style={{ width: 200, borderLeft: "1px solid #d9d9d9", padding: 12, background: "#fff", overflow: "auto" }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>Artifacts</div>
          <Space direction="vertical" size={4}>
            {artifacts.map((a, i) => (
              <Button key={i} size="small" type="link" icon={<DownloadOutlined />}
                href={`/api/containers/files/download?path=${encodeURIComponent(a.path)}`}
                target="_blank">
                {a.name}
              </Button>
            ))}
          </Space>
        </div>
      )}
      </div>
    </div>
  );
}
