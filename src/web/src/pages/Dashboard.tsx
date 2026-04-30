import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, Button, Table, Tag, Space, Spin, Skeleton, message, Popconfirm, Progress } from "antd";
import { PlayCircleOutlined, PauseCircleOutlined, ReloadOutlined, PlusOutlined, ThunderboltOutlined, CodeOutlined, CommentOutlined } from "@ant-design/icons";
import api from "../api/client";

interface Worker {
  id: string; name: string; status: string; container_id: string | null;
  port: number | null; image_tag?: string; created_at: string | null; uptime?: string;
}

const statusColor: Record<string, string> = {
  running: "green", stopped: "red", error: "orange", creating: "blue",
};

export default function DashboardPage() {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState("");
  const [health, setHealth] = useState<{ db: string; version: string; api_latency_ms: number } | null>(null);
  const [myTokens, setMyTokens] = useState<{ today: number; total: number }>({ today: 0, total: 0 });
  const [budget, setBudget] = useState<{ daily_pct: number; weekly_pct: number; weekly_cap: number }>({ daily_pct: 0, weekly_pct: 0, weekly_cap: 0 });
  const [workerStats, setWorkerStats] = useState<Record<string, { cpu_percent: number; mem_usage_mb: number }>>({});
  const [workerHistory, setWorkerHistory] = useState<Record<string, { ts: number; cpu: number; mem: number }[]>>({});
  const [quickStarting, setQuickStarting] = useState(false);
  const [setupProgress, setSetupProgress] = useState({ config: false, env: false, skills: false, worker: false });
  const navigate = useNavigate();

  async function checkSetup() {
    try {
      const [cfgRes, envRes, skillRes, workerRes] = await Promise.all([
        api.get("/users/me/agent-config"),
        api.get("/env/groups"),
        api.get("/skills/groups"),
        api.get("/containers/workers"),
      ]);
      const cfg = cfgRes.data?.data;
      const envGroups = envRes.data?.data?.groups || [];
      const skillGroups = skillRes.data?.data?.groups || [];
      const workers = workerRes.data?.data?.workers || [];
      setSetupProgress({
        config: !!(cfg?.auth_token_set),
        env: envGroups.some((g: { name: string; vars?: Record<string,string> }) => g.name !== "default" || Object.keys(g.vars || {}).length > 0),
        skills: skillGroups.some((g: { skill_ids?: string[] }) => (g.skill_ids || []).length > 0),
        worker: workers.length > 0,
      });
    } catch { /* ignore */ }
  }

  async function checkHealth() {
    const start = Date.now();
    try {
      const { data } = await api.get("/health");
      setHealth({ ...data, api_latency_ms: Date.now() - start });
    } catch { setHealth(null); }
  }

  async function fetchMyTokens() {
    try {
      const { data } = await api.get("/stats/tokens/summary");
      setMyTokens({
        today: data.data?.today?.total || 0,
        total: data.data?.all_time?.total || 0,
      });
    } catch { /* ignore */ }
  }

  async function fetchBudget() {
    try {
      const { data } = await api.get("/stats/tokens/budget");
      setBudget(data.data || { daily_pct: 0, weekly_pct: 0, weekly_cap: 0 });
    } catch { /* ignore */ }
  }

  async function fetchWorkerStats() {
    try {
      const { data } = await api.get("/containers/workers/stats");
      setWorkerStats(data.data?.stats || {});
      // Also fetch history for running workers (refresh every other poll)
      const workers = data.data?.stats || {};
      const now = Date.now();
      for (const wid of Object.keys(workers)) {
        const existing = workerHistory[wid] || [];
        const lastTs = existing.length > 0 ? existing[existing.length - 1].ts * 1000 : 0;
        if (now - lastTs > 20000) {  // refresh every 20s
          try {
            const hRes = await api.get(`/containers/workers/${wid}/stats-history`);
            setWorkerHistory((prev) => ({ ...prev, [wid]: hRes.data.data?.history || [] }));
          } catch { /* ignore */ }
        }
      }
    } catch { /* ignore */ }
  }

  async function fetchWorkers() {
    setLoading(true);
    try {
      const { data } = await api.get("/containers/workers");
      setWorkers(data.data?.workers || []);
      setLastRefresh(new Date().toLocaleTimeString());
      const running = data.data?.workers?.filter((w: Worker) => w.status === "running").length || 0;
      document.title = running > 0 ? `● K-Agent (${running})` : "○ K-Agent";
    } catch {
      // keep existing state on error
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    checkHealth(); fetchWorkers(); fetchMyTokens(); fetchBudget(); checkSetup();
    const interval = setInterval(() => { checkHealth(); fetchWorkers(); fetchWorkerStats(); }, 10000);
    return () => clearInterval(interval);
  }, []);

  const [actingWorker, setActingWorker] = useState<string | null>(null);

  async function handleStart(worker: Worker) {
    setActingWorker(worker.id);
    try {
      await api.post("/containers/start", null, { params: { worker_id: worker.id } });
      message.success("Worker starting...");
      fetchWorkers();
    } catch (e: any) {
      message.error(e.response?.data?.detail || "Failed to start");
    } finally { setActingWorker(null); }
  }

  async function handleStop(worker: Worker) {
    setActingWorker(worker.id);
    try {
      await api.post("/containers/stop", null, { params: { worker_id: worker.id } });
      message.success("Worker stopped");
      fetchWorkers();
    } catch { message.error("Failed to stop"); }
    setActingWorker(null);
  }

  async function handleQuickStart() {
    setQuickStarting(true);
    try {
      const { data: cfg } = await api.get("/users/me/agent-config");
      if (!cfg.data?.auth_token_set) {
        message.warning("Set up your Agent Config with API credentials first.", 5);
        navigate("/agent-config");
        return;
      }
      const { data } = await api.post("/containers/workers", { name: "default" });
      message.success("Worker created! Opening workspace...");
      navigate(`/workers/${data.data.id}/workspace/qa`);
    } catch (e: any) {
      message.error(e.response?.data?.detail || "Failed to create worker");
    } finally { setQuickStarting(false); }
  }

  const runningCount = workers.filter((w) => w.status === "running").length;

  return (
    <>
      {loading && workers.length === 0 && (
        <div style={{ padding: 16 }}>
          <Skeleton active paragraph={{ rows: 6 }} />
        </div>
      )}
      <Spin spinning={loading && workers.length > 0}>
        {health && (
        <div style={{ marginBottom: 16, display: "flex", gap: 12, flexWrap: "wrap" }}>
          <Tag color={health.db === "connected" ? "green" : "red"}>DB: {health.db}</Tag>
          <Tag color="blue">API: {health.api_latency_ms}ms</Tag>
          <Tag>v{health.version}</Tag>
          <Tag color={runningCount > 0 ? "green" : "default"}>
            {runningCount} worker{runningCount !== 1 ? "s" : ""} running
          </Tag>
          {myTokens.today > 0 && (
            <Tag color="purple">
              Tokens: {myTokens.today >= 1000 ? `${(myTokens.today / 1000).toFixed(1)}K` : myTokens.today} today
              {myTokens.total > myTokens.today && ` / ${myTokens.total >= 1000000 ? `${(myTokens.total / 1000000).toFixed(1)}M` : myTokens.total >= 1000 ? `${(myTokens.total / 1000).toFixed(1)}K` : myTokens.total} total`}
            </Tag>
          )}
          {budget.weekly_cap > 0 && (
            <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <Progress
                type="circle"
                percent={Math.min(budget.weekly_pct, 100)}
                size={18}
                strokeColor={budget.weekly_pct > 80 ? "#ff4d4f" : budget.weekly_pct > 50 ? "#faad14" : "#52c41a"}
                format={() => ""}
              />
              <span style={{ fontSize: 11, color: "#999" }}>
                {budget.weekly_pct > 0 ? `${budget.weekly_pct}%` : ""}
              </span>
            </div>
          )}
        </div>
      )}
      {(!setupProgress.config || !setupProgress.worker) && (
        <Card size="small" style={{ marginBottom: 16, background: "#f6ffed" }}
          title={<span style={{ fontSize: 13 }}>Setup Progress</span>}>
          <Space direction="vertical" style={{ width: "100%" }}>
            {[
              { done: setupProgress.config, label: "Agent Config", desc: "Set API credentials", path: "/agent-config" },
              { done: setupProgress.worker, label: "First Worker", desc: "Launch your container", path: "/workers" },
              { done: setupProgress.env, label: "Env Variables", desc: "Optional: set project env vars", path: "/env" },
              { done: setupProgress.skills, label: "Skills", desc: "Optional: add custom skills", path: "/skills" },
            ].map((item) => (
              <div key={item.label} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                <span>{item.done ? "✅" : "⬜"}</span>
                {item.done ? (
                  <span style={{ color: "#52c41a" }}>{item.label} — done</span>
                ) : (
                  <span style={{ color: "#1677ff", cursor: "pointer" }}
                    onClick={() => navigate(item.path)}>{item.label} — {item.desc}</span>
                )}
              </div>
            ))}
          </Space>
        </Card>
      )}
      <Card
        title={
          <Space>
            <span>Workers</span>
            <Tag color={runningCount > 0 ? "green" : "default"}>{runningCount} running</Tag>
          </Space>
        }
        extra={
          <Space size={8}>
            <span style={{ fontSize: 12, color: "#999" }}>
              {lastRefresh && `Updated: ${lastRefresh}`}
            </span>
            <Button size="small" icon={<ReloadOutlined />} onClick={fetchWorkers}>Refresh</Button>
            <Button size="small" icon={<ThunderboltOutlined />} onClick={handleQuickStart}
              loading={quickStarting}
              title="Create a default worker and jump to workspace">Quick Start</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />}
              onClick={() => navigate("/workers")}>
              Manage Workers
            </Button>
          </Space>
        }
      >
        {workers.length === 0 ? (
          <div style={{ textAlign: "center", padding: 40 }}>
            <h3>Welcome to K-Agent</h3>
            <p style={{ color: "#999", marginBottom: 24 }}>
              Get started in 3 steps to use Claude in your browser.
            </p>
            <div style={{ display: "flex", gap: 16, justifyContent: "center", flexWrap: "wrap", marginBottom: 24 }}>
              {[
                { step: 1, title: "Agent Config", desc: "Set API credentials & model", path: "/agent-config", btn: "Configure" },
                { step: 2, title: "Env Vars", desc: "Set environment variables for your project", path: "/env", btn: "Setup Env" },
                { step: 3, title: "Create Worker", desc: "Launch your isolated container", path: "/workers", btn: "Create Worker" },
              ].map((s) => (
                <Card key={s.step} size="small" style={{ width: 200, textAlign: "center" }}>
                  <Tag color="blue" style={{ marginBottom: 8 }}>Step {s.step}</Tag>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>{s.title}</div>
                  <div style={{ fontSize: 11, color: "#999", marginBottom: 12 }}>{s.desc}</div>
                  <Button size="small" type="primary" onClick={() => navigate(s.path)}>{s.btn}</Button>
                </Card>
              ))}
            </div>
            <div style={{ fontSize: 11, color: "#bbb" }}>
              Optional: <a href="/skills">Upload Skills</a> · <a href="/ext">Browse Extensions</a>
            </div>
          </div>
        ) : (
          <Table
            dataSource={workers}
            rowKey="id"
            pagination={false}
            size="small"
            scroll={{ x: 800 }}
            columns={[
              { title: "Name", dataIndex: "name", key: "name",
                render: (n: string, r: Worker) => <span title={r.container_id || ""}>{n}</span> },
              {
                title: "Status", dataIndex: "status", key: "status",
                render: (s: string) => <Tag color={statusColor[s] || "default"}>{s}</Tag>,
              },
              { title: "Port", dataIndex: "port", key: "port", render: (p: number | null) => p || "-", responsive: ["md" as const] },
              {
                title: "Resources", key: "resources", responsive: ["lg" as const],
                render: (_: unknown, r: Worker) => {
                  const s = workerStats[r.id];
                  if (!s || r.status !== "running") return <span style={{ color: "#bbb" }}>-</span>;
                  const history = workerHistory[r.id] || [];
                  const maxCpu = Math.max(...history.map((h) => h.cpu), 1);
                  return (
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ fontSize: 11 }}>CPU {s.cpu_percent}% | Mem {s.mem_usage_mb}MB</span>
                      {history.length > 1 && (
                        <svg width={60} height={16} style={{ flexShrink: 0 }}>
                          {history.map((h, i) => {
                            const barH = Math.max(1, (h.cpu / maxCpu) * 14);
                            return (
                              <rect key={i} x={i * 2} y={16 - barH} width={1.5} height={barH}
                                fill={h.cpu > 80 ? "#ff4d4f" : h.cpu > 50 ? "#faad14" : "#52c41a"}
                                rx={0.5} />
                            );
                          })}
                        </svg>
                      )}
                    </div>
                  );
                },
              },
              {
                title: "Uptime", dataIndex: "uptime", key: "uptime_dash",
                render: (u: string | undefined, r: Worker) => r.status === "running" ? (u || "-") : "-",
              },
              {
                title: "Created", dataIndex: "created_at", key: "created",
                render: (d: string) => d ? new Date(d).toLocaleDateString() : "-",
              },
              {
                title: "Actions", key: "actions",
                render: (_: unknown, record: Worker) => (
                  <Space size="small">
                    {record.status === "running" ? (
                      <>
                        <Button size="small" type="primary" icon={<CommentOutlined />}
                          onClick={() => navigate(`/workers/${record.id}/workspace/qa`)}>
                          QA
                        </Button>
                        <Button size="small" icon={<CodeOutlined />}
                          onClick={() => navigate(`/workers/${record.id}/workspace/terminal`)}>
                          Terminal
                        </Button>
                        <Popconfirm title="Stop this worker?" onConfirm={() => handleStop(record)}>
                          <Button size="small" icon={<PauseCircleOutlined />}
                            loading={actingWorker === record.id}>
                            Stop
                          </Button>
                        </Popconfirm>
                      </>
                    ) : (
                      <Button size="small" icon={<PlayCircleOutlined />}
                        onClick={() => handleStart(record)}
                        loading={actingWorker === record.id}>
                        Start
                      </Button>
                    )}
                  </Space>
                ),
              },
            ]}
          />
        )}
      </Card>
    </Spin>
  </>
  );
}
