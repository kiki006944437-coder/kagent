import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Table, Tag, Space, Tabs, message, Card, Empty, Input } from "antd";
import { ReloadOutlined, ImportOutlined, CloudUploadOutlined } from "@ant-design/icons";
import api from "../api/client";
import { useAuthStore } from "../stores/authStore";

interface Published {
  id: string; user_id?: string; username: string; item_type: string; name: string;
  title: string; description: string | null; created_at: string | null;
}

const typeColors: Record<string, string> = { skill: "green", agent_config: "blue", env: "orange" };
const typeLabels: Record<string, string> = { skill: "Skill", agent_config: "Agent Config", env: "Env Group" };

export default function ExtPage() {
  const [items, setItems] = useState<Published[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<string | undefined>(undefined);
  const [importing, setImporting] = useState<string | null>(null);
  const [myMode, setMyMode] = useState(false);
  const [search, setSearch] = useState("");
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const abortRef = useRef<AbortController | null>(null);

  async function fetchItems() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const url = myMode ? "/ext/my" : "/ext/list";
      const { data } = await api.get(url, {
        params: tab ? { item_type: tab } : {},
        signal: controller.signal,
      });
      if (!controller.signal.aborted) setItems(data.data?.items || []);
    } catch {
      if (!controller.signal.aborted) setItems([]);
    }
    finally { if (!controller.signal.aborted) setLoading(false); }
  }

  useEffect(() => { fetchItems(); }, [tab, myMode]);

  async function handleImport(pub: Published) {
    setImporting(pub.id);
    try {
      const { data } = await api.post("/ext/import", { published_id: pub.id });
      message.success(`Imported as "${data.data.imported_as}"`);
    } catch (e: any) {
      message.error(e.response?.data?.detail || "Import failed");
    } finally { setImporting(null); }
  }

  async function handleUnpublish(pub: Published) {
    try {
      await api.delete(`/ext/publish/${pub.id}`);
      message.success("Unpublished");
      fetchItems();
    } catch { message.error("Failed"); }
  }

  return (
    <div>
      <Card size="small" style={{ marginBottom: 16 }}>
        <Space style={{ width: "100%", justifyContent: "space-between" }}>
          <span style={{ fontWeight: 600 }}>
            <CloudUploadOutlined /> {myMode ? "My Publications" : "Community Extensions"}
          </span>
          <Space>
            <Input.Search size="small" placeholder="Search..." value={search}
              onChange={(e) => setSearch(e.target.value)} style={{ width: 180 }} allowClear />
            <Button size="small" onClick={() => setMyMode(!myMode)}>
              {myMode ? "Browse All" : "My Publications"}
            </Button>
            <Button icon={<ReloadOutlined />} loading={loading} onClick={fetchItems}>Refresh</Button>
          </Space>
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

      <Table dataSource={items.filter((i) => {
        if (!search) return true;
        const q = search.toLowerCase();
        return (i.title || "").toLowerCase().includes(q) ||
               (i.description || "").toLowerCase().includes(q) ||
               (i.username || "").toLowerCase().includes(q);
      })} rowKey="id" loading={loading} size="small"
        columns={[
          { title: "Title", dataIndex: "title", key: "title" },
          { title: "Type", dataIndex: "item_type", key: "type",
            render: (t: string) => <Tag color={typeColors[t]}>{typeLabels[t] || t}</Tag> },
          { title: "Author", dataIndex: "username", key: "author",
            render: (name: string, r: Published) => (
              <Space size={4}>{name}{r.user_id === user?.id && <Tag color="blue" style={{ fontSize: 10 }}>Yours</Tag>}</Space>
            )},
          { title: "Description", dataIndex: "description", key: "desc",
            render: (d: string | null) => d || "-" },
          { title: "Published", dataIndex: "created_at", key: "created",
            render: (d: string) => d ? new Date(d).toLocaleDateString() : "-" },
          {
            title: "", key: "actions",
            render: (_: unknown, record: Published) => (
              myMode ? (
                <Button size="small" danger onClick={() => handleUnpublish(record)}>
                  Unpublish
                </Button>
              ) : (
                <Button size="small" icon={<ImportOutlined />}
                  loading={importing === record.id}
                  onClick={() => handleImport(record)}>
                  Import
                </Button>
              )
            ),
          },
        ]}
        locale={{
          emptyText: (
            <Empty description="No extensions yet">
              <Space>
                <Button onClick={() => navigate("/skills")}>Go to Skills</Button>
                <Button onClick={() => navigate("/env")}>Go to Env</Button>
                <Button onClick={() => navigate("/agent-config")}>Agent Config</Button>
              </Space>
              <div style={{ fontSize: 11, color: "#999", marginTop: 8 }}>
                Publish your skills, env groups, or agent configs to share with other users.
              </div>
            </Empty>
          ),
        }}
      />
    </div>
  );
}
