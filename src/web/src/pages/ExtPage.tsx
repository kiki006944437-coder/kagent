import { useEffect, useState } from "react";
import { Button, Table, Tag, Space, Tabs, message, Card } from "antd";
import { ReloadOutlined, ImportOutlined, CloudUploadOutlined } from "@ant-design/icons";
import api from "../api/client";

interface Published {
  id: string; username: string; item_type: string; name: string;
  title: string; description: string | null; created_at: string | null;
}

const typeColors: Record<string, string> = { skill: "green", agent_config: "blue", env: "orange" };
const typeLabels: Record<string, string> = { skill: "Skill", agent_config: "Agent Config", env: "Env Group" };

export default function ExtPage() {
  const [items, setItems] = useState<Published[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<string | undefined>(undefined);
  const [importing, setImporting] = useState<string | null>(null);

  async function fetchItems() {
    setLoading(true);
    try {
      const { data } = await api.get("/ext/list", { params: tab ? { item_type: tab } : {} });
      setItems(data.data?.items || []);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }

  useEffect(() => { fetchItems(); }, [tab]);

  async function handleImport(pub: Published) {
    setImporting(pub.id);
    try {
      const { data } = await api.post("/ext/import", { published_id: pub.id });
      message.success(`Imported as "${data.data.imported_as}"`);
    } catch (e: any) {
      message.error(e.response?.data?.detail || "Import failed");
    } finally { setImporting(null); }
  }

  return (
    <div>
      <Card size="small" style={{ marginBottom: 16 }}>
        <Space style={{ width: "100%", justifyContent: "space-between" }}>
          <span style={{ fontWeight: 600 }}>
            <CloudUploadOutlined /> Community Extensions
          </span>
          <Button icon={<ReloadOutlined />} onClick={fetchItems}>Refresh</Button>
        </Space>
        <div style={{ fontSize: 11, color: "#999", marginTop: 4 }}>
          Browse and import skills, agent configs, and env groups shared by other users.
          Sensitive data (tokens, keys, passwords) is automatically stripped before publishing.
        </div>
      </Card>

      <Tabs activeKey={tab || "all"} onChange={(k) => setTab(k === "all" ? undefined : k)}
        items={[
          { key: "all", label: "All" },
          { key: "skill", label: "Skills" },
          { key: "agent_config", label: "Agent Configs" },
          { key: "env", label: "Env Groups" },
        ]} />

      <Table dataSource={items} rowKey="id" loading={loading} size="small"
        columns={[
          { title: "Title", dataIndex: "title", key: "title" },
          { title: "Type", dataIndex: "item_type", key: "type",
            render: (t: string) => <Tag color={typeColors[t]}>{typeLabels[t] || t}</Tag> },
          { title: "Author", dataIndex: "username", key: "author" },
          { title: "Description", dataIndex: "description", key: "desc",
            render: (d: string | null) => d || "-" },
          { title: "Published", dataIndex: "created_at", key: "created",
            render: (d: string) => d ? new Date(d).toLocaleDateString() : "-" },
          {
            title: "", key: "import",
            render: (_: unknown, record: Published) => (
              <Button size="small" icon={<ImportOutlined />}
                loading={importing === record.id}
                onClick={() => handleImport(record)}>
                Import
              </Button>
            ),
          },
        ]}
        locale={{ emptyText: "No extensions published yet. Publish from Skills, Env, or Agent Config pages." }}
      />
    </div>
  );
}
