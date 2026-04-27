import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Tabs, Alert, Button, Space } from "antd";
import { FileTextOutlined, CodeOutlined } from "@ant-design/icons";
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
        type="warning"
        showIcon
        message="Container Not Running"
        description={
          <Space direction="vertical" style={{ marginTop: 8 }}>
            <span>Start your container from the Dashboard before using the Workspace.</span>
            <Button type="primary" onClick={() => navigate("/")}>Go to Dashboard</Button>
          </Space>
        }
      />
    );
  }

  return (
    <Tabs
      defaultActiveKey="document"
      items={[
        { key: "document", label: <span><FileTextOutlined /> Document Mode</span>, children: <DocumentMode /> },
        { key: "shell", label: <span><CodeOutlined /> Shell Mode</span>, children: <ShellTerminal /> },
      ]}
    />
  );
}
