import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Table, Tag, Space, Modal, Input, Select, message, Popconfirm } from "antd";
import { PlusOutlined, PlayCircleOutlined, PauseCircleOutlined, ApiOutlined, DeleteOutlined, ReloadOutlined } from "@ant-design/icons";
import api from "../api/client";

interface Worker {
  id: string; name: string; status: string; container_id: string | null;
  port: number | null; created_at: string | null;
}
interface AgentConfig { id: string; name: string; driver: string; model: string; }
interface EnvGroup { id: string; name: string; description: string | null; }

const statusColor: Record<string, string> = {
  running: "green", stopped: "red", error: "orange", creating: "blue",
};

export default function WorkerListPage() {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("default");
  const [configs, setConfigs] = useState<AgentConfig[]>([]);
  const [envGroups, setEnvGroups] = useState<EnvGroup[]>([]);
  const [skillGroups, setSkillGroups] = useState<{name:string; skill_ids?:string[]; description?:string|null}[]>([]);
  const [selectedConfig, setSelectedConfig] = useState("default");
  const [selectedEnv, setSelectedEnv] = useState("default");
  const [selectedSkills, setSelectedSkills] = useState("default");
  const navigate = useNavigate();

  async function fetchAll() {
    setLoading(true);
    try {
      const [wRes, cRes, eRes, sRes] = await Promise.all([
        api.get("/containers/workers"),
        api.get("/users/me/agent-configs"),
        api.get("/env/groups"),
        api.get("/skills/groups"),
      ]);
      setWorkers(wRes.data.data?.workers || []);
      setConfigs(cRes.data.data?.configs || []);
      setEnvGroups(eRes.data.data?.groups || []);
      setSkillGroups(sRes.data.data?.groups || []);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }

  useEffect(() => { fetchAll(); }, []);

  async function handleCreate() {
    try {
      await api.post("/containers/workers", {
        name: newName,
        agent_config_id: selectedConfig,
        env_group: selectedEnv,
      });
      message.success("Worker created");
      setOpen(false);
      setNewName("default");
      setSelectedConfig("default");
      setSelectedEnv("default");
      fetchAll();
    } catch (e: any) {
      message.error(e.response?.data?.detail || "Failed to create worker");
    }
  }

  async function handleStart(worker: Worker) {
    try {
      await api.post("/containers/start", null, { params: { worker_id: worker.id } });
      message.success("Worker starting...");
      fetchAll();
    } catch { message.error("Failed to start"); }
  }

  async function handleStop(worker: Worker) {
    try {
      await api.post("/containers/stop", null, { params: { worker_id: worker.id } });
      message.success("Worker stopped");
      fetchAll();
    } catch { message.error("Failed to stop"); }
  }

  async function handleDelete(worker: Worker) {
    try {
      await api.delete(`/containers/workers/${worker.id}`);
      message.success("Worker deleted");
      fetchAll();
    } catch { message.error("Failed to delete"); }
  }

  return (
    <>
      <Space style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>Create Worker</Button>
        <Button icon={<ReloadOutlined />} onClick={fetchAll}>Refresh</Button>
      </Space>
      <Table
        dataSource={workers} rowKey="id" loading={loading}
        columns={[
          { title: "Name", dataIndex: "name", key: "name" },
          { title: "Status", dataIndex: "status", key: "status",
            render: (s: string) => <Tag color={statusColor[s] || "default"}>{s}</Tag> },
          { title: "Port", dataIndex: "port", key: "port",
            render: (p: number | null) => p || "-" },
          { title: "Created", dataIndex: "created_at", key: "created",
            render: (d: string) => d ? new Date(d).toLocaleDateString() : "-" },
          {
            title: "Actions", key: "actions",
            render: (_: unknown, record: Worker) => (
              <Space size="small">
                {record.status === "running" ? (<>
                  <Button size="small" type="primary" icon={<ApiOutlined />}
                    onClick={() => navigate(`/workers/${record.id}/workspace/qa`)}>Open</Button>
                  <Popconfirm title="Stop?" onConfirm={() => handleStop(record)}>
                    <Button size="small" icon={<PauseCircleOutlined />} />
                  </Popconfirm>
                </>) : (
                  <Button size="small" icon={<PlayCircleOutlined />}
                    onClick={() => handleStart(record)}>Start</Button>
                )}
                <Popconfirm title="Delete?" onConfirm={() => handleDelete(record)}>
                  <Button size="small" danger icon={<DeleteOutlined />} />
                </Popconfirm>
              </Space>
            ),
          },
        ]}
        locale={{ emptyText: "No workers yet. Create one to get started." }}
      />
      <Modal title="Create Worker" open={open} onCancel={() => setOpen(false)} onOk={handleCreate} width={440}>
        <Space direction="vertical" style={{ width: "100%" }} size={12}>
          <div>
            <label>Worker Name</label>
            <Input value={newName} onChange={(e) => setNewName(e.target.value)}
              placeholder="default" onPressEnter={handleCreate} />
          </div>
          <div>
            <label>Agent Config</label>
            <Select value={selectedConfig} onChange={setSelectedConfig} style={{ width: "100%" }}
              options={configs.map((c) => ({ value: c.name, label: `${c.name} (${c.driver}/${c.model})` }))} />
          </div>
          <div>
            <label>Env Group</label>
            <Select value={selectedEnv} onChange={setSelectedEnv} style={{ width: "100%" }}
              options={envGroups.map((g) => ({ value: g.name, label: g.name + (g.description ? ` — ${g.description}` : "") }))} />
          </div>
          <div>
            <label>Skills Group</label>
            <Select value={selectedSkills} onChange={setSelectedSkills} style={{ width: "100%" }}
              options={skillGroups.map((g) => ({ value: g.name, label: `${g.name} (${g.skill_ids?.length || 0} skills)` }))} />
          </div>
          <div style={{ fontSize: 11, color: "#999" }}>
            Each worker is an isolated container. Config, env, and skills are injected at startup.
          </div>
        </Space>
      </Modal>
    </>
  );
}
