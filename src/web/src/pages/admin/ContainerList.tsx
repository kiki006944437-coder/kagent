import { useEffect, useState } from "react";
import { Table, Tag, Space, Button, message, Popconfirm, Tooltip } from "antd";
import { ReloadOutlined, PauseCircleOutlined } from "@ant-design/icons";
import api from "../../api/client";

interface ContainerInfo {
  id: string; user_id: string; username: string; status: string;
  container_id: string | null; port: number | null; image_tag: string | null;
  uptime: string | null; created_at: string;
}

export default function ContainerList() {
  const [containers, setContainers] = useState<ContainerInfo[]>([]);
  const [loading, setLoading] = useState(false);

  const [refreshed, setRefreshed] = useState("");

  async function fetch() {
    setLoading(true);
    try {
      const { data } = await api.get("/admin/containers");
      setContainers(data.data.containers);
      setRefreshed(new Date().toLocaleTimeString());
    } catch { message.error("Failed"); }
    finally { setLoading(false); }
  }

  useEffect(() => { fetch(); }, []);

  const colors: Record<string, string> = { running: "green", stopped: "red", error: "orange", creating: "blue" };

  return (
    <>
      <Space style={{ marginBottom: 16 }}>
        <Button icon={<ReloadOutlined />} onClick={fetch}>Refresh</Button>
        {refreshed && <span style={{ fontSize: 12, color: "#999" }}>Updated: {refreshed}</span>}
      </Space>
      <Table dataSource={containers} rowKey="id" loading={loading} columns={[
        { title: "User", dataIndex: "username" },
        { title: "Status", dataIndex: "status", render: (s: string) => <Tag color={colors[s] || "default"}>{s}</Tag> },
        { title: "Uptime", dataIndex: "uptime", render: (u: string | null) => u || "-" },
        { title: "Port", dataIndex: "port", render: (p: number | null) => p ? (
          <Tooltip title="Click to copy"><span style={{ cursor: "pointer" }} onClick={() => { navigator.clipboard.writeText(String(p)); message.success("Copied"); }}>{p}</span></Tooltip>
        ) : "-" },
        { title: "Container ID", dataIndex: "container_id", ellipsis: true, width: 150,
          render: (id: string) => id ? (
            <Tooltip title="Click to copy">
              <span style={{ cursor: "pointer", fontFamily: "monospace", fontSize: 12 }}
                onClick={() => { navigator.clipboard.writeText(id); message.success("Copied"); }}>
                {id.slice(0, 12)}...
              </span>
            </Tooltip>
          ) : "-" },
        { title: "Image", dataIndex: "image_tag", ellipsis: true, width: 150 },
        { title: "Created", dataIndex: "created_at", render: (d: string) => d ? new Date(d).toLocaleString() : "-" },
        { title: "Actions", fixed: "right" as const, width: 100, render: (_: unknown, r: ContainerInfo) => (
          r.status === "running" ? (
            <Popconfirm title="Stop?" onConfirm={async () => {
              await api.post(`/admin/containers/${r.user_id}/stop`);
              message.success("Stopped"); fetch();
            }}>
              <Button size="small" icon={<PauseCircleOutlined />}>Stop</Button>
            </Popconfirm>
          ) : null
        )},
      ]} />
    </>
  );
}
