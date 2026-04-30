import { useEffect, useState } from "react";
import { Button, Card, Table, Space, message, Popconfirm, Modal, Input } from "antd";
import { PlusOutlined, DeleteOutlined, CopyOutlined } from "@ant-design/icons";
import api from "../api/client";

interface Snippet {
  id: string; name: string; content: string; created_at: string | null;
}

export default function SnippetsPage() {
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [content, setContent] = useState("");

  async function fetchAll() {
    setLoading(true);
    try {
      const { data } = await api.get("/snippets");
      setSnippets(data.data?.snippets || []);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }

  useEffect(() => { fetchAll(); }, []);

  async function handleCreate() {
    if (!name.trim() || !content.trim()) return;
    try {
      await api.post("/snippets", { name: name.trim(), content });
      message.success(`Snippet "${name}" saved`);
      setOpen(false); setName(""); setContent("");
      fetchAll();
    } catch { message.error("Failed to save"); }
  }

  async function handleDelete(id: string) {
    try {
      await api.delete(`/snippets/${id}`);
      message.success("Deleted");
      fetchAll();
    } catch { message.error("Delete failed"); }
  }

  return (
    <div style={{ maxWidth: 800, margin: "0 auto" }}>
      <Space style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => { setName(""); setContent(""); setOpen(true); }}>
          New Snippet
        </Button>
        <Button onClick={fetchAll} loading={loading}>Refresh</Button>
      </Space>
      <Table
        dataSource={snippets} rowKey="id" loading={loading} size="small"
        pagination={{ pageSize: 20 }}
        columns={[
          { title: "Name", dataIndex: "name", key: "name", render: (n: string) => <strong>{n}</strong> },
          { title: "Preview", dataIndex: "content", key: "preview",
            render: (c: string) => <span style={{ color: "#666", fontSize: 12, maxWidth: 400, display: "inline-block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.slice(0, 80)}{c.length > 80 ? "..." : ""}</span> },
          { title: "Created", dataIndex: "created_at", key: "created",
            render: (d: string) => d ? new Date(d).toLocaleDateString() : "-" },
          {
            title: "Actions", key: "actions",
            render: (_: unknown, r: Snippet) => (
              <Space size="small">
                <Button size="small" icon={<CopyOutlined />}
                  onClick={() => { navigator.clipboard.writeText(r.content); message.success("Copied to clipboard"); }}>
                  Copy
                </Button>
                <Popconfirm title="Delete?" onConfirm={() => handleDelete(r.id)}>
                  <Button size="small" danger icon={<DeleteOutlined />} />
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />
      <Modal title="New Prompt Snippet" open={open} onCancel={() => setOpen(false)} onOk={handleCreate}>
        <Space direction="vertical" style={{ width: "100%" }} size={12}>
          <Input placeholder="Snippet name (e.g. Code Review)" value={name}
            onChange={(e) => setName(e.target.value)} />
          <Input.TextArea placeholder="Your prompt template..."
            value={content} onChange={(e) => setContent(e.target.value)}
            autoSize={{ minRows: 3, maxRows: 10 }}
            onPressEnter={(e) => { if (e.ctrlKey || e.metaKey) handleCreate(); }} />
        </Space>
      </Modal>
    </div>
  );
}
