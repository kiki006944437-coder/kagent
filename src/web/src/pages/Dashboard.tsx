import { useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Card, Button, Descriptions, Tag, Space, Spin, notification } from "antd";
import { PlayCircleOutlined, PauseCircleOutlined, ReloadOutlined } from "@ant-design/icons";
import { useContainerStore } from "../stores/containerStore";

export default function DashboardPage() {
  const { status, loading, fetchStatus, start, stop, restart } = useContainerStore();
  const navigate = useNavigate();

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 10000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  const handleStart = useCallback(async () => {
    await start();
    notification.success({ message: "Container started", placement: "bottomRight" });
  }, [start]);

  const handleStop = useCallback(async () => {
    await stop();
    notification.info({ message: "Container stopped", placement: "bottomRight" });
  }, [stop]);

  const statusColor: Record<string, string> = {
    running: "green",
    stopped: "red",
    error: "orange",
    creating: "blue",
  };

  return (
    <Spin spinning={loading}>
      <Card title="Container Status" extra={
        <Button icon={<ReloadOutlined />} onClick={fetchStatus}>Refresh</Button>
      }>
        {status ? (
          <>
            <Descriptions bordered column={2}>
              <Descriptions.Item label="Status">
                <Tag color={statusColor[status.status] || "default"}>{status.status}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Port">{status.port || "-"}</Descriptions.Item>
              <Descriptions.Item label="Container ID" span={2}>{status.container_id || "-"}</Descriptions.Item>
              {(status as any).cpu_limit && (
                <>
                  <Descriptions.Item label="CPU Limit">{(status as any).cpu_limit} cores</Descriptions.Item>
                  <Descriptions.Item label="Memory Limit">{(status as any).mem_limit}</Descriptions.Item>
                </>
              )}
            </Descriptions>
            <Space style={{ marginTop: 16 }}>
              {status.status !== "running" ? (
                <Button type="primary" icon={<PlayCircleOutlined />} onClick={handleStart} loading={loading}>
                  Start
                </Button>
              ) : (
                <>
                  <Button icon={<PauseCircleOutlined />} onClick={handleStop} loading={loading}>Stop</Button>
                  <Button icon={<ReloadOutlined />} onClick={restart} loading={loading}>Restart</Button>
                  <Button type="primary" onClick={() => navigate("/workspace")}>Open Workspace</Button>
                </>
              )}
            </Space>
          </>
        ) : (
          <>
            <p>No container yet. Start one to begin.</p>
            <Button type="primary" icon={<PlayCircleOutlined />} onClick={handleStart} loading={loading}>
              Start Container
            </Button>
          </>
        )}
      </Card>
    </Spin>
  );
}
