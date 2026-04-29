import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, Button, Table, Tag, Space, Spin, message } from "antd";
import { PlayCircleOutlined, PauseCircleOutlined, ReloadOutlined, PlusOutlined, ApiOutlined } from "@ant-design/icons";
import api from "../api/client";

interface Worker {
  id: string;
  name: string;
  status: string;
  container_id: string | null;
  port: number | null;
  created_at: string | null;
}

const statusColor: Record<string, string> = {
  running: "green", stopped: "red", error: "orange", creating: "blue",
};

export default function DashboardPage() {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState("");
  const navigate = useNavigate();

  async function fetchWorkers() {
    setLoading(true);
    try {
      const { data } = await api.get("/containers/workers");
      setWorkers(data.data?.workers || []);
      setLastRefresh(new Date().toLocaleTimeString());
      const running = data.data?.workers?.filter((w: Worker) => w.status === "running").length || 0;
      document.title = running > 0 ? `● K-Agent (${running})` : "○ K-Agent";
    } catch {
      setWorkers([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { fetchUsers(); }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    fetchWorkers();
    const interval = setInterval(fetchWorkers, 10000);
    return () => clearInterval(interval);
  }, []);

  async function fetchUsers() {} // keep authStore fetch if needed

  async function handleStart(worker: Worker) {
    try {
      await api.post("/containers/start", null, { params: { worker_id: worker.id } });
      message.success("Worker starting...");
      fetchWorkers();
    } catch (e: any) {
      message.error(e.response?.data?.detail || "Failed to start");
    }
  }

  async function handleStop(worker: Worker) {
    try {
      await api.post("/containers/stop", null, { params: { worker_id: worker.id } });
      message.success("Worker stopped");
      fetchWorkers();
    } catch { message.error("Failed to stop"); }
  }

  const runningCount = workers.filter((w) => w.status === "running").length;

  return (
    <Spin spinning={loading}>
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
            <Button type="primary" size="small" icon={<PlusOutlined />}
              onClick={() => navigate("/workers")}>
              Manage Workers
            </Button>
          </Space>
        }
      >
        {workers.length === 0 ? (
          <div style={{ textAlign: "center", padding: 40 }}>
            <p style={{ color: "#999" }}>No workers yet. Create one to get started.</p>
            <Button type="primary" icon={<PlusOutlined />}
              onClick={() => navigate("/workers")}>
              Create Worker
            </Button>
          </div>
        ) : (
          <Table
            dataSource={workers}
            rowKey="id"
            pagination={false}
            size="small"
            columns={[
              { title: "Name", dataIndex: "name", key: "name" },
              {
                title: "Status", dataIndex: "status", key: "status",
                render: (s: string) => <Tag color={statusColor[s] || "default"}>{s}</Tag>,
              },
              { title: "Port", dataIndex: "port", key: "port", render: (p: number | null) => p || "-" },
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
                        <Button size="small" type="primary" icon={<ApiOutlined />}
                          onClick={() => navigate(`/workers/${record.id}/workspace/qa`)}>
                          Open
                        </Button>
                        <Button size="small" icon={<PauseCircleOutlined />}
                          onClick={() => handleStop(record)}>
                          Stop
                        </Button>
                      </>
                    ) : (
                      <Button size="small" icon={<PlayCircleOutlined />}
                        onClick={() => handleStart(record)}>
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
  );
}
