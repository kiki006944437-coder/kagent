import { useEffect, useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, Button, Descriptions, Tag, Space, Spin, notification, Progress, Popconfirm, Tooltip } from "antd";
import { PlayCircleOutlined, PauseCircleOutlined, ReloadOutlined } from "@ant-design/icons";
import { useContainerStore } from "../stores/containerStore";
import api from "../api/client";

interface ResourceStats { cpu_percent: number; mem_percent: number; mem_usage_mb: number; mem_limit_mb: number }

export default function DashboardPage() {
  const { status, loading, fetchStatus, start, stop, restart } = useContainerStore();
  const [resources, setResources] = useState<ResourceStats | null>(null);
  const [logs, setLogs] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(10);
  const [lastRefresh, setLastRefresh] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const t = setInterval(() => setCountdown((c) => (c <= 1 ? 10 : c - 1)), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    setLastRefresh(new Date().toLocaleTimeString());
    document.title = status?.status === "running" ? "● Stock Agent" : "○ Stock Agent";
  }, [status?.status, status?.port]);

  async function showLogs() {
    try {
      const { data } = await api.get("/containers/logs");
      setLogs(data.data?.logs || "No logs");
    } catch { setLogs("Failed to fetch logs"); }
  }

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 10000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  useEffect(() => {
    if (status?.status !== "running") { setResources(null); return; }
    const fetchStats = async () => {
      try {
        const { data } = await api.get("/containers/stats");
        if (data.data) setResources(data.data);
      } catch { /* ignore */ }
    };
    fetchStats();
    const interval = setInterval(fetchStats, 5000);
    return () => clearInterval(interval);
  }, [status?.status]);

  const handleStart = useCallback(async () => {
    try {
      await start();
      notification.success({ message: "Container started", placement: "bottomRight" });
      setTimeout(() => navigate("/workspace/qa"), 1000);
    } catch (e: any) {
      notification.error({ message: "Start failed", description: e.response?.data?.detail || String(e), placement: "bottomRight" });
    }
  }, [start, navigate]);

  const handleStop = useCallback(async () => {
    await stop();
    notification.info({ message: "Container stopped", placement: "bottomRight" });
  }, [stop]);

  const statusColor: Record<string, string> = {
    running: "green", stopped: "red", error: "orange", creating: "blue",
  };

  return (
    <Spin spinning={loading}>
      <Card title="Container Status" extra={
        <span style={{ fontSize: 12, color: "#999" }}>
          {lastRefresh && `Updated: ${lastRefresh}`}
          <Button icon={<ReloadOutlined />} onClick={fetchStatus} size="small" type="text">({countdown}s)</Button>
        </span>
      }>
        {status ? (
          <>
            <Descriptions bordered column={2}>
              <Descriptions.Item label="Status">
                <Tag color={statusColor[status.status] || "default"}>{status.status}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Port">{status.port || "-"}</Descriptions.Item>
              <Descriptions.Item label="Working Dir">
                <Tooltip title={`Host: ./data/{user_id}/work → Container: /work`}>
                  <span style={{ cursor: "help", borderBottom: "1px dotted #999" }}>{(status as any).working_dir || "/work"}</span>
                </Tooltip>
              </Descriptions.Item>
              <Descriptions.Item label="Max Containers">{(status as any).max_containers || "2"}</Descriptions.Item>
              <Descriptions.Item label="Container ID" span={2}>{status.container_id || "-"}</Descriptions.Item>
            </Descriptions>

            {resources && (
              <div style={{ marginTop: 16, display: "flex", gap: 24 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ marginBottom: 4 }}>CPU: {resources.cpu_percent}%</div>
                  <Progress percent={resources.cpu_percent} size="small" strokeColor="#1677ff" showInfo={false} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ marginBottom: 4 }}>Memory: {resources.mem_usage_mb} / {resources.mem_limit_mb} MB</div>
                  <Progress percent={resources.mem_percent} size="small" strokeColor="#52c41a" showInfo={false} />
                </div>
              </div>
            )}

            {status.status === "creating" && (
              <div style={{ marginTop: 12 }}>
                <Progress percent={99} status="active" size="small" />
                <span style={{ color: "#1677ff", fontSize: 13 }}>Container is being created, please wait...</span>
              </div>
            )}
            <Space style={{ marginTop: 16 }}>
              {status.status !== "running" ? (
                <Button type="primary" icon={<PlayCircleOutlined />} onClick={handleStart} loading={loading}>Start</Button>
              ) : (
                <>
                  <Popconfirm title="Stop container?" onConfirm={handleStop}>
                    <Button icon={<PauseCircleOutlined />} loading={loading}>Stop</Button>
                  </Popconfirm>
                  <Popconfirm title="Restart container?" onConfirm={restart}>
                    <Button icon={<ReloadOutlined />} loading={loading}>Restart</Button>
                  </Popconfirm>
                  <Button onClick={showLogs}>View Logs</Button>
                  <Button type="primary" onClick={() => navigate("/workspace")}>Open Workspace</Button>
                </>
              )}
            </Space>
          </>
        ) : (
          <>
            <p>No container yet. Start one to begin.</p>
            <Button type="primary" icon={<PlayCircleOutlined />} onClick={handleStart} loading={loading}>Start Container</Button>
          </>
        )}
      </Card>
      {logs && (
        <Card title="Container Logs" style={{ marginTop: 16 }} extra={<Button size="small" onClick={() => setLogs(null)}>Close</Button>}>
          <pre style={{ maxHeight: 300, overflow: "auto", fontSize: 12, whiteSpace: "pre-wrap", wordBreak: "break-all" }}>{logs}</pre>
        </Card>
      )}
    </Spin>
  );
}
