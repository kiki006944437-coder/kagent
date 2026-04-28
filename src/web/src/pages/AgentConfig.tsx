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
            <Input.Password placeholder="Enter new token (unchanged if empty)" addonAfter={
              <Button size="small" type="text" onClick={async () => {
                const token = form.getFieldValue("auth_token");
                if (!token) { message.warning("Enter a token first"); return; }
                message.loading("Testing...", 1);
                try {
                  // Simple connection test via Claude API
                  const resp = await fetch(form.getFieldValue("base_url") + "/v1/messages", {
                    method: "POST",
                    headers: { "x-api-key": token, "anthropic-version": "2023-06-01", "content-type": "application/json" },
                    body: JSON.stringify({ model: form.getFieldValue("model") || "claude-3", max_tokens: 1, messages: [{ role: "user", content: "hi" }] }),
                  });
                  if (resp.ok) message.success("Connection OK");
                  else message.error(`Failed: ${resp.status}`);
                } catch { message.error("Network error — check Base URL"); }
              }}>Test</Button>
            } />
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
