import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, Button, Table, TableBody, TableRow, TableCell, TableContainer, Paper, TableHead, Chip, Stack, Typography, Box, Skeleton } from "@mui/material";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import RefreshIcon from "@mui/icons-material/Refresh";
import AddIcon from "@mui/icons-material/Add";
import BoltIcon from "@mui/icons-material/Bolt";
import CodeIcon from "@mui/icons-material/Code";
import CommentIcon from "@mui/icons-material/Comment";
import { useToast } from "../hooks/useToast";
import api from "../api/client";

interface Worker {
  id: string; name: string; status: string; container_id: string | null;
  port: number | null; image_tag?: string; created_at: string | null; uptime?: string;
}

const statusColor: Record<string, "success" | "error" | "warning" | "primary" | "default"> = {
  running: "success", stopped: "error", error: "warning", creating: "primary",
};

export default function DashboardPage() {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState("");
  const [health, setHealth] = useState<{ db: string; version: string; api_latency_ms: number } | null>(null);
  const [myTokens, setMyTokens] = useState({ today: 0, total: 0 });
  const [budget, setBudget] = useState({ daily_pct: 0, weekly_pct: 0, weekly_cap: 0 });
  const [workerStats, setWorkerStats] = useState<Record<string, { cpu_percent: number; mem_usage_mb: number }>>({});
  const [workerHistory, setWorkerHistory] = useState<Record<string, { ts: number; cpu: number; mem: number }[]>>({});
  const [quickStarting, setQuickStarting] = useState(false);
  const [setupProgress, setSetupProgress] = useState({ config: false, env: false, skills: false, worker: false });
  const [actingWorker, setActingWorker] = useState<string | null>(null);
  const navigate = useNavigate();
  const { success, error } = useToast();

  async function checkSetup() {
    try {
      const [cfgRes, envRes, skillRes, workerRes] = await Promise.all([
        api.get("/users/me/agent-config"), api.get("/env/groups"),
        api.get("/skills/groups"), api.get("/containers/workers"),
      ]);
      const cfg = cfgRes.data?.data;
      const envGroups = envRes.data?.data?.groups || [];
      const skillGroups = skillRes.data?.data?.groups || [];
      const wks = workerRes.data?.data?.workers || [];
      setSetupProgress({
        config: !!(cfg?.auth_token_set),
        env: envGroups.some((g: { name: string; vars?: Record<string,string> }) => g.name !== "default" || Object.keys(g.vars || {}).length > 0),
        skills: skillGroups.some((g: { skill_ids?: string[] }) => (g.skill_ids || []).length > 0),
        worker: wks.length > 0,
      });
    } catch { /* ignore */ }
  }

  async function checkHealth() {
    const start = Date.now();
    try { const { data } = await api.get("/health"); setHealth({ ...data, api_latency_ms: Date.now() - start }); }
    catch { setHealth(null); }
  }

  async function fetchMyTokens() {
    try { const { data } = await api.get("/stats/tokens/summary"); setMyTokens({ today: data.data?.today?.total || 0, total: data.data?.all_time?.total || 0 }); }
    catch { /* ignore */ }
  }

  async function fetchBudget() {
    try { const { data } = await api.get("/stats/tokens/budget"); setBudget(data.data || { daily_pct: 0, weekly_pct: 0, weekly_cap: 0 }); }
    catch { /* ignore */ }
  }

  async function fetchWorkers() {
    setLoading(true);
    try {
      const { data } = await api.get("/containers/workers");
      setWorkers(data.data?.workers || []);
      setLastRefresh(new Date().toLocaleTimeString());
    } catch { /* keep existing */ }
    finally { setLoading(false); }
  }

  async function fetchWorkerStats() {
    try {
      const { data } = await api.get("/containers/workers/stats");
      setWorkerStats(data.data?.stats || {});
      const stats = data.data?.stats || {};
      const now = Date.now();
      for (const wid of Object.keys(stats)) {
        const existing = workerHistory[wid] || [];
        const lastTs = existing.length > 0 ? existing[existing.length - 1].ts * 1000 : 0;
        if (now - lastTs > 20000) {
          try {
            const hRes = await api.get(`/containers/workers/${wid}/stats-history`);
            setWorkerHistory((prev) => ({ ...prev, [wid]: hRes.data.data?.history || [] }));
          } catch { /* ignore */ }
        }
      }
    } catch { /* ignore */ }
  }

  useEffect(() => {
    checkHealth(); fetchWorkers(); fetchMyTokens(); fetchBudget(); checkSetup();
    const interval = setInterval(() => { checkHealth(); fetchWorkers(); fetchWorkerStats(); }, 10000);
    return () => clearInterval(interval);
  }, []);

  async function handleStart(worker: Worker) {
    setActingWorker(worker.id);
    try { await api.post("/containers/start", null, { params: { worker_id: worker.id } }); success("Worker starting..."); fetchWorkers(); }
    catch (e: any) { error(e.response?.data?.detail || "Failed to start"); }
    finally { setActingWorker(null); }
  }

  async function handleStop(worker: Worker) {
    setActingWorker(worker.id);
    try { await api.post("/containers/stop", null, { params: { worker_id: worker.id } }); success("Worker stopped"); fetchWorkers(); }
    catch { error("Failed to stop"); }
    setActingWorker(null);
  }

  async function handleQuickStart() {
    setQuickStarting(true);
    try {
      const { data: cfg } = await api.get("/users/me/agent-config");
      if (!cfg.data?.auth_token_set) { success("Set up your Agent Config with API credentials first."); navigate("/agent-config"); return; }
      const { data } = await api.post("/containers/workers", { name: "default" });
      success("Worker created! Opening workspace...");
      navigate(`/workers/${data.data.id}/workspace/qa`);
    } catch (e: any) { error(e.response?.data?.detail || "Failed to create worker"); }
    finally { setQuickStarting(false); }
  }

  const runningCount = workers.filter((w) => w.status === "running").length;

  const fmt = (n: number) => n >= 1000000 ? `${(n/1000000).toFixed(1)}M` : n >= 1000 ? `${(n/1000).toFixed(1)}K` : String(n);

  return (
    <Box>
      {loading && workers.length === 0 && <Skeleton variant="rectangular" height={200} sx={{ mb: 2 }} />}
      {health && (
        <Stack direction="row" spacing={1} sx={{ mb: 2 }} flexWrap="wrap">
          <Chip label={`DB: ${health.db}`} color={health.db === "connected" ? "success" : "error"} size="small" />
          <Chip label={`API: ${health.api_latency_ms}ms`} color="primary" size="small" />
          <Chip label={`v${health.version}`} size="small" />
          <Chip label={`${runningCount} worker${runningCount !== 1 ? "s" : ""} running`} color={runningCount > 0 ? "success" : "default"} size="small" />
          {myTokens.today > 0 && <Chip label={`Tokens: ${fmt(myTokens.today)} today`} color="secondary" size="small" />}
          {budget.weekly_cap > 0 && (
            <Chip label={`${budget.weekly_pct}% weekly cap`} color={budget.weekly_pct > 80 ? "error" : budget.weekly_pct > 50 ? "warning" : "success"} size="small" />
          )}
        </Stack>
      )}

      {runningCount > 0 && Object.keys(workerStats).length > 0 && (
        <Stack direction="row" spacing={1} sx={{ mb: 2 }} flexWrap="wrap">
          <Chip label={`CPU: ${Object.values(workerStats).reduce((s, w) => s + w.cpu_percent, 0).toFixed(0)}%`} color="success" size="small" variant="outlined" />
          <Chip label={`Mem: ${Object.values(workerStats).reduce((s, w) => s + w.mem_usage_mb, 0).toFixed(0)} MB`} color="primary" size="small" variant="outlined" />
        </Stack>
      )}
      {(!setupProgress.config || !setupProgress.worker) && (
        <Card sx={{ mb: 2, bgcolor: "#f6ffed" }}>
          <CardContent>
            <Typography variant="subtitle2">Setup Progress</Typography>
            {[
              { done: setupProgress.config, label: "Agent Config", path: "/agent-config" },
              { done: setupProgress.worker, label: "First Worker", path: "/workers" },
              { done: setupProgress.env, label: "Env Variables", path: "/env" },
              { done: setupProgress.skills, label: "Skills", path: "/skills" },
            ].map((item) => (
              <Box key={item.label} sx={{ display: "flex", alignItems: "center", gap: 1, fontSize: 13, mt: 0.5 }}>
                <span>{item.done ? "✅" : "⬜"}</span>
                {item.done ? (
                  <Typography variant="body2" color="success.main">{item.label} — done</Typography>
                ) : (
                  <Typography variant="body2" color="primary" sx={{ cursor: "pointer" }}
                    onClick={() => navigate(item.path)}>{item.label} — {item.path}</Typography>
                )}
              </Box>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography variant="h6">Workers</Typography>
              <Chip label={`${runningCount} running`} color={runningCount > 0 ? "success" : "default"} size="small" />
            </Stack>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography variant="caption" color="text.disabled">{lastRefresh && `Updated: ${lastRefresh}`}</Typography>
              <Button size="small" startIcon={<RefreshIcon />} onClick={fetchWorkers}>Refresh</Button>
              <Button size="small" startIcon={<BoltIcon />} onClick={handleQuickStart} loading={quickStarting}>Quick Start</Button>
              <Button size="small" variant="contained" startIcon={<AddIcon />} onClick={() => navigate("/workers")}>Manage Workers</Button>
            </Stack>
          </Stack>

          {workers.length === 0 ? (
            <Box sx={{ textAlign: "center", py: 5 }}>
              <Typography variant="h5">Welcome to K-Agent</Typography>
              <Typography variant="body2" color="text.disabled" sx={{ mt: 1, mb: 3 }}>
                Get started in 3 steps to use Claude in your browser.
              </Typography>
              <Stack direction="row" spacing={2} justifyContent="center" flexWrap="wrap" sx={{ mb: 3 }}>
                {[
                  { step: 1, title: "Agent Config", desc: "Set API credentials & model", path: "/agent-config", btn: "Configure" },
                  { step: 2, title: "Env Vars", desc: "Set environment variables", path: "/env", btn: "Setup Env" },
                  { step: 3, title: "Create Worker", desc: "Launch your container", path: "/workers", btn: "Create Worker" },
                ].map((s) => (
                  <Card key={s.step} sx={{ width: 200, textAlign: "center" }}>
                    <CardContent>
                      <Chip label={`Step ${s.step}`} color="primary" size="small" sx={{ mb: 1 }} />
                      <Typography variant="subtitle2">{s.title}</Typography>
                      <Typography variant="caption" color="text.disabled" display="block" sx={{ mb: 1.5 }}>{s.desc}</Typography>
                      <Button size="small" variant="contained" onClick={() => navigate(s.path)}>{s.btn}</Button>
                    </CardContent>
                  </Card>
                ))}
              </Stack>
            </Box>
          ) : (
            <TableContainer component={Paper} variant="outlined">
              <Table size="small" sx={{ minWidth: 800 }}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Port</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Resources</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Uptime</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Created</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {workers.map((w) => {
                    const s = workerStats[w.id];
                    const history = workerHistory[w.id] || [];
                    const maxCpu = Math.max(...history.map((h) => h.cpu), 1);
                    return (
                      <TableRow key={w.id}>
                        <TableCell><span title={w.container_id || ""}>{w.name}</span></TableCell>
                        <TableCell><Chip label={w.status} color={statusColor[w.status] || "default"} size="small" /></TableCell>
                        <TableCell>{w.port || "-"}</TableCell>
                        <TableCell>
                          {!s || w.status !== "running" ? (
                            <Typography variant="caption" color="text.disabled">-</Typography>
                          ) : (
                            <Stack direction="row" spacing={1} alignItems="center">
                              <Typography variant="caption">CPU {s.cpu_percent}% | Mem {s.mem_usage_mb}MB</Typography>
                              {history.length > 1 && (
                                <svg width={60} height={16} style={{ flexShrink: 0 }}>
                                  {history.map((h, i) => {
                                    const barH = Math.max(1, (h.cpu / maxCpu) * 14);
                                    return <rect key={i} x={i * 2} y={16 - barH} width={1.5} height={barH}
                                      fill={h.cpu > 80 ? "#ff4d4f" : h.cpu > 50 ? "#faad14" : "#52c41a"} rx={0.5} />;
                                  })}
                                </svg>
                              )}
                            </Stack>
                          )}
                        </TableCell>
                        <TableCell>{w.status === "running" ? (w.uptime || "-") : "-"}</TableCell>
                        <TableCell>{w.created_at ? new Date(w.created_at).toLocaleDateString() : "-"}</TableCell>
                        <TableCell>
                          <Stack direction="row" gap={0.5}>
                            {w.status === "running" ? (<>
                              <Button size="small" variant="contained" startIcon={<CommentIcon />}
                                onClick={() => navigate(`/workers/${w.id}/workspace/qa`)}>QA</Button>
                              <Button size="small" startIcon={<CodeIcon />}
                                onClick={() => navigate(`/workers/${w.id}/workspace/terminal`)}>Term</Button>
                              <Button size="small" color="warning" startIcon={<PauseIcon />}
                                loading={actingWorker === w.id} onClick={() => handleStop(w)}>Stop</Button>
                            </>) : (
                              <Button size="small" startIcon={<PlayArrowIcon />}
                                onClick={() => handleStart(w)} loading={actingWorker === w.id}>Start</Button>
                            )}
                          </Stack>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
