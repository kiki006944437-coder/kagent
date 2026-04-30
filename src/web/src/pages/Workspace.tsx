import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Tabs, Tab, Alert, AlertTitle, Button, Stack, Breadcrumbs, Link, Typography, Box } from "@mui/material";
import HomeIcon from "@mui/icons-material/Home";
import CommentIcon from "@mui/icons-material/Comment";
import CodeIcon from "@mui/icons-material/Code";
import DescriptionIcon from "@mui/icons-material/Description";
import { useToast } from "../hooks/useToast";
import QAMode from "../components/QAMode";
import DocumentMode from "../components/DocumentMode";
import MultiTerminal from "../components/MultiTerminal";
import api from "../api/client";

const TAB_MAP: Record<string, string> = { qa: "qa", dev: "document", terminal: "shell" };

function tabToRoute(tab: string): string {
  const r: Record<string, string> = { qa: "qa", document: "dev", shell: "terminal" };
  return r[tab] || "qa";
}

interface WorkerInfo {
  id: string; name: string; status: string;
  port: number | null; container_id: string | null; description?: string | null;
}

export default function WorkspacePage() {
  const { tab, workerId } = useParams();
  const activeKey = TAB_MAP[tab || ""] || localStorage.getItem("workspaceTab") || "qa";
  const [worker, setWorker] = useState<WorkerInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { success, error } = useToast();

  useEffect(() => {
    let initial = true;
    const checkWorker = async () => {
      if (initial) setLoading(true);
      try {
        if (workerId) {
          const { data } = await api.get("/containers/status", { params: { worker_id: workerId } });
          if (data.data) setWorker(data.data);
        } else {
          const { data } = await api.get("/containers/workers");
          const workers = data.data?.workers || [];
          const running = workers.find((w: WorkerInfo) => w.status === "running");
          if (running) {
            setWorker(running);
            navigate(`/workers/${running.id}/workspace/${tabToRoute(activeKey)}`, { replace: true });
          } else { setWorker(null); }
        }
      } catch { setWorker(null); }
      finally { if (initial) setLoading(false); initial = false; }
    };
    checkWorker();
    const interval = setInterval(checkWorker, 15000);
    return () => clearInterval(interval);
  }, [workerId]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      const target = e.target as HTMLElement;
      if (target?.closest(".xterm") || target?.closest("input, textarea, [contenteditable]")) return;
      const map: Record<string, string> = { "1": "qa", "2": "dev", "3": "terminal" };
      const t = map[e.key];
      if (t) {
        e.preventDefault();
        const base = workerId ? `/workers/${workerId}/workspace` : "/workspace";
        navigate(`${base}/${t}`, { replace: true });
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [navigate, workerId]);

  if (loading) return null;

  if (!worker || worker.status !== "running") {
    return (
      <Alert severity="warning">
        <AlertTitle>No Running Worker</AlertTitle>
        <Typography variant="body2" sx={{ mb: 1 }}>Create or start a worker before using the Workspace.</Typography>
        <Stack direction="row" spacing={1}>
          <Button variant="contained" onClick={async () => {
            if (workerId) {
              try {
                await api.post("/containers/start", null, { params: { worker_id: workerId } });
                success("Worker starting...");
                window.location.reload();
              } catch (e: any) { error(e.response?.data?.detail || "Failed to start"); }
            }
          }}>Start Worker</Button>
          <Button onClick={() => navigate("/workers")}>Go to Workers</Button>
          <Button variant="contained" onClick={async () => {
            try {
              const { data } = await api.post("/containers/workers", { name: "default" });
              success("Worker created! Refreshing...");
              navigate(`/workers/${data.data.id}/workspace/qa`);
            } catch (e: any) { error(e.response?.data?.detail || "Failed"); }
          }}>Quick Create Worker</Button>
        </Stack>
      </Alert>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "calc(100vh - 110px)" }}>
      <Box sx={{ px: 2, py: 0.5, borderBottom: 1, borderColor: "divider", flexShrink: 0 }}>
        <Breadcrumbs sx={{ fontSize: 12 }}>
          <Link href="/" underline="hover" color="inherit"><HomeIcon fontSize="inherit" sx={{ mr: 0.5 }} />Home</Link>
          <Link href="/workers" underline="hover" color="inherit">Workers</Link>
          <Typography variant="caption">{worker.name}</Typography>
        </Breadcrumbs>
      </Box>
      <Box sx={{ display: "flex", gap: 2, alignItems: "center", px: 2, py: 0.5, fontSize: 12, color: "text.disabled", borderBottom: 1, borderColor: "divider", flexShrink: 0 }}>
        {worker.description && <Typography variant="caption" color="text.secondary">{worker.description}</Typography>}
        {worker.port && <Typography variant="caption">Port: {worker.port}</Typography>}
        <Typography variant="caption">Dir: /work</Typography>
        <Typography variant="caption" sx={{ ml: "auto" }} color="text.disabled">Ctrl+1/2/3 switch tabs</Typography>
      </Box>
      <Tabs
        value={activeKey}
        onChange={(_, key) => {
          localStorage.setItem("workspaceTab", key);
          const base = workerId ? `/workers/${workerId}/workspace` : "/workspace";
          navigate(`${base}/${tabToRoute(key)}`, { replace: true });
        }}
        sx={{ flexShrink: 0, "& .MuiTabs-flexContainer": { borderBottom: 1, borderColor: "divider" } }}
      >
        <Tab value="qa" label={<><CommentIcon fontSize="small" sx={{ mr: 0.5 }} />Q&A</>} />
        <Tab value="document" label={<><DescriptionIcon fontSize="small" sx={{ mr: 0.5 }} />Dev Mode</>} />
        <Tab value="shell" label={<><CodeIcon fontSize="small" sx={{ mr: 0.5 }} />Terminal</>} />
      </Tabs>
      <Box sx={{ flex: 1, overflow: "hidden", minHeight: 0 }}>
        {activeKey === "qa" && <QAMode workerId={worker.id} />}
        {activeKey === "document" && <DocumentMode workerId={worker.id} />}
        {activeKey === "shell" && <MultiTerminal workerId={worker.id} />}
      </Box>
    </Box>
  );
}
