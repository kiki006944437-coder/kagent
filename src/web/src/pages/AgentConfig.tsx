import { useEffect, useState } from "react";
import { Card, Form, Input, Select, InputNumber, Button, message, Spin, Space, Switch } from "antd";
import api from "../api/client";
import { useTranslation } from "../i18n";

export default function AgentConfigPage() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [writeSettings, setWriteSettings] = useState(true);
  const { t } = useTranslation();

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
      if (writeSettings) {
        // Also write env vars to the container's ~/.claude/settings.json
        try {
          await api.post("/containers/write-settings-json", {});
          message.success("Config saved & synced to container");
        } catch {
          message.success("Config saved (container not running — settings will apply on next start)");
        }
      } else {
        message.success("Config saved");
      }
    } catch {
      message.error("Failed to save config");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Spin spinning={loading}>
      <Card title={t("agentConfig")} extra={
        <Space>
          <span style={{ fontSize: 12, color: "#999" }}>Write to ~/.claude/settings.json</span>
          <Switch checked={writeSettings} onChange={setWriteSettings} size="small" />
        </Space>
      }>
        <Form form={form} layout="vertical" onFinish={onFinish}
          initialValues={{
            driver: "claude",
            base_url: "https://api.deepseek.com/anthropic",
            model: "deepseek-v4-pro[1m]",
            opus_model: "deepseek-v4-pro[1m]",
            sonnet_model: "deepseek-v4-pro[1m]",
            haiku_model: "deepseek-v4-flash",
            subagent_model: "deepseek-v4-flash",
            effort_level: "max",
            compress_threshold: 30,
          }}>
          <Form.Item name="driver" label={t("agentDriver")}>
            <Select options={[
              { value: "claude", label: "Claude (Anthropic-compatible API)" },
              { value: "qwen", label: "Qwen — Coming Soon", disabled: true },
              { value: "kimi", label: "Kimi — Coming Soon", disabled: true },
            ]} />
          </Form.Item>

          <Form.Item name="base_url" label="API Base URL">
            <Input placeholder="https://api.deepseek.com/anthropic" />
          </Form.Item>

          <Form.Item name="auth_token" label="Auth Token">
            <Input.Password placeholder="sk-... (unchanged if empty)" addonAfter={
              <Button size="small" type="text" onClick={async () => {
                const token = form.getFieldValue("auth_token");
                if (!token) { message.warning("Enter a token first"); return; }
                const key = "test-conn";
                message.loading({ content: "Testing...", key, duration: 0 });
                try {
                  const baseUrl = form.getFieldValue("base_url") || "https://api.deepseek.com/anthropic";
                  const resp = await fetch(baseUrl + "/v1/messages", {
                    method: "POST",
                    headers: { "x-api-key": token, "anthropic-version": "2023-06-01", "content-type": "application/json" },
                    body: JSON.stringify({ model: form.getFieldValue("model") || "claude-3", max_tokens: 1, messages: [{ role: "user", content: "hi" }] }),
                  });
                  if (resp.ok) message.success({ content: "Connection OK", key });
                  else {
                    const err = await resp.text();
                    message.error({ content: `Failed: ${resp.status} — ${err.slice(0, 100)}`, key, duration: 5 });
                  }
                } catch {
                  message.error({ content: "Network error — check Base URL", key });
                }
              }}>Test</Button>
            } />
          </Form.Item>

          <Form.Item name="model" label={t("modelName") + " (default)"}>
            <Input placeholder="deepseek-v4-pro[1m]" />
          </Form.Item>

          <Form.Item name="opus_model" label="Opus-tier Model">
            <Input placeholder="deepseek-v4-pro[1m]" />
          </Form.Item>

          <Form.Item name="sonnet_model" label="Sonnet-tier Model">
            <Input placeholder="deepseek-v4-pro[1m]" />
          </Form.Item>

          <Form.Item name="haiku_model" label="Haiku-tier Model">
            <Input placeholder="deepseek-v4-flash" />
          </Form.Item>

          <Form.Item name="subagent_model" label="Sub-agent Model">
            <Input placeholder="deepseek-v4-flash" />
          </Form.Item>

          <Form.Item name="effort_level" label="Effort Level">
            <Select options={[
              { value: "min", label: "Min — Fastest" },
              { value: "medium", label: "Medium" },
              { value: "max", label: "Max — Best results" },
            ]} />
          </Form.Item>

          <Form.Item name="compress_threshold" label={t("compressThreshold")}>
            <InputNumber min={10} max={90} addonAfter="%" />
          </Form.Item>

          <Form.Item>
            <Button type="primary" htmlType="submit" loading={saving}>{t("save")}</Button>
          </Form.Item>
        </Form>
      </Card>
    </Spin>
  );
}
