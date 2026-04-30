import { useEffect, useState } from "react";
import { Button, Table, Modal, Input, Space, message, Popconfirm, Tag, Form, Tooltip } from "antd";
import { PlusOutlined, DeleteOutlined, CopyOutlined, ReloadOutlined, InfoCircleOutlined, CloudUploadOutlined } from "@ant-design/icons";
import api from "../api/client";
import { loadDraft, clearDraft } from "../hooks/useDraft";

interface EnvGroup {
  id: string;
  name: string;
  vars: Record<string, string>;
  description: string | null;
  created_at: string | null;
}

export default function EnvEditorPage() {
  const [groups, setGroups] = useState<EnvGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<EnvGroup | null>(null);
  const [form] = Form.useForm();

  async function fetchGroups() {
    setLoading(true);
    try {
      const { data } = await api.get("/env/groups");
      setGroups(data.data?.groups || []);
    } catch { message.error("Failed to load env groups"); }
    finally { setLoading(false); }
  }

  useEffect(() => { fetchGroups(); }, []);

  function handleEdit(group: EnvGroup) {
    setEditing(group);
    const pairs = Object.entries(group.vars).map(([k, v]) => ({ key: k, value: v }));
    form.setFieldsValue({ name: group.name, description: group.description, vars: pairs });
    setOpen(true);
  }

  function handleNew() {
    setEditing(null);
    const draft = loadDraft("env-form");
    form.resetFields();
    if (draft) {
      form.setFieldsValue(draft);
    } else {
      form.setFieldsValue({ name: "", description: "", vars: [{ key: "", value: "" }] });
    }
    setOpen(true);
  }

  async function handleSave(values: { name: string; description?: string; vars?: { key: string; value: string }[] }) {
    try {
      await api.post("/env/groups", {
        name: values.name,
        description: values.description || "",
        vars: (values.vars || []).filter((v) => v.key.trim()),
      });
      message.success(editing ? "Updated" : "Created");
      clearDraft("env-form");
      setOpen(false);
      fetchGroups();
    } catch (e: any) {
      message.error(e.response?.data?.detail || "Failed to save");
    }
  }

  async function handleDelete(name: string) {
    try {
      await api.delete(`/env/groups/${name}`);
      message.success("Deleted");
      fetchGroups();
    } catch (e: any) { message.error(e.response?.data?.detail || "Failed"); }
  }

  async function handleCopy(group: EnvGroup) {
    const targetName = prompt("Target group name:", group.name + "-copy");
    if (!targetName) return;
    try {
      await api.post("/env/groups/copy", { source_name: group.name, target_name: targetName });
      message.success("Copied");
      fetchGroups();
    } catch (e: any) { message.error(e.response?.data?.detail || "Failed"); }
  }

  async function handlePublish(group: EnvGroup) {
    try {
      const { data } = await api.post("/ext/publish", {
        item_type: "env", name: group.name,
        title: prompt("Publication title:", group.name) || group.name,
        description: group.description,
      });
      message.success(data.data?.message || "Published to Extensions");
    } catch (e: any) { message.error(e.response?.data?.detail || "Failed"); }
  }

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleNew}>New Group</Button>
        <Button icon={<ReloadOutlined />} onClick={fetchGroups}>Refresh</Button>
        <Tooltip title="Env vars from the selected group are injected when a worker starts or a new terminal tab is opened. Running terminals are not affected by env changes.">
          <Tag icon={<InfoCircleOutlined />} color="blue" style={{ cursor: "help" }}>How env works</Tag>
        </Tooltip>
      </Space>

      <Table
        dataSource={groups}
        rowKey="id"
        loading={loading}
        columns={[
          { title: "Name", dataIndex: "name", key: "name", render: (n: string) => <strong>{n}</strong> },
          { title: "Description", dataIndex: "description", key: "desc", render: (d: string | null) => d || "-" },
          { title: "Created", dataIndex: "created_at", key: "created",
            render: (d: string) => d ? new Date(d).toLocaleDateString() : "-" },
          {
            title: "Variables", dataIndex: "vars", key: "vars",
            render: (v: Record<string, string>) => {
              const keys = Object.keys(v);
              const isSensitive = (k: string) =>
                /(KEY|TOKEN|SECRET|PASSWORD|AUTH|PWD|CRED)/i.test(k);
              return keys.length === 0
                ? <span style={{ color: "#bbb" }}>empty</span>
                : <Space size={4} wrap>{keys.map((k) => (
                    <Tag key={k}>{k}={isSensitive(k) ? "••••••" : v[k]}</Tag>
                  ))}</Space>;
            },
          },
          {
            title: "Actions", key: "actions",
            render: (_: unknown, record: EnvGroup) => (
              <Space size="small">
                <Button size="small" onClick={() => handleEdit(record)}>Edit</Button>
                <Button size="small" icon={<CopyOutlined />} onClick={() => handleCopy(record)}>Copy</Button>
                <Button size="small" icon={<CloudUploadOutlined />} onClick={() => handlePublish(record)}
                  title="Publish to Community Extensions">Publish</Button>
                {record.name !== "default" && (
                  <Popconfirm title="Delete?" onConfirm={() => handleDelete(record.name)}>
                    <Button size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                )}
              </Space>
            ),
          },
        ]}
      />

      <Modal
        title={editing ? `Edit: ${editing.name}` : "New Env Group"}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        width={600}
      >
        <Form form={form} layout="vertical" onFinish={handleSave}
          onValuesChange={(_, all) => {
            if (all.name || all.description || all.vars?.length)
              localStorage.setItem("draft:env-form", JSON.stringify(all));
          }}>
          <Form.Item name="name" label="Group Name" rules={[{ required: true }]}>
            <Input placeholder="e.g. production, staging, dev" disabled={!!editing} />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input placeholder="What is this group for?" />
          </Form.Item>
          <Form.List name="vars">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...rest }) => (
                  <Space key={key} style={{ display: "flex", marginBottom: 8 }} align="baseline">
                    <Form.Item {...rest} name={[name, "key"]} rules={[{ required: true, message: "Key" }]}>
                      <Input placeholder="KEY" style={{ width: 200 }} />
                    </Form.Item>
                    <span>=</span>
                    <Form.Item {...rest} name={[name, "value"]} rules={[{ required: true, message: "Value" }]}>
                      <Input placeholder="value" style={{ width: 250 }} />
                    </Form.Item>
                    <Button type="text" danger icon={<DeleteOutlined />} onClick={() => remove(name)} />
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add({ key: "", value: "" })} block>
                  + Add Variable
                </Button>
              </>
            )}
          </Form.List>
          <div style={{ fontSize: 11, color: "#999", marginTop: 8 }}>
            <InfoCircleOutlined /> Running terminals are NOT affected by env changes. Open a new terminal tab to pick up updated env vars.
          </div>
        </Form>
      </Modal>
    </div>
  );
}
