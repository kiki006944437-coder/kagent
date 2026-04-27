import { useEffect, useState } from "react";
import { Card, Row, Col, Statistic, Radio, Spin } from "antd";
import TokenChart from "../components/TokenChart";
import api from "../api/client";

interface Point {
  timestamp: string;
  input_tokens: number;
  output_tokens: number;
  total: number;
  requests: number;
}

interface Summary {
  input: number;
  output: number;
  total: number;
}

export default function TokenStatsPage() {
  const [data, setData] = useState<Point[]>([]);
  const [summary, setSummary] = useState<{ today: Summary; this_week: Summary; this_month: Summary } | null>(null);
  const [period, setPeriod] = useState<"hourly" | "daily">("daily");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const { data: chartResp } = await api.get("/stats/tokens", { params: { period } });
        setData(chartResp.data.points || []);
        const { data: sumResp } = await api.get("/stats/tokens/summary");
        setSummary(sumResp.data);
      } catch { /* ignore */ }
      finally { setLoading(false); }
    })();
  }, [period]);

  function fmt(n: number) {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return String(n);
  }

  return (
    <Spin spinning={loading}>
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}><Card><Statistic title="Today" value={fmt(summary?.today?.total ?? 0)} suffix="tokens" /></Card></Col>
        <Col span={6}><Card><Statistic title="This Week" value={fmt(summary?.this_week?.total ?? 0)} suffix="tokens" /></Card></Col>
        <Col span={6}><Card><Statistic title="This Month" value={fmt(summary?.this_month?.total ?? 0)} suffix="tokens" /></Card></Col>
        <Col span={6}>
          <Card>
            <Radio.Group value={period} onChange={(e) => setPeriod(e.target.value)}>
              <Radio.Button value="daily">Daily</Radio.Button>
              <Radio.Button value="hourly">Hourly</Radio.Button>
            </Radio.Group>
          </Card>
        </Col>
      </Row>
      <Card>
        {data.length === 0 ? (
          <div style={{ textAlign: "center", color: "#999", padding: 40 }}>No token data yet. Start using the agent.</div>
        ) : (
          <TokenChart data={data} period={period} />
        )}
      </Card>
    </Spin>
  );
}
