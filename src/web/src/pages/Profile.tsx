import { useEffect, useState } from "react";
import { Card, Form, Input, Button, message, Statistic, Row, Col, Tag, Select, Switch } from "antd";
import { UserOutlined, ThunderboltOutlined, CloudServerOutlined, CalendarOutlined } from "@ant-design/icons";
import api from "../api/client";
import { useAuthStore } from "../stores/authStore";
import { useThemeStore } from "../stores/themeStore";
import { useTranslation } from "../i18n";

export default function ProfilePage() {
  const [loading, setLoading] = useState(false);
  const [statsLoading, setStatsLoading] = useState(true);
  const [stats, setStats] = useState({ tokens_today: 0, tokens_total: 0, worker_count: 0 });
  const { user } = useAuthStore();
  const { lang, setLang } = useTranslation();

  useEffect(() => {
    (async () => {
      setStatsLoading(true);
      try {
        const [tRes, wRes] = await Promise.all([
          api.get("/stats/tokens/summary"),
          api.get("/containers/workers"),
        ]);
        setStats({
          tokens_today: tRes.data.data?.today?.total || 0,
          tokens_total: tRes.data.data?.all_time?.total || 0,
          worker_count: wRes.data.data?.workers?.length || 0,
        });
      } catch { setStats({ tokens_today: -1, tokens_total: -1, worker_count: -1 }); }
      finally { setStatsLoading(false); }
    })();
  }, []);

  async function savePrefs(update: Record<string, unknown>) {
    try {
      await api.put("/auth/me/preferences", update);
    } catch { /* best effort */ }
  }

  async function handleChangePassword(values: { old_password: string; new_password: string }) {
    setLoading(true);
    try {
      await api.post("/auth/change-password", values);
      message.success("Password changed");
    } catch (e: any) {
      message.error(e.response?.data?.detail || "Failed");
    } finally { setLoading(false); }
  }

  return (
    <div style={{ maxWidth: 600, margin: "0 auto" }}>
      <Card title="Profile" style={{ marginBottom: 16 }}>
        <Row gutter={16} style={{ marginBottom: 16 }}>
          <Col span={12}>
            <p><UserOutlined /> <strong>{user?.username}</strong></p>
            <p><Tag color={user?.is_admin ? "blue" : "default"}>{user?.is_admin ? "Admin" : "User"}</Tag></p>
          </Col>
          <Col span={12}>
            <p><CalendarOutlined /> Joined: {user?.created_at ? new Date(user.created_at).toLocaleDateString() : "N/A"}</p>
          </Col>
        </Row>
        <Row gutter={16}>
          <Col span={8}>
            <Statistic title="Workers" value={stats.worker_count >= 0 ? stats.worker_count : "-"} loading={statsLoading} prefix={<CloudServerOutlined />} />
          </Col>
          <Col span={8}>
            <Statistic title="Tokens Today" value={stats.tokens_today >= 0 ? stats.tokens_today : "-"} loading={statsLoading} prefix={<ThunderboltOutlined />} />
          </Col>
          <Col span={8}>
            <Statistic title="Tokens Total" value={stats.tokens_total >= 0 ? stats.tokens_total : "-"} loading={statsLoading} prefix={<ThunderboltOutlined />} />
          </Col>
        </Row>
      </Card>

      <Card title="Preferences" style={{ marginBottom: 16 }}>
        <Form layout="vertical">
          <Form.Item label="Language">
            <Select value={lang} onChange={(v) => { setLang(v as "en" | "zh"); savePrefs({ lang: v }); }}
              options={[{ value: "en", label: "English" }, { value: "zh", label: "中文" }]}
              style={{ width: 200 }} />
          </Form.Item>
          <Form.Item label="Theme">
            <Select value={useThemeStore.getState().mode} onChange={(v) => { useThemeStore.getState().setMode(v); savePrefs({ theme: v }); }}
              options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }]}
              style={{ width: 200 }} />
          </Form.Item>
        </Form>
      </Card>

      <Card title="Change Password">
        <Form layout="vertical" onFinish={handleChangePassword}>
          <Form.Item name="old_password" label="Current Password" rules={[{ required: true }]}>
            <Input.Password />
          </Form.Item>
          <Form.Item name="new_password" label="New Password" rules={[{ required: true, min: 6, message: "At least 6 characters" }]}>
            <Input.Password />
          </Form.Item>
          <Form.Item name="confirm" label="Confirm" dependencies={["new_password"]}
            rules={[{ required: true }, ({ getFieldValue }) => ({
              validator(_, value) {
                if (!value || getFieldValue("new_password") === value) return Promise.resolve();
                return Promise.reject(new Error("Passwords do not match"));
              },
            })]}>
            <Input.Password />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={loading}>Change Password</Button>
        </Form>
      </Card>
    </div>
  );
}
