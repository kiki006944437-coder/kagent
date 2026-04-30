import { useEffect, useState } from "react";
import { Card, Form, Input, Select, InputNumber, Button, message, Spin, Space, Switch } from "antd";
import { CloudUploadOutlined } from "@ant-design/icons";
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
          <Button size="small" icon={<CloudUploadOutlined />} onClick={async () => {
            const values = form.getFieldsValue();
            await api.put("/users/me/agent-config", values);
            try {
              const { data } = await api.post("/ext/publish", {
                item_type: "agent_config", name: "default",
                title: prompt("Title:", "Claude API Config") || "Claude API Config",
              });
              message.success(data.data?.message || "Published");
            } catch (e: any) { message.error(e.response?.data?.detail || "Failed"); }
          }}>Publish</Button>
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
                const key = "test-conn";
                message.loading({ content: "Testing via server...", key, duration: 0 });
                try {
                  // Save current values first, then test
                  const values = form.getFieldsValue();
                  await api.put("/users/me/agent-config", values);
                  const { data } = await api.post("/users/me/agent-config/test");
                  if (data.data?.ok) message.success({ content: data.data.message, key, duration: 5 });
                  else message.error({ content: data.data?.message || "Test failed", key, duration: 5 });
                } catch {
                  message.error({ content: "Test failed — check config and server", key });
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
