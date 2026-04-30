import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Layout, Spin, Empty, Typography, Card, Tag } from "antd";
import { MessageOutlined } from "@ant-design/icons";
import api from "../api/client";
import MarkdownMessage from "../components/MarkdownMessage";

const { Content, Header } = Layout;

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

  if (loading) return <Spin size="large" style={{ display: "block", margin: "80px auto" }} />;

  return (
    <Layout style={{ minHeight: "100vh", background: "#f5f5f5" }}>
      <Header style={{ background: "#fff", borderBottom: "1px solid #f0f0f0", display: "flex", alignItems: "center", gap: 16 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>{title}</Typography.Title>
        <Tag color="blue">Shared</Tag>
      </Header>
      <Content style={{ maxWidth: 800, margin: "0 auto", padding: 24, width: "100%" }}>
        {error ? (
          <Empty description={error} />
        ) : (
          <div>
            {messages.map((m, i) => (
              <Card
                key={i}
                size="small"
                style={{ marginBottom: 12, background: m.role === "assistant" ? "#f6ffed" : "#f0f5ff" }}
                title={
                  <span style={{ fontSize: 12 }}>
                    <MessageOutlined style={{ marginRight: 6 }} />
                    {m.role === "user" ? "User" : "Claude"}
                    {m.created_at && (
                      <span style={{ color: "#999", marginLeft: 8, fontSize: 10 }}>
                        {new Date(m.created_at).toLocaleString()}
                      </span>
                    )}
                  </span>
                }
              >
                {m.role === "assistant" ? (
                  <div style={{ fontSize: 13 }}><MarkdownMessage content={m.content} /></div>
                ) : (
                  <Typography.Paragraph style={{ whiteSpace: "pre-wrap", margin: 0, fontSize: 13 }}>
                    {m.content}
                  </Typography.Paragraph>
                )}
              </Card>
            ))}
          </div>
        )}
        <div style={{ textAlign: "center", marginTop: 24, color: "#999", fontSize: 11 }}>
          Shared from K-Agent
        </div>
      </Content>
    </Layout>
  );
}
