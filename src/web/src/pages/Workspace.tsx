import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Tabs, Alert, Button, Space, message } from "antd";
import { FileTextOutlined, CodeOutlined, CommentOutlined } from "@ant-design/icons";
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

export default function WorkspacePage() {
  const { tab } = useParams();
  const activeKey = TAB_MAP[tab || ""] || localStorage.getItem("workspaceTab") || "qa";
  const [containerRunning, setContainerRunning] = useState<boolean | null>(null);
  const [containerPort, setContainerPort] = useState<number | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const checkStatus = async () => {
      try {
        const { data } = await api.get("/containers/status");
        setContainerRunning(data.data?.status === "running");
        setContainerPort(data.data?.port || null);
      } catch { setContainerRunning(false); }
    };
    checkStatus();
    const interval = setInterval(checkStatus, 15000);
    return () => clearInterval(interval);
  }, []);

  // Keyboard shortcuts: Ctrl+1/2/3 for QA/Dev/Terminal
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      const map: Record<string, string> = { "1": "qa", "2": "dev", "3": "terminal" };
      const tab = map[e.key];
      if (tab) { e.preventDefault(); navigate(`/workspace/${tab}`, { replace: true }); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [navigate]);

  if (containerRunning === false) {
    return (
      <Alert
        type="warning" showIcon
        message="Container Not Running"
        description={
          <Space direction="vertical" style={{ marginTop: 8 }}>
            <span>Start your container before using the Workspace.</span>
            <Space>
              <Button type="primary" onClick={async () => {
                try {
                  await api.post("/containers/start");
                  message.success("Container starting...");
                  setContainerRunning(null);
                } catch (e: any) {
                  message.error(e.response?.data?.detail || "Failed to start");
                }
              }}>Start Container</Button>
              <Button onClick={() => navigate("/")}>Go to Dashboard</Button>
            </Space>
          </Space>
        }
      />
    );
  }

  return (
    <div>
      {containerPort && (
        <div style={{ padding: "4px 16px", fontSize: 12, color: "#999", borderBottom: "1px solid #f0f0f0" }}>
          Container port: {containerPort} | Work dir: /work | Ctrl+1/2/3 to switch tabs
        </div>
      )}
    <Tabs
      activeKey={activeKey}
      onChange={(key) => {
        localStorage.setItem("workspaceTab", key);
        navigate(`/workspace/${tabToRoute(key)}`, { replace: true });
      }}
      items={[
        { key: "qa", label: <span><CommentOutlined /> Q&amp;A</span>, children: <QAMode /> },
        { key: "document", label: <span><FileTextOutlined /> Dev Mode</span>, children: <DocumentMode /> },
        { key: "shell", label: <span><CodeOutlined /> Terminal</span>, children: <MultiTerminal /> },
      ]}
    />
    </div>
  );
}
