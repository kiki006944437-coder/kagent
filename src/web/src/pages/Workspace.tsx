import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Tabs, Alert, Button, Space, message, Breadcrumb } from "antd";
import { FileTextOutlined, CodeOutlined, CommentOutlined, HomeOutlined } from "@ant-design/icons";
import QAMode from "../components/QAMode";
import DocumentMode from "../components/DocumentMode";
import MultiTerminal from "../components/MultiTerminal";
import api from "../api/client";

const TAB_MAP: Record<string, string> = {
  qa: "qa",
  dev: "document",
  terminal: "shell",
};

function tabToRoute(tab: string): string {
  const r: Record<string, string> = { qa: "qa", document: "dev", shell: "terminal" };
  return r[tab] || "qa";
}

interface WorkerInfo {
  id: string;
  name: string;
  status: string;
  port: number | null;
  container_id: string | null;
  description?: string | null;
}

export default function WorkspacePage() {
  const { tab, workerId } = useParams();
  const activeKey = TAB_MAP[tab || ""] || localStorage.getItem("workspaceTab") || "qa";
  const [worker, setWorker] = useState<WorkerInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const checkWorker = async () => {
      setLoading(true);
      try {
        // If we have a workerId, check that specific worker
        if (workerId) {
          const { data } = await api.get("/containers/status", {
            params: { worker_id: workerId },
          });
          if (data.data) setWorker(data.data);
        } else {
          // Auto-select first running worker
          const { data } = await api.get("/containers/workers");
          const workers = data.data?.workers || [];
          const running = workers.find((w: WorkerInfo) => w.status === "running");
          if (running) {
            setWorker(running);
            // Redirect to canonical URL
            navigate(`/workers/${running.id}/workspace/${tabToRoute(activeKey)}`, { replace: true });
          } else {
            setWorker(null);
          }
        }
      } catch {
        setWorker(null);
      } finally {
        setLoading(false);
      }
    };
    checkWorker();
    const interval = setInterval(checkWorker, 15000);
    return () => clearInterval(interval);
  }, [workerId]);

  // Keyboard shortcuts: Ctrl+1/2/3 for QA/Dev/Terminal
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      // Don't intercept when focus is in terminal or text input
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
      <Alert
        type="warning" showIcon
        message="No Running Worker"
        description={
          <Space direction="vertical" style={{ marginTop: 8 }}>
            <span>Create or start a worker before using the Workspace.</span>
            <Space>
              <Button type="primary" onClick={async () => {
                if (workerId) {
                  try {
                    await api.post("/containers/start", null, { params: { worker_id: workerId } });
                    message.success("Worker starting...");
                    window.location.reload();
                  } catch (e: any) {
                    message.error(e.response?.data?.detail || "Failed to start");
                  }
                }
              }}>Start Worker</Button>
              <Button onClick={() => navigate("/workers")}>Go to Workers</Button>
              <Button type="primary" onClick={async () => {
                try {
                  const { data } = await api.post("/containers/workers", { name: "default" });
                  message.success("Worker created! Refreshing...");
                  navigate(`/workers/${data.data.id}/workspace/qa`);
                } catch (e: any) { message.error(e.response?.data?.detail || "Failed"); }
              }}>Quick Create Worker</Button>
            </Space>
          </Space>
        }
      />
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 110px)" }}>
      <Breadcrumb style={{ padding: "4px 16px", fontSize: 12, borderBottom: "1px solid #f0f0f0", flexShrink: 0 }}
        items={[
          { title: <a href="/"><HomeOutlined /></a> },
          { title: <a href="/workers">Workers</a> },
          { title: worker.name },
        ]} />
      <div style={{ padding: "2px 16px", fontSize: 12, color: "#999", borderBottom: "1px solid #f0f0f0", display: "flex", gap: 16, alignItems: "center", flexShrink: 0 }}>
        {worker.description && <span style={{ color: "#666" }}>{worker.description}</span>}
        {worker.port && <span>Port: {worker.port}</span>}
        <span>Dir: /work</span>
        <span style={{ marginLeft: "auto", color: "#bbb" }}>Ctrl+1/2/3 switch tabs</span>
      </div>
      <Tabs
        activeKey={activeKey}
        onChange={(key) => {
          localStorage.setItem("workspaceTab", key);
          const base = workerId ? `/workers/${workerId}/workspace` : "/workspace";
          navigate(`${base}/${tabToRoute(key)}`, { replace: true });
        }}
        style={{ flex: 1, display: "flex", flexDirection: "column" }}
        items={[
          { key: "qa", label: <span><CommentOutlined /> Q&A</span>, children: <QAMode workerId={worker.id} /> },
          { key: "document", label: <span><FileTextOutlined /> Dev Mode</span>, children: <DocumentMode workerId={worker.id} /> },
          { key: "shell", label: <span><CodeOutlined /> Terminal</span>, children: <MultiTerminal workerId={worker.id} /> },
        ]}
      />
    </div>
  );
}
