import { useEffect, useState } from "react";
import { Card, Form, Input, Select, InputNumber, Button, message, Spin } from "antd";
import api from "../api/client";

export default function AgentConfigPage() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const { data } = await api.get("/users/me/agent-config");
        form.setFieldsValue(data.data);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const onFinish = async (values: Record<string, unknown>) => {
    setSaving(true);
    try {
      await api.put("/users/me/agent-config", values);
      message.success("Config saved");
    } catch {
      message.error("Failed to save config");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Spin spinning={loading}>
      <Card title="Agent Configuration">
        <Form form={form} layout="vertical" onFinish={onFinish}>
          <Form.Item name="driver" label="Driver">
            <Select options={[
              { value: "claude", label: "Claude (Anthropic)" },
              { value: "qwen", label: "Qwen (Tongyi) — Coming Soon", disabled: true },
              { value: "kimi", label: "Kimi (Moonshot) — Coming Soon", disabled: true },
            ]} />
          </Form.Item>
          <Form.Item name="base_url" label="API Base URL">
            <Input />
          </Form.Item>
          <Form.Item name="auth_token" label="Auth Token">
            <Input.Password placeholder="Enter new token (unchanged if empty)" />
          </Form.Item>
          <Form.Item name="model" label="Default Model">
            <Input />
          </Form.Item>
          <Form.Item name="haiku_model" label="Haiku-tier Model">
            <Input />
          </Form.Item>
          <Form.Item name="effort_level" label="Effort Level">
            <Select options={[
              { value: "min", label: "Min" },
              { value: "medium", label: "Medium" },
              { value: "max", label: "Max" },
            ]} />
          </Form.Item>
          <Form.Item name="compress_threshold" label="Compress Threshold (%)">
            <InputNumber min={10} max={90} />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" loading={saving}>Save</Button>
          </Form.Item>
        </Form>
      </Card>
    </Spin>
  );
}
