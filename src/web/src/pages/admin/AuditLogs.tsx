import { useEffect, useState } from "react";
import { Table, Tag, Select, Space } from "antd";
import api from "../../api/client";

interface LogEntry {
  id: string;
  user_id: string;
  action: string;
  detail: string | null;
  ip_address: string | null;
  created_at: string;
}

export default function AuditLogs() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionFilter, setActionFilter] = useState<string | null>(null);

  useEffect(() => {
    fetchLogs();
  }, []);

  async function fetchLogs() {
    setLoading(true);
    try {
      const { data } = await api.get("/admin/audit-logs");
      setLogs(data.data.logs);
    } catch { /* admin only */ }
    finally { setLoading(false); }
  }

  const actionColors: Record<string, string> = {
    login: "blue", logout: "default", create_user: "green",
    delete_user: "red", update_user: "orange",
  };

  const actions = [...new Set(logs.map((l) => l.action))];
  const filtered = actionFilter ? logs.filter((l) => l.action === actionFilter) : logs;
  return (
    <>
      <Space style={{ marginBottom: 16 }}>
        <Select placeholder="Filter by action" allowClear style={{ width: 180 }}
          value={actionFilter} onChange={setActionFilter}
          options={actions.map((a) => ({ value: a, label: a }))} />
      </Space>
      <Table
        dataSource={filtered}
        rowKey="id"
        loading={loading}
        columns={[
          { title: "Action", dataIndex: "action", render: (a: string) => <Tag color={actionColors[a] || "default"}>{a}</Tag> },
          { title: "Detail", dataIndex: "detail", ellipsis: true },
          { title: "User ID", dataIndex: "user_id", width: 120, ellipsis: true },
          { title: "IP", dataIndex: "ip_address", width: 140 },
          { title: "Time", dataIndex: "created_at", width: 170, render: (d: string) => d ? new Date(d).toLocaleString() : "-" },
        ]}
      />
    </>
  );
}
