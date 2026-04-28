import { useEffect, useState } from "react";
import { Card, Row, Col, Statistic, Spin, Button, Space, message } from "antd";
import { CloudServerOutlined, UserOutlined, ContainerOutlined, ThunderboltOutlined, HeartOutlined } from "@ant-design/icons";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import api from "../../api/client";

interface MonitorData {
  containers_running: number;
  containers_total: number;
  users_total: number;
  token_history: { timestamp: string; total_tokens: number; user_count: number }[];
}

export default function GlobalMonitor() {
  const [data, setData] = useState<MonitorData | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshed, setRefreshed] = useState("");

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setLoading(true);
    try {
      const { data: resp } = await api.get("/admin/monitoring");
      setData(resp.data);
      setRefreshed(new Date().toLocaleTimeString());
    } catch { /* admin only */ }
    finally { setLoading(false); }
  }

  async function runAction(url: string, label: string) {
    try {
      const { data } = await api.post(url);
      message.success(`${label}: ${data.data?.stopped || data.data?.restarted || 'done'}`);
      fetchData();
    } catch { message.error(`${label} failed`); }
  }

  return (
    <Spin spinning={loading}>
      <Space style={{ marginBottom: 16 }}>
        <Button icon={<ThunderboltOutlined />} onClick={() => runAction("/admin/cleanup-idle", "Cleanup")}>Cleanup Idle</Button>
        <Button icon={<HeartOutlined />} onClick={() => runAction("/admin/health-check", "Health Check")}>Health Check</Button>
        <Button onClick={fetchData}>Refresh</Button>
        {refreshed && <span style={{ fontSize: 12, color: "#999" }}>Updated: {refreshed}</span>}
      </Space>
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card>
            <Statistic title="Total Users" value={data?.users_total ?? "-"} prefix={<UserOutlined />} />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic title="Containers Running" value={data?.containers_running ?? "-"} prefix={<CloudServerOutlined />} valueStyle={{ color: "#3f8600" }} />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic title="Containers Total" value={data?.containers_total ?? "-"} prefix={<ContainerOutlined />} />
          </Card>
        </Col>
      </Row>
      <Card title="Global Token Usage">
        {(!data?.token_history || data.token_history.length === 0) ? (
          <div style={{ textAlign: "center", color: "#999", padding: 40 }}>No token data yet.</div>
        ) : (
          <ResponsiveContainer width="100%" height={350}>
            <LineChart data={data.token_history} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="timestamp" tickFormatter={(t: string) => t.slice(0, 10)} />
              <YAxis />
              <Tooltip labelFormatter={(t: string) => t.slice(0, 10)} />
              <Legend />
              <Line type="monotone" dataKey="total_tokens" stroke="#1677ff" name="Tokens" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </Card>
      <div style={{ textAlign: "center", marginTop: 16, color: "#999", fontSize: 12 }}>
        Stock Agent v0.0.1 — 161 phases built
      </div>
    </Spin>
  );
}
