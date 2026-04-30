import { useEffect, useState } from "react";
import { Card, Row, Col, Statistic, Spin, Button, Space, message, Table, Tag, Select, Modal } from "antd";
import { CloudServerOutlined, UserOutlined, ContainerOutlined, ThunderboltOutlined, HeartOutlined, ApiOutlined, DownloadOutlined } from "@ant-design/icons";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import api from "../../api/client";

interface MonitorData {
  containers_running: number; containers_total: number; users_total: number;
  token_history: { timestamp: string; total_tokens: number; user_count: number }[];
}
interface UserStat {
  user_id: string; username: string; is_admin: boolean; is_active: boolean;
  worker_count: number; skill_count: number; token_total: number;
  storage_bytes: number; storage_mb: number;
}

const fmtTokens = (n: number) => n >= 1000000 ? `${(n / 1000000).toFixed(1)}M` : n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n);
const fmtStorage = (mb: number) => mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`;

export default function GlobalMonitor() {
  const [data, setData] = useState<MonitorData | null>(null);
  const [userStats, setUserStats] = useState<UserStat[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshed, setRefreshed] = useState("");
  const [days, setDays] = useState(7);
  const [requestCount, setRequestCount] = useState(0);
  const [logsOpen, setLogsOpen] = useState(false);
  const [serverLogs, setServerLogs] = useState("");

  useEffect(() => { fetchData(); }, [days]);

  async function fetchData() {
    setLoading(true);
    try {
      const [mRes, uRes, hRes] = await Promise.all([
        api.get("/admin/monitoring", { params: { days } }),
        api.get("/admin/user-stats"),
        api.get("/health"),
      ]);
      setData(mRes.data);
      setUserStats(uRes.data.data?.users || []);
      setRequestCount(hRes.data?.requests || 0);
      setRefreshed(new Date().toLocaleTimeString());
    } catch { /* admin only */ }
    finally { setLoading(false); }
  }

  async function showLogs() {
    try {
      const { data } = await api.get("/admin/logs", { params: { lines: 100 } });
      setServerLogs(data.data?.logs || "No logs");
      setLogsOpen(true);
    } catch { message.error("Failed to fetch logs"); }
  }

  async function runAction(url: string, label: string) {
    try {
      const { data } = await api.post(url);
      message.success(`${label}: ${data.data?.stopped || data.data?.restarted || 'done'}`);
      fetchData();
    } catch { message.error(`${label} failed`); }
  }

  const totalStorage = userStats.reduce((s, u) => s + u.storage_mb, 0);
  const totalWorkers = userStats.reduce((s, u) => s + u.worker_count, 0);
  const totalTokens = userStats.reduce((s, u) => s + u.token_total, 0);

  return (
    <Spin spinning={loading}>
      <Space style={{ marginBottom: 16 }}>
        <Button icon={<ThunderboltOutlined />} onClick={() => runAction("/admin/cleanup-idle", "Cleanup")}>Cleanup Idle</Button>
        <Button icon={<HeartOutlined />} onClick={() => runAction("/admin/health-check", "Health Check")}>Health Check</Button>
        <Button onClick={showLogs}>Server Logs</Button>
        <Button icon={<DownloadOutlined />} onClick={async () => {
          const token = localStorage.getItem("access_token");
          const resp = await fetch("/api/admin/user-stats/csv", { headers: { Authorization: `Bearer ${token}` } });
          const blob = await resp.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url; a.download = "k-agent-users.csv"; a.click();
          URL.revokeObjectURL(url);
        }}>Export CSV</Button>
        <Button onClick={async () => {
          const token = localStorage.getItem("access_token");
          const resp = await fetch("/api/admin/db-backup", { headers: { Authorization: `Bearer ${token}` } });
          const blob = await resp.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url; a.download = "k-agent-backup.db"; a.click();
          URL.revokeObjectURL(url);
          message.success("Database backup downloaded");
        }}>Backup DB</Button>
        <Select value={days} onChange={setDays} size="small" style={{ width: 100 }}
          options={[
            { value: 1, label: "1 day" }, { value: 3, label: "3 days" },
            { value: 7, label: "7 days" }, { value: 30, label: "30 days" },
            { value: 90, label: "90 days" }, { value: 180, label: "180 days" },
            { value: 360, label: "360 days" },
          ]} />
        <Button onClick={fetchData}>Refresh</Button>
        {refreshed && <span style={{ fontSize: 12, color: "#999" }}>Updated: {refreshed}</span>}
      </Space>

      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}><Card><Statistic title="Total Users" value={userStats.length} prefix={<UserOutlined />} /></Card></Col>
        <Col span={6}><Card><Statistic title="Workers" value={totalWorkers} prefix={<CloudServerOutlined />} valueStyle={{ color: "#3f8600" }} /></Card></Col>
        <Col span={6}><Card><Statistic title="Storage" value={fmtStorage(totalStorage)} prefix={<ContainerOutlined />} /></Card></Col>
        <Col span={6}><Card><Statistic title="Tokens" value={fmtTokens(totalTokens)} prefix={<ThunderboltOutlined />} /></Card></Col>
      </Row>
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}><Card><Statistic title="API Requests" value={requestCount} prefix={<ApiOutlined />} /></Card></Col>
      </Row>

      <Card title="Global Token Usage" style={{ marginBottom: 16 }}>
        {(!data?.token_history || data.token_history.length === 0) ? (
          <div style={{ textAlign: "center", color: "#999", padding: 40 }}>No token data yet.</div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={data.token_history} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="timestamp" tickFormatter={(t: string) => t.slice(0, 10)} />
              <YAxis />
              <Tooltip labelFormatter={(t: string) => t.slice(0, 10)} />
              <Legend />
              <Line type="monotone" dataKey="total_tokens" stroke="#1677ff" name="Tokens" dot={false} />
              <Line type="monotone" dataKey="user_count" stroke="#52c41a" name="Users" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </Card>

      <Card title="User Usage Breakdown">
        <Table dataSource={userStats} rowKey="user_id" size="small"
          pagination={{ pageSize: 20, showSizeChanger: true, showTotal: (t: number) => `${t} users` }}
          columns={[
            { title: "User", dataIndex: "username", render: (n: string, r: UserStat) => (
              <Space>{n}{r.is_admin && <Tag color="blue">admin</Tag>}{!r.is_active && <Tag color="red">inactive</Tag>}</Space>
            )},
            { title: "Workers", dataIndex: "worker_count" },
            { title: "Skills", dataIndex: "skill_count" },
            { title: "Tokens", dataIndex: "token_total", render: (v: number) => fmtTokens(v) },
            { title: "Storage", dataIndex: "storage_mb", render: (v: number) => fmtStorage(v),
              sorter: (a: UserStat, b: UserStat) => a.storage_mb - b.storage_mb, defaultSortOrder: "descend" as const },
          ]}
        />
      </Card>

      <Modal title="Server Logs" open={logsOpen} onCancel={() => setLogsOpen(false)} footer={null} width={800}>
        <pre style={{ maxHeight: "60vh", overflow: "auto", fontSize: 11, background: "#1e1e1e", color: "#d4d4d4", padding: 12, borderRadius: 4, whiteSpace: "pre-wrap", wordBreak: "break-all" }}>{serverLogs}</pre>
      </Modal>
      <div style={{ textAlign: "center", marginTop: 16, color: "#999", fontSize: 12 }}>
        K-Agent v0.9.2
      </div>
    </Spin>
  );
}
