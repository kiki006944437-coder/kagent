import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, Button, Table, Tag, Space, Modal, Input, message, Popconfirm, Tooltip } from "antd";
import { PlusOutlined, PlayCircleOutlined, PauseCircleOutlined, ApiOutlined, DeleteOutlined, ReloadOutlined } from "@ant-design/icons";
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

export default function WorkerListPage() {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("default");
  const navigate = useNavigate();

  async function fetchWorkers() {
    setLoading(true);
    try {
      const { data } = await api.get("/containers/workers");
      setWorkers(data.data.workers || []);
    } catch { message.error("Failed to fetch workers"); }
    finally { setLoading(false); }
  }

  useEffect(() => { fetchWorkers(); }, []);

  async function handleCreate() {
    try {
      await api.post("/containers/workers", { name: newName });
      message.success("Worker created");
      setOpen(false);
      setNewName("default");
      fetchWorkers();
    } catch (e: any) {
      message.error(e.response?.data?.detail || "Failed to create worker");
    }
  }

  async function handleStart(worker: Worker) {
    try {
      await api.post("/containers/start", null, { params: { worker_id: worker.id } });
      message.success("Worker starting...");
      fetchWorkers();
    } catch { message.error("Failed to start"); }
  }

  async function handleStop(worker: Worker) {
    try {
      await api.post("/containers/stop", null, { params: { worker_id: worker.id } });
      message.success("Worker stopped");
      fetchWorkers();
    } catch { message.error("Failed to stop"); }
  }

  async function handleDelete(worker: Worker) {
    try {
      await api.delete(`/containers/workers/${worker.id}`);
      message.success("Worker deleted");
      fetchWorkers();
    } catch { message.error("Failed to delete"); }
  }

  return (
    <>
      <Space style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>Create Worker</Button>
        <Button icon={<ReloadOutlined />} onClick={fetchWorkers}>Refresh</Button>
      </Space>
      <Table
        dataSource={workers}
        rowKey="id"
        loading={loading}
        columns={[
          { title: "Name", dataIndex: "name", key: "name" },
          { title: "Status", dataIndex: "status", key: "status", render: (s: string) => <Tag color={statusColor[s] || "default"}>{s}</Tag> },
          { title: "Port", dataIndex: "port", key: "port", render: (p: number | null) => p || "-" },
          { title: "Created", dataIndex: "created_at", key: "created", render: (d: string) => d ? new Date(d).toLocaleDateString() : "-" },
          {
            title: "Actions", key: "actions",
            render: (_: unknown, record: Worker) => (
              <Space size="small">
                {record.status === "running" ? (
                  <>
                    <Tooltip title="Open Workspace">
                      <Button size="small" type="primary" icon={<ApiOutlined />}
                        onClick={() => navigate(`/workers/${record.id}/workspace/qa`)}>
                        Open
                      </Button>
                    </Tooltip>
                    <Popconfirm title="Stop?" onConfirm={() => handleStop(record)}>
                      <Button size="small" icon={<PauseCircleOutlined />} />
                    </Popconfirm>
                  </>
                ) : (
                  <Button size="small" icon={<PlayCircleOutlined />}
                    onClick={() => handleStart(record)}>
                    Start
                  </Button>
                )}
                <Popconfirm title="Delete?" onConfirm={() => handleDelete(record)}>
                  <Button size="small" danger icon={<DeleteOutlined />} />
                </Popconfirm>
              </Space>
            ),
          },
        ]}
        locale={{ emptyText: "No workers yet. Create one to get started." }}
      />
      <Modal title="Create Worker" open={open} onCancel={() => setOpen(false)} onOk={handleCreate}>
        <div style={{ marginBottom: 16 }}>
          <label>Worker Name</label>
          <Input value={newName} onChange={(e) => setNewName(e.target.value)}
            placeholder="default" onPressEnter={handleCreate} />
          <div style={{ fontSize: 11, color: "#999", marginTop: 4 }}>
            Each worker is an isolated container with its own workspace and files.
          </div>
        </div>
      </Modal>
    </>
  );
}
