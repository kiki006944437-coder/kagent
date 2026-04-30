import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Table, Tag, Space, Modal, Input, Select, message, Popconfirm, Dropdown, Tooltip, TimePicker, Checkbox } from "antd";
import { PlusOutlined, PlayCircleOutlined, PauseCircleOutlined, ApiOutlined, DeleteOutlined, ReloadOutlined, CopyOutlined, DownloadOutlined, ImportOutlined, LinkOutlined, MoreOutlined, EditOutlined, SaveOutlined, FileTextOutlined } from "@ant-design/icons";
import api from "../api/client";

interface Worker {
  id: string; name: string; status: string; container_id: string | null;
  port: number | null; image_tag?: string; description?: string | null; created_at: string | null; uptime?: string; last_active?: string;
}
interface AgentConfig { id: string; name: string; driver: string; model: string; }
interface EnvGroup { id: string; name: string; description: string | null; }

const statusColor: Record<string, string> = {
  running: "green", stopped: "red", error: "orange", creating: "blue",
};

function relativeTime(d: string | null): string {
  if (!d) return "-";
  const diff = Date.now() - new Date(d).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function WorkerListPage() {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("default");
  const [configs, setConfigs] = useState<AgentConfig[]>([]);
  const [envGroups, setEnvGroups] = useState<EnvGroup[]>([]);
  const [skillGroups, setSkillGroups] = useState<{name:string; skill_ids?:string[]; description?:string|null}[]>([]);
  const [repos, setRepos] = useState<{id:string; name:string; url:string; status:string}[]>([]);
  const [selectedConfig, setSelectedConfig] = useState("default");
  const [selectedEnv, setSelectedEnv] = useState("default");
  const [selectedSkills, setSelectedSkills] = useState("default");
  const [selectedRepos, setSelectedRepos] = useState<string[]>([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([]);
  const [logsOpen, setLogsOpen] = useState(false);
  const [logsWorker, setLogsWorker] = useState("");
  const [logsContent, setLogsContent] = useState("");
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleWorker, setScheduleWorker] = useState<Worker | null>(null);
  const [schedEnabled, setSchedEnabled] = useState(false);
  const [schedStart, setSchedStart] = useState<string | undefined>();
  const [schedStop, setSchedStop] = useState<string | undefined>();
  const [schedDays, setSchedDays] = useState<string>("0,1,2,3,4");
  const [promptOpen, setPromptOpen] = useState(false);
  const [promptTitle, setPromptTitle] = useState("");
  const [promptValue, setPromptValue] = useState("");
  const [promptAction, setPromptAction] = useState<(() => void) | null>(null);
  const [logsLoading, setLogsLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  async function fetchAll() {
    setLoading(true);
    try {
      const [wRes, cRes, eRes, sRes, rRes] = await Promise.all([
        api.get("/containers/workers"),
        api.get("/users/me/agent-configs"),
        api.get("/env/groups"),
        api.get("/skills/groups"),
        api.get("/repo/list"),
      ]);
      setWorkers(wRes.data.data?.workers || []);
      setConfigs(cRes.data.data?.configs || []);
      setEnvGroups(eRes.data.data?.groups || []);
      setSkillGroups(sRes.data.data?.groups || []);
      setRepos(rRes.data.data?.repos || []);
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
        skill_group: selectedSkills,
        repo_ids: selectedRepos,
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

  function openPrompt(title: string, value: string, action: () => void) {
    setPromptTitle(title);
    setPromptValue(value);
    setPromptOpen(true);
    setPromptAction(() => action);
  }

  async function handleClone(worker: Worker) {
    const cloneName = `${worker.name}-clone`;
    openPrompt("Clone Worker", cloneName, async () => {
      try {
        await api.post("/containers/workers", {
          name: promptValue || cloneName,
          agent_config_id: selectedConfig, env_group: selectedEnv,
          skill_group: selectedSkills, repo_ids: selectedRepos,
        });
        message.success(`Worker created`);
        fetchAll();
      } catch (e: any) { message.error(e.response?.data?.detail || "Failed to clone"); }
    });
  }

  async function handleRename(worker: Worker) {
    openPrompt("Rename Worker", worker.name, async () => {
      if (!promptValue || promptValue === worker.name) return;
      try {
        await api.put(`/containers/workers/${worker.id}/rename`, { name: promptValue });
        message.success(`Renamed`);
        fetchAll();
      } catch (e: any) { message.error(e.response?.data?.detail || "Rename failed"); }
    });
  }

  async function handleExport(worker: Worker) {
    try {
      const { data } = await api.get(`/containers/workers/${worker.id}/export`);
      const blob = new Blob([JSON.stringify(data.data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `worker-${worker.name}.json`;
      a.click(); URL.revokeObjectURL(url);
      message.success("Config exported");
    } catch { message.error("Export failed"); }
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const template = JSON.parse(text);
      const name = template.template?.name || "imported";
      await api.post("/containers/workers", { name });
      message.success(`Worker "${name}" created from template`);
      fetchAll();
    } catch { message.error("Invalid template file"); }
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleShowLogs(worker: Worker) {
    setLogsWorker(worker.name);
    setLogsContent("");
    setLogsOpen(true);
    setLogsLoading(true);
    try {
      const { data } = await api.get("/containers/logs", { params: { worker_id: worker.id, lines: 200 } });
      setLogsContent(data.data?.logs || "(no logs)");
    } catch { setLogsContent("Failed to fetch logs"); }
    finally { setLogsLoading(false); }
  }

  function handleSchedule(worker: Worker) {
    setScheduleWorker(worker);
    setSchedEnabled(!!(worker as any).schedule_enabled);
    setSchedStart((worker as any).schedule_start || undefined);
    setSchedStop((worker as any).schedule_stop || undefined);
    setSchedDays((worker as any).schedule_days || "0,1,2,3,4");
    setScheduleOpen(true);
  }

  async function handleSaveSchedule() {
    if (!scheduleWorker) return;
    try {
      await api.put(`/containers/workers/${scheduleWorker.id}/schedule`, {
        enabled: schedEnabled,
        start_time: schedStart || null,
        stop_time: schedStop || null,
        days: schedDays,
      });
      message.success("Schedule saved");
      setScheduleOpen(false);
      fetchAll();
    } catch { message.error("Failed to save schedule"); }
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
        <input type="file" ref={fileInputRef} hidden accept=".json"
          onChange={handleImportFile} />
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>Create Worker</Button>
        <Button icon={<ImportOutlined />} onClick={() => fileInputRef.current?.click()}>Import</Button>
        <Button icon={<ReloadOutlined />} loading={loading} onClick={fetchAll}>Refresh</Button>
        {selectedRowKeys.length > 0 && (
          <>
            <Popconfirm title={`Start ${selectedRowKeys.length} workers?`} onConfirm={async () => {
              try {
                await api.post("/containers/bulk/start", { worker_ids: selectedRowKeys });
                message.success("Started");
                setSelectedRowKeys([]);
                fetchAll();
              } catch { message.error("Failed"); }
            }}>
              <Button size="small" icon={<PlayCircleOutlined />}>Start</Button>
            </Popconfirm>
            <Popconfirm title={`Stop ${selectedRowKeys.length} workers?`} onConfirm={async () => {
              try {
                await api.post("/containers/bulk/stop", { worker_ids: selectedRowKeys });
                message.success("Stopped");
                setSelectedRowKeys([]);
                fetchAll();
              } catch { message.error("Failed"); }
            }}>
              <Button size="small" icon={<PauseCircleOutlined />}>Stop</Button>
            </Popconfirm>
            <Popconfirm title={`Delete ${selectedRowKeys.length} workers?`} onConfirm={async () => {
              try {
                await api.post("/containers/bulk/delete", { worker_ids: selectedRowKeys });
                message.success("Deleted");
                setSelectedRowKeys([]);
                fetchAll();
              } catch { message.error("Failed"); }
            }}>
              <Button size="small" danger icon={<DeleteOutlined />}>Delete</Button>
            </Popconfirm>
          </>
        )}
      </Space>
      <Table
        dataSource={workers} rowKey="id" loading={loading} size="small"
        scroll={{ x: 900 }}
        rowSelection={{
          selectedRowKeys,
          onChange: (keys) => setSelectedRowKeys(keys as string[]),
        }}
        columns={[
          { title: "Name", dataIndex: "name", key: "name",
            render: (n: string, r: Worker) => (
              <div>
                <Space size={4}>
                  {n}
                  {r.created_at && (Date.now() - new Date(r.created_at).getTime()) < 3600000 && (
                    <Tag color="blue" style={{ fontSize: 10, lineHeight: "16px", padding: "0 4px" }}>NEW</Tag>
                  )}
                </Space>
                {r.description && <div style={{ fontSize: 10, color: "#999" }}>{r.description}</div>}
              </div>
            )},
          { title: "Status", dataIndex: "status", key: "status",
            render: (s: string, r: Worker) => (
              <Tooltip title={r.uptime ? `Running since ${r.uptime}` : (r.last_active ? `Last active: ${new Date(r.last_active).toLocaleString()}` : "")}>
                <Tag color={statusColor[s] || "default"}>{s}</Tag>
              </Tooltip>
            )},
          { title: "Container", dataIndex: "container_id", key: "container",
            render: (id: string | null) => id ? <code style={{ fontSize: 10 }}>{id.slice(0, 12)}</code> : "-" },
          { title: "Port", dataIndex: "port", key: "port",
            render: (p: number | null) => p || "-" },
          { title: "Uptime", dataIndex: "uptime", key: "uptime",
            render: (u: string | undefined) => u || "-" },
          { title: "Last Active", dataIndex: "last_active", key: "last_active",
            render: (d: string | undefined) => d ? new Date(d).toLocaleString() : "-" },
          { title: "Created", dataIndex: "created_at", key: "created",
            render: (d: string) => <span title={d ? new Date(d).toLocaleString() : ""}>{relativeTime(d)}</span> },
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
                </>) : record.status === "error" ? (
                  <Popconfirm title="Delete and recreate this worker?" onConfirm={async () => {
                    await handleDelete(record);
                    await api.post("/containers/workers", { name: record.name });
                    message.success("Worker recreated");
                    fetchAll();
                  }}>
                    <Button size="small" icon={<ReloadOutlined />} danger>Recover</Button>
                  </Popconfirm>
                ) : (
                  <Button size="small" icon={<PlayCircleOutlined />}
                    onClick={() => handleStart(record)}>Start</Button>
                )}
                <Dropdown menu={{ items: [
                  { key: "rename", icon: <EditOutlined />, label: "Rename", onClick: () => handleRename(record) },
                  { key: "desc", icon: <EditOutlined />, label: "Set Description", onClick: () => {
                    openPrompt("Description", record.description || "", async () => {
                      try {
                        await api.put(`/containers/workers/${record.id}/rename`, { name: record.name, description: promptValue });
                        message.success("Description updated");
                        fetchAll();
                      } catch { message.error("Failed"); }
                    });
                  }},
                  { key: "tpl", icon: <SaveOutlined />, label: "Save as Template", onClick: () => {
                    openPrompt("Template Name", record.name, async () => {
                      if (!promptValue) return;
                      try {
                        await api.post("/containers/templates", { worker_id: record.id, name: promptValue });
                        message.success("Template saved");
                      } catch { message.error("Failed to save template"); }
                    });
                  }},
                  { key: "clone", icon: <CopyOutlined />, label: "Clone", onClick: () => handleClone(record) },
                  { key: "export", icon: <DownloadOutlined />, label: "Export JSON", onClick: () => handleExport(record) },
                  { key: "logs", icon: <FileTextOutlined />, label: "View Logs", onClick: () => handleShowLogs(record) },
                  { key: "sched", icon: <EditOutlined />, label: "Schedule", onClick: () => handleSchedule(record) },
                  { key: "url", icon: <LinkOutlined />, label: "Copy URL", onClick: () => {
                    navigator.clipboard.writeText(`${window.location.origin}/workers/${record.id}/workspace/qa`);
                    message.success("URL copied");
                  }},
                ] }}>
                  <Button size="small" icon={<MoreOutlined />} />
                </Dropdown>
                <Popconfirm title="Delete?" onConfirm={() => handleDelete(record)}>
                  <Button size="small" danger icon={<DeleteOutlined />} />
                </Popconfirm>
              </Space>
            ),
          },
        ]}
        locale={{ emptyText: "No workers yet. Create one to get started." }}
      />
      <Modal title={`Schedule: ${scheduleWorker?.name || ""}`} open={scheduleOpen}
        onCancel={() => setScheduleOpen(false)} onOk={handleSaveSchedule} width={400}>
        <Space direction="vertical" style={{ width: "100%" }} size={12}>
          <Checkbox checked={schedEnabled} onChange={(e) => setSchedEnabled(e.target.checked)}>
            Enable Schedule
          </Checkbox>
          {schedEnabled && (<>
            <div>
              <label>Start Time</label>
              <Input value={schedStart} onChange={(e) => setSchedStart(e.target.value)} placeholder="09:00 (HH:MM)" />
            </div>
            <div>
              <label>Stop Time</label>
              <Input value={schedStop} onChange={(e) => setSchedStop(e.target.value)} placeholder="18:00 (HH:MM)" />
            </div>
            <div>
              <label>Days</label>
              <Input placeholder="0,1,2,3,4 (Mon-Fri)" value={schedDays} onChange={(e) => setSchedDays(e.target.value)} />
              <span style={{ fontSize: 10, color: "#999" }}>0=Mon 1=Tue 2=Wed 3=Thu 4=Fri 5=Sat 6=Sun</span>
            </div>
          </>)}
        </Space>
      </Modal>
      <Modal title={`Logs: ${logsWorker}`} open={logsOpen} onCancel={() => setLogsOpen(false)} footer={null} width={800}>
        <pre style={{ maxHeight: "60vh", overflow: "auto", fontSize: 11, background: "#1e1e1e", color: "#d4d4d4", padding: 12, borderRadius: 4, whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
          {logsLoading ? "Loading..." : logsContent}
        </pre>
      </Modal>
      <Modal title={promptTitle} open={promptOpen}
        onCancel={() => setPromptOpen(false)}
        onOk={() => { promptAction?.(); setPromptOpen(false); }}>
        <Input value={promptValue} onChange={(e) => setPromptValue(e.target.value)}
          onPressEnter={() => { promptAction?.(); setPromptOpen(false); }} autoFocus />
      </Modal>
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
          <div>
            <label>Repos (clone to /work/&lt;repo&gt;)</label>
            <Select mode="multiple" value={selectedRepos} onChange={setSelectedRepos} style={{ width: "100%" }}
              placeholder="None"
              options={repos.filter(r => r.status === "ok" || r.status === "readonly").map((r) => ({
                value: r.id, label: `${r.name} (${r.status})`,
              }))} />
          </div>
          <div style={{ fontSize: 11, color: "#999" }}>
            Each worker is an isolated container. Config, env, skills are injected at startup. Repos are cloned to /work/.
          </div>
        </Space>
      </Modal>
    </>
  );
}
