import { useEffect, useState } from "react";
import { Card, Row, Col, Statistic, Spin } from "antd";
import { CloudServerOutlined, UserOutlined, ContainerOutlined } from "@ant-design/icons";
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

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setLoading(true);
    try {
      const { data: resp } = await api.get("/admin/monitoring");
      setData(resp.data);
    } catch { /* admin only */ }
    finally { setLoading(false); }
  }

  return (
    <Spin spinning={loading}>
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
    </Spin>
  );
}
