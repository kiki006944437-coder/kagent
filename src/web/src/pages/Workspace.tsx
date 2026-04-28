import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Tabs, Alert, Button, Space, message } from "antd";
import { FileTextOutlined, CodeOutlined, CommentOutlined } from "@ant-design/icons";
import QAMode from "../components/QAMode";
import DocumentMode from "../components/DocumentMode";
import ShellTerminal from "../components/ShellTerminal";
import api from "../api/client";

export default function WorkspacePage() {
  const [containerRunning, setContainerRunning] = useState<boolean | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const checkStatus = async () => {
      try {
        const { data } = await api.get("/containers/status");
        setContainerRunning(data.data?.status === "running");
      } catch {
        setContainerRunning(false);
      }
    };
    checkStatus();
    const interval = setInterval(checkStatus, 15000);
    return () => clearInterval(interval);
  }, []);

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
                  setContainerRunning(null); // trigger re-check
                } catch { message.error("Failed to start"); }
              }}>Start Container</Button>
              <Button onClick={() => navigate("/")}>Go to Dashboard</Button>
            </Space>
          </Space>
        }
      />
    );
  }

  return (
    <Tabs
      defaultActiveKey={localStorage.getItem("workspaceTab") || "qa"}
      onChange={(key) => localStorage.setItem("workspaceTab", key)}
      items={[
        { key: "qa", label: <span><CommentOutlined /> Q&amp;A</span>, children: <QAMode /> },
        { key: "document", label: <span><FileTextOutlined /> Dev Mode</span>, children: <DocumentMode /> },
        { key: "shell", label: <span><CodeOutlined /> Terminal</span>, children: <ShellTerminal /> },
      ]}
    />
  );
}
