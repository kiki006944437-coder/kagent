import { useEffect, useState } from "react";
import { Card, Form, Input, Button, InputNumber, message, Space, Spin, Divider } from "antd";
import api from "../../api/client";

export default function SettingsPage() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [sRes, qRes] = await Promise.all([
          api.get("/admin/settings"),
          api.get("/admin/quotas"),
        ]);
        const s = sRes.data?.data?.settings || sRes.data?.settings || {};
        const q = qRes.data?.data || {};
        form.setFieldsValue({
          max_global_workers: q.max_global_workers || 8,
          max_user_workers: q.max_user_workers || 3,
          default_cpu_limit: q.default_cpu_limit || "",
          default_mem_limit: q.default_mem_limit || "",
          announcement: s.announcement || "",
          idle_timeout: s.idle_timeout ? parseInt(s.idle_timeout as string) : 3600,
          default_model: s.default_model || "deepseek-v4-pro[1m]",
          default_base_url: s.default_base_url || "https://api.deepseek.com/anthropic",
          oauth_github_client_id: s.oauth_github_client_id || "",
          oauth_github_client_secret: s.oauth_github_client_secret || "",
          oauth_google_client_id: s.oauth_google_client_id || "",
          oauth_google_client_secret: s.oauth_google_client_secret || "",
        });
      } finally { setLoading(false); }
    })();
  }, []);

  async function handleSave(values: Record<string, string | number>) {
    // Split into quotas and general settings
    const quotaKeys = ["max_global_workers", "max_user_workers", "default_cpu_limit", "default_mem_limit"];
    const quotas: Record<string, string> = {};
    const settings: Record<string, string> = {};
    for (const [k, v] of Object.entries(values)) {
      if (quotaKeys.includes(k)) quotas[k] = String(v);
      else settings[k] = String(v);
    }
    try {
      await Promise.all([
        api.put("/admin/quotas", quotas),
        api.post("/admin/settings", settings),
      ]);
      message.success("Settings saved");
    } catch { message.error("Failed to save"); }
  }

  return (
    <Spin spinning={loading}>
      <Card title="System Settings" style={{ maxWidth: 600 }}>
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Divider plain style={{ fontSize: 13 }}>Worker Quotas</Divider>
          <Form.Item name="max_global_workers" label="Max Global Workers"
            extra="Total concurrent workers across all users">
            <InputNumber min={1} max={100} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="max_user_workers" label="Max Workers Per User"
            extra="Maximum workers a single user can run simultaneously">
            <InputNumber min={1} max={50} style={{ width: "100%" }} />
          </Form.Item>

          <Divider plain style={{ fontSize: 13 }}>Default Resource Limits</Divider>
          <Form.Item name="default_cpu_limit" label="Default CPU Limit (cores)"
            extra="e.g. 1.0 = 1 core, 0.5 = half core. Leave empty for unlimited">
            <Input placeholder="e.g. 1.0" />
          </Form.Item>
          <Form.Item name="default_mem_limit" label="Default Memory Limit"
            extra="e.g. 512m, 1g, 2g. Leave empty for unlimited">
            <Input placeholder="e.g. 2g" />
          </Form.Item>

          <Divider plain style={{ fontSize: 13 }}>Defaults</Divider>
          <Form.Item name="default_model" label="Default Model">
            <Input placeholder="deepseek-v4-pro[1m]" />
          </Form.Item>
          <Form.Item name="default_base_url" label="Default API Base URL">
            <Input placeholder="https://api.deepseek.com/anthropic" />
          </Form.Item>
          <Form.Item label="Announcement"
            extra="Save first, then Broadcast to push instantly to all users.">
            <Space.Compact style={{ width: "100%" }}>
              <Form.Item name="announcement" noStyle rules={[{ required: false }]}>
                <Input placeholder="e.g. Maintenance at 10PM..." />
              </Form.Item>
              <Button onClick={async () => {
                const msg = form.getFieldValue("announcement");
                if (!msg) { message.error("Enter a message first"); return; }
                try {
                  await api.post("/admin/announce", { message: msg });
                  message.success("Broadcast sent!");
                } catch { message.error("Broadcast failed"); }
              }}>📢 Broadcast</Button>
            </Space.Compact>
          </Form.Item>
          <Form.Item name="idle_timeout" label="Idle Timeout (seconds)">
            <InputNumber min={60} style={{ width: "100%" }} />
          </Form.Item>

          <Divider plain style={{ fontSize: 13 }}>OAuth / SSO</Divider>
          <Form.Item name="oauth_github_client_id" label="GitHub Client ID">
            <Input placeholder="GitHub OAuth App Client ID" />
          </Form.Item>
          <Form.Item name="oauth_github_client_secret" label="GitHub Client Secret">
            <Input.Password placeholder="GitHub OAuth App Client Secret" />
          </Form.Item>
          <Form.Item name="oauth_google_client_id" label="Google Client ID">
            <Input placeholder="Google OAuth Client ID" />
          </Form.Item>
          <Form.Item name="oauth_google_client_secret" label="Google Client Secret">
            <Input.Password placeholder="Google OAuth Client Secret" />
          </Form.Item>

          <Button type="primary" htmlType="submit">Save</Button>
        </Form>
      </Card>
    </Spin>
  );
}
