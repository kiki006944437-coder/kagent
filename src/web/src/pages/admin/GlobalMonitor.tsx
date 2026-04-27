import { useEffect, useState } from "react";
import { Card, Row, Col, Statistic, Spin } from "antd";
import { CloudServerOutlined, UserOutlined, ContainerOutlined } from "@ant-design/icons";
import api from "../../api/client";

interface MonitorData {
  containers_running: number;
  containers_total: number;
  users_total: number;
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
      <Row gutter={16}>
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
    </Spin>
  );
}
