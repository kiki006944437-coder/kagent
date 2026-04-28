import { useEffect, useState } from "react";
import { Card, Form, Input, Button, InputNumber, message, Spin } from "antd";
import api from "../../api/client";

export default function SettingsPage() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const { data } = await api.get("/admin/settings");
        const s = data.data.settings || {};
        form.setFieldsValue({
          container_cpu: s.container_cpu || "1.0",
          container_mem: s.container_mem || "2g",
          idle_timeout: s.idle_timeout ? parseInt(s.idle_timeout) : 3600,
          default_model: s.default_model || "deepseek-v4-pro[1m]",
          default_base_url: s.default_base_url || "https://api.deepseek.com/anthropic",
        });
      } finally { setLoading(false); }
    })();
  }, []);

  async function handleSave(values: Record<string, string | number>) {
    const payload: Record<string, string> = {};
    for (const [k, v] of Object.entries(values)) {
      payload[k] = String(v);
    }
    try {
      await api.post("/admin/settings", payload);
      message.success("Settings saved");
    } catch { message.error("Failed to save"); }
  }

  return (
    <Spin spinning={loading}>
      <Card title="System Settings" style={{ maxWidth: 600 }}>
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Form.Item name="container_cpu" label="Default CPU Limit (cores)">
            <Input placeholder="1.0" />
          </Form.Item>
          <Form.Item name="container_mem" label="Default Memory Limit">
            <Input placeholder="2g" />
          </Form.Item>
          <Form.Item name="idle_timeout" label="Idle Timeout (seconds)">
            <InputNumber min={60} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="default_model" label="Default Model">
            <Input placeholder="deepseek-v4-pro[1m]" />
          </Form.Item>
          <Form.Item name="default_base_url" label="Default API Base URL">
            <Input placeholder="https://api.deepseek.com/anthropic" />
          </Form.Item>
          <Button type="primary" htmlType="submit">Save</Button>
        </Form>
      </Card>
    </Spin>
  );
}
