import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Table, TableBody, TableRow, TableCell, TableContainer, Paper, TableHead, Chip, Stack, Dialog, DialogTitle, DialogContent, DialogActions, TextField, Select, MenuItem, FormControl, InputLabel, Checkbox, FormControlLabel, Typography, Box, IconButton, Menu, Tooltip } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import PauseIcon from "@mui/icons-material/Pause";
import ApiIcon from "@mui/icons-material/Api";
import DeleteIcon from "@mui/icons-material/Delete";
import RefreshIcon from "@mui/icons-material/Refresh";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DownloadIcon from "@mui/icons-material/Download";
import InputIcon from "@mui/icons-material/Input";
import LinkIcon from "@mui/icons-material/Link";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import EditIcon from "@mui/icons-material/Edit";
import SaveIcon from "@mui/icons-material/Save";
import DescriptionIcon from "@mui/icons-material/Description";
import CodeIcon from "@mui/icons-material/Code";
import { useToast } from "../hooks/useToast";
import api from "../api/client";

interface Worker {
  id: string; name: string; status: string; container_id: string | null;
  port: number | null; image_tag?: string; description?: string | null;
  created_at: string | null; uptime?: string; last_active?: string;
  schedule_enabled?: boolean; schedule_start?: string; schedule_stop?: string; schedule_days?: string;
}
interface AgentConfig { id: string; name: string; driver: string; model: string; }
interface EnvGroup { id: string; name: string; description: string | null; }

const statusColor: Record<string, "success" | "error" | "warning" | "primary" | "default"> = {
  running: "success", stopped: "error", error: "warning", creating: "primary",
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
  const [schedStart, setSchedStart] = useState("");
  const [schedStop, setSchedStop] = useState("");
  const [schedDays, setSchedDays] = useState("0,1,2,3,4");
  const [promptOpen, setPromptOpen] = useState(false);
  const [promptTitle, setPromptTitle] = useState("");
  const [promptValue, setPromptValue] = useState("");
  const [promptAction, setPromptAction] = useState<(() => void) | null>(null);
  const [logsLoading, setLogsLoading] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<{ el: HTMLElement; worker: Worker } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string[] | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { success, error } = useToast();

  async function fetchAll() {
    setLoading(true);
    try {
      const [wRes, cRes, eRes, sRes, rRes] = await Promise.all([
        api.get("/containers/workers"), api.get("/users/me/agent-configs"),
        api.get("/env/groups"), api.get("/skills/groups"), api.get("/repo/list"),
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
        name: newName, agent_config_id: selectedConfig, env_group: selectedEnv,
        skill_group: selectedSkills, repo_ids: selectedRepos,
      });
      success("Worker created"); setOpen(false); setNewName("default");
      setSelectedConfig("default"); setSelectedEnv("default"); fetchAll();
    } catch (e: any) { error(e.response?.data?.detail || "Failed to create worker"); }
  }

  async function handleStart(w: Worker) {
    try { await api.post("/containers/start", null, { params: { worker_id: w.id } }); success("Worker starting..."); fetchAll(); }
    catch { error("Failed to start"); }
  }
  async function handleStop(w: Worker) {
    try { await api.post("/containers/stop", null, { params: { worker_id: w.id } }); success("Worker stopped"); fetchAll(); }
    catch { error("Failed to stop"); }
  }
  async function handleDelete(id: string) {
    try { await api.delete(`/containers/workers/${id}`); success("Deleted"); fetchAll(); }
    catch { error("Failed to delete"); }
  }
  async function handleBulk(op: string) {
    try {
      await api.post(`/containers/bulk/${op}`, { worker_ids: selectedRowKeys });
      success(op.charAt(0).toUpperCase() + op.slice(1) + "d");
      setSelectedRowKeys([]); fetchAll();
    } catch { error("Failed"); }
  }

  function openPrompt(title: string, value: string, action: () => void) {
    setPromptTitle(title); setPromptValue(value); setPromptOpen(true); setPromptAction(() => action);
  }

  function handleClone(worker: Worker) {
    openPrompt("Clone Worker", `${worker.name}-clone`, async () => {
      try {
        await api.post("/containers/workers", {
          name: promptValue || `${worker.name}-clone`, agent_config_id: selectedConfig,
          env_group: selectedEnv, skill_group: selectedSkills, repo_ids: selectedRepos,
        });
        success("Worker created"); fetchAll();
      } catch (e: any) { error(e.response?.data?.detail || "Failed"); }
    });
  }

  async function handleExport(worker: Worker) {
    try {
      const { data } = await api.get(`/containers/workers/${worker.id}/export`);
      const blob = new Blob([JSON.stringify(data.data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = `worker-${worker.name}.json`;
      a.click(); URL.revokeObjectURL(url); success("Config exported");
    } catch { error("Export failed"); }
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return;
    try {
      const text = await file.text();
      const template = JSON.parse(text);
      await api.post("/containers/workers", { name: template.template?.name || "imported" });
      success("Worker created from template"); fetchAll();
    } catch { error("Invalid template file"); }
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleShowLogs(worker: Worker) {
    setLogsWorker(worker.name); setLogsContent(""); setLogsOpen(true); setLogsLoading(true);
    try {
      const { data } = await api.get("/containers/logs", { params: { worker_id: worker.id, lines: 200 } });
      setLogsContent(data.data?.logs || "(no logs)");
    } catch { setLogsContent("Failed to fetch logs"); }
    finally { setLogsLoading(false); }
  }

  async function handleSaveSchedule() {
    if (!scheduleWorker) return;
    try {
      await api.put(`/containers/workers/${scheduleWorker.id}/schedule`, {
        enabled: schedEnabled, start_time: schedStart || null,
        stop_time: schedStop || null, days: schedDays,
      });
      success("Schedule saved"); setScheduleOpen(false); fetchAll();
    } catch { error("Failed to save schedule"); }
  }

  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ mb: 2 }} flexWrap="wrap">
        <input type="file" ref={fileInputRef} hidden accept=".json" onChange={handleImportFile} />
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpen(true)}>Create Worker</Button>
        <Button startIcon={<InputIcon />} onClick={() => fileInputRef.current?.click()}>Import</Button>
        <Button startIcon={<RefreshIcon />} loading={loading} onClick={fetchAll}>Refresh</Button>
        {selectedRowKeys.length > 0 && (
          <Stack direction="row" spacing={0.5}>
            <Button size="small" startIcon={<PlayArrowIcon />} color="success"
              onClick={() => handleBulk("start")}>Start ({selectedRowKeys.length})</Button>
            <Button size="small" startIcon={<PauseIcon />} color="warning"
              onClick={() => handleBulk("stop")}>Stop ({selectedRowKeys.length})</Button>
            <Button size="small" startIcon={<DeleteIcon />} color="error"
              onClick={() => setConfirmDelete(selectedRowKeys)}>Delete ({selectedRowKeys.length})</Button>
          </Stack>
        )}
      </Stack>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small" sx={{ minWidth: 900 }}>
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox indeterminate={selectedRowKeys.length > 0 && selectedRowKeys.length < workers.length}
                  checked={selectedRowKeys.length === workers.length && workers.length > 0}
                  onChange={(e) => setSelectedRowKeys(e.target.checked ? workers.map(w => w.id) : [])} />
              </TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Container</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Port</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Uptime</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Last Active</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Created</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {workers.map((w) => (
              <TableRow key={w.id} selected={selectedRowKeys.includes(w.id)}>
                <TableCell padding="checkbox">
                  <Checkbox checked={selectedRowKeys.includes(w.id)}
                    onChange={() => setSelectedRowKeys(prev => prev.includes(w.id) ? prev.filter(k => k !== w.id) : [...prev, w.id])} />
                </TableCell>
                <TableCell>
                  <Box>
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      {w.name}
                      {w.created_at && (Date.now() - new Date(w.created_at).getTime()) < 3600000 && (
                        <Chip label="NEW" color="primary" size="small" sx={{ fontSize: 10 }} />
                      )}
                    </Stack>
                    {w.description && <Typography variant="caption" color="text.disabled">{w.description}</Typography>}
                  </Box>
                </TableCell>
                <TableCell>
                  <Tooltip title={w.uptime ? `Running since ${w.uptime}` : (w.last_active ? `Last active: ${new Date(w.last_active).toLocaleString()}` : "")}>
                    <Chip label={w.status} color={statusColor[w.status] || "default"} size="small" />
                  </Tooltip>
                </TableCell>
                <TableCell>{w.container_id ? <code style={{ fontSize: 10 }}>{w.container_id.slice(0, 12)}</code> : "-"}</TableCell>
                <TableCell>{w.port || "-"}</TableCell>
                <TableCell>{w.uptime || "-"}</TableCell>
                <TableCell>{w.last_active ? new Date(w.last_active).toLocaleString() : "-"}</TableCell>
                <TableCell><span title={w.created_at ? new Date(w.created_at).toLocaleString() : ""}>{relativeTime(w.created_at)}</span></TableCell>
                <TableCell>
                  <Stack direction="row" gap={0.5}>
                    {w.status === "running" ? (
                      <Stack direction="row" gap={0.5}>
                        <Button size="small" variant="contained" startIcon={<ApiIcon />}
                          onClick={() => navigate(`/workers/${w.id}/workspace/qa`)}>QA</Button>
                        <Button size="small" startIcon={<CodeIcon />}
                          onClick={() => navigate(`/workers/${w.id}/workspace/terminal`)}>Term</Button>
                        <Button size="small" color="warning" startIcon={<PauseIcon />} onClick={() => handleStop(w)} />
                      </Stack>
                    ) : (
                      <Button size="small" startIcon={<PlayArrowIcon />} onClick={() => handleStart(w)}>Start</Button>
                    )}
                    <IconButton size="small" onClick={(e) => setMenuAnchor({ el: e.currentTarget, worker: w })}><MoreVertIcon fontSize="small" /></IconButton>
                    <IconButton size="small" color="error" onClick={() => { setConfirmDelete([w.id]); }}><DeleteIcon fontSize="small" /></IconButton>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Worker actions menu */}
      <Menu anchorEl={menuAnchor?.el} open={!!menuAnchor} onClose={() => setMenuAnchor(null)}>
        <MenuItem onClick={() => {
          const worker = menuAnchor!.worker;
          openPrompt("Rename Worker", worker.name, async () => {
            try { await api.put(`/containers/workers/${worker.id}/rename`, { name: promptValue }); success("Renamed"); fetchAll(); }
            catch { error("Rename failed"); }
          });
          setMenuAnchor(null);
        }}><EditIcon fontSize="small" sx={{ mr: 1 }} />Rename</MenuItem>
        <MenuItem onClick={() => {
          const worker = menuAnchor!.worker;
          openPrompt("Description", worker.description || "", async () => {
            try {
              await api.put(`/containers/workers/${worker.id}/rename`, { name: worker.name, description: promptValue });
              success("Description updated"); fetchAll();
            } catch { error("Failed"); }
          });
          setMenuAnchor(null);
        }}><EditIcon fontSize="small" sx={{ mr: 1 }} />Set Description</MenuItem>
        <MenuItem onClick={() => {
          const worker = menuAnchor!.worker;
          openPrompt("Template Name", worker.name, async () => {
            if (!promptValue) return;
            try { await api.post("/containers/templates", { worker_id: worker.id, name: promptValue }); success("Template saved"); }
            catch { error("Failed to save template"); }
          });
          setMenuAnchor(null);
        }}><SaveIcon fontSize="small" sx={{ mr: 1 }} />Save as Template</MenuItem>
        <MenuItem onClick={() => { handleClone(menuAnchor!.worker); setMenuAnchor(null); }}><ContentCopyIcon fontSize="small" sx={{ mr: 1 }} />Clone</MenuItem>
        <MenuItem onClick={() => { handleExport(menuAnchor!.worker); setMenuAnchor(null); }}><DownloadIcon fontSize="small" sx={{ mr: 1 }} />Export JSON</MenuItem>
        <MenuItem onClick={() => { handleShowLogs(menuAnchor!.worker); setMenuAnchor(null); }}><DescriptionIcon fontSize="small" sx={{ mr: 1 }} />View Logs</MenuItem>
        <MenuItem onClick={() => {
          const w = menuAnchor!.worker;
          setScheduleWorker(w); setSchedEnabled(!!(w as any).schedule_enabled);
          setSchedStart((w as any).schedule_start || ""); setSchedStop((w as any).schedule_stop || "");
          setSchedDays((w as any).schedule_days || "0,1,2,3,4"); setScheduleOpen(true);
          setMenuAnchor(null);
        }}><EditIcon fontSize="small" sx={{ mr: 1 }} />Schedule</MenuItem>
        <MenuItem onClick={() => {
          const w = menuAnchor!.worker;
          navigator.clipboard.writeText(`${window.location.origin}/workers/${w.id}/workspace/qa`);
          success("URL copied"); setMenuAnchor(null);
        }}><LinkIcon fontSize="small" sx={{ mr: 1 }} />Copy URL</MenuItem>
      </Menu>

      {/* Dialogs */}
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create Worker</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Worker Name" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="default" size="small" fullWidth />
            <FormControl size="small" fullWidth><InputLabel>Agent Config</InputLabel>
              <Select value={selectedConfig} label="Agent Config" onChange={(e) => setSelectedConfig(e.target.value)}>
                {configs.map((c) => <MenuItem key={c.name} value={c.name}>{c.name} ({c.driver}/{c.model})</MenuItem>)}
              </Select></FormControl>
            <FormControl size="small" fullWidth><InputLabel>Env Group</InputLabel>
              <Select value={selectedEnv} label="Env Group" onChange={(e) => setSelectedEnv(e.target.value)}>
                {envGroups.map((g) => <MenuItem key={g.name} value={g.name}>{g.name}{g.description ? ` — ${g.description}` : ""}</MenuItem>)}
              </Select></FormControl>
            <FormControl size="small" fullWidth><InputLabel>Skills Group</InputLabel>
              <Select value={selectedSkills} label="Skills Group" onChange={(e) => setSelectedSkills(e.target.value)}>
                {skillGroups.map((g) => <MenuItem key={g.name} value={g.name}>{g.name} ({g.skill_ids?.length || 0} skills)</MenuItem>)}
              </Select></FormControl>
            <FormControl size="small" fullWidth><InputLabel>Repos</InputLabel>
              <Select multiple value={selectedRepos} label="Repos" onChange={(e) => setSelectedRepos(e.target.value as string[])}>
                {repos.filter(r => r.status === "ok" || r.status === "readonly").map((r) => (
                  <MenuItem key={r.id} value={r.id}>{r.name} ({r.status})</MenuItem>
                ))}
              </Select></FormControl>
            <Typography variant="caption" color="text.disabled">Each worker is an isolated container. Config, env, skills are injected at startup. Repos are cloned to /work/.</Typography>
          </Stack>
        </DialogContent>
        <DialogActions><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="contained" onClick={handleCreate}>Create</Button></DialogActions>
      </Dialog>

      <Dialog open={scheduleOpen} onClose={() => setScheduleOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Schedule: {scheduleWorker?.name || ""}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <FormControlLabel control={<Checkbox checked={schedEnabled} onChange={(e) => setSchedEnabled(e.target.checked)} />} label="Enable Schedule" />
            {schedEnabled && <Stack spacing={2}>
              <TextField label="Start Time" placeholder="09:00 (HH:MM)" value={schedStart} onChange={(e) => setSchedStart(e.target.value)} size="small" fullWidth />
              <TextField label="Stop Time" placeholder="18:00 (HH:MM)" value={schedStop} onChange={(e) => setSchedStop(e.target.value)} size="small" fullWidth />
              <TextField label="Days" placeholder="0,1,2,3,4 (Mon-Fri)" value={schedDays} onChange={(e) => setSchedDays(e.target.value)} size="small" fullWidth helperText="0=Mon 1=Tue 2=Wed 3=Thu 4=Fri 5=Sat 6=Sun" />
            </Stack>}
          </Stack>
        </DialogContent>
        <DialogActions><Button onClick={() => setScheduleOpen(false)}>Cancel</Button><Button variant="contained" onClick={handleSaveSchedule}>Save</Button></DialogActions>
      </Dialog>

      <Dialog open={logsOpen} onClose={() => setLogsOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Logs: {logsWorker}</DialogTitle>
        <DialogContent>
          <Box component="pre" sx={{ maxHeight: "60vh", overflow: "auto", fontSize: 11, bgcolor: "#1e1e1e", color: "#d4d4d4", p: 1.5, borderRadius: 1, whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
            {logsLoading ? "Loading..." : logsContent}
          </Box>
        </DialogContent>
      </Dialog>

      <Dialog open={promptOpen} onClose={() => setPromptOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{promptTitle}</DialogTitle>
        <DialogContent>
          <TextField fullWidth autoFocus value={promptValue} onChange={(e) => setPromptValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { promptAction?.(); setPromptOpen(false); } }} size="small" />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPromptOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => { promptAction?.(); setPromptOpen(false); }}>OK</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!confirmDelete} onClose={() => setConfirmDelete(null)}>
        <DialogTitle>Delete {(confirmDelete?.length || 0)} worker(s)?</DialogTitle>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(null)}>Cancel</Button>
          <Button color="error" onClick={async () => {
            if (!confirmDelete) return;
            for (const id of confirmDelete) await handleDelete(id);
            setConfirmDelete(null);
          }}>Delete</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

