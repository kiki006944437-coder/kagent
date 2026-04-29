import { useEffect, useState } from "react";
import { Table, Button, Modal, Form, Input, Switch, message, Space, Tag, Popconfirm, Select } from "antd";
import { PlusOutlined, ReloadOutlined, SearchOutlined } from "@ant-design/icons";
import api from "../../api/client";

interface UserData {
  id: string;
  username: string;
  is_admin: boolean;
  is_active: boolean;
  container_status: string;
  created_at: string;
}

export default function UserManager() {
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [form] = Form.useForm();

  async function fetchUsers() {
    setLoading(true);
    try {
      const { data } = await api.get("/admin/users");
      setUsers(data.data.users);
    } catch { message.error("Failed to fetch users"); }
    finally { setLoading(false); }
  }

  useEffect(() => { fetchUsers(); }, []);

  async function handleCreate(values: { username: string; password: string; is_admin: boolean }) {
    try {
      await api.post("/admin/users", values);
      message.success("User created");
      setOpen(false);
      form.resetFields();
      fetchUsers();
    } catch { message.error("Failed to create user"); }
  }

  async function handleToggleActive(user: UserData) {
    try {
      await api.put(`/admin/users/${user.id}`, { is_active: !user.is_active });
      message.success(user.is_active ? "User disabled" : "User enabled");
      fetchUsers();
    } catch { message.error("Failed to update user"); }
  }

  async function handleDelete(user: UserData) {
    try {
      await api.delete(`/admin/users/${user.id}`);
      message.success("User deleted");
      fetchUsers();
    } catch { message.error("Failed to delete user"); }
  }

  const statusColors: Record<string, string> = { running: "green", stopped: "red", error: "orange", none: "default" };

  return (
    <>
      <Space style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>Create User</Button>
        <Button icon={<ReloadOutlined />} onClick={fetchUsers}>Refresh</Button>
        <Input placeholder="Search username" prefix={<SearchOutlined />} value={search}
          onChange={(e) => setSearch(e.target.value)} style={{ width: 200 }} allowClear />
        <Select placeholder="Status" allowClear style={{ width: 130 }} value={statusFilter} onChange={setStatusFilter}
          options={[{ value: "running", label: "Running" }, { value: "stopped", label: "Stopped" }, { value: "none", label: "No Container" }]} />
      </Space>
      <Table
        dataSource={users.filter((u) => {
          if (!u.username.includes(search)) return false;
          if (statusFilter && u.container_status !== statusFilter) return false;
          return true;
        })}
        rowKey="id"
        loading={loading}
        columns={[
          { title: "Username", dataIndex: "username", key: "username" },
          { title: "Admin", dataIndex: "is_admin", key: "is_admin", render: (v: boolean) => v ? <Tag color="blue">Admin</Tag> : <Tag>User</Tag> },
          { title: "Active", dataIndex: "is_active", key: "is_active", render: (v: boolean) => v ? <Tag color="green">Yes</Tag> : <Tag color="red">No</Tag> },
          { title: "Container", dataIndex: "container_status", key: "container", render: (s: string) => <Tag color={statusColors[s] || "default"}>{s}</Tag> },
          { title: "Last Login", dataIndex: "last_login", render: (d: string) => d ? new Date(d).toLocaleString() : "Never" },
          { title: "Created", dataIndex: "created_at", key: "created", render: (d: string) => d ? new Date(d).toLocaleDateString() : "-" },
          {
            title: "Actions", key: "actions",
            render: (_: unknown, record: UserData) => (
              <Space>
                <Button size="small" onClick={() => handleToggleActive(record)}>
                  {record.is_active ? "Disable" : "Enable"}
                </Button>
                <Popconfirm title="Delete user?" onConfirm={() => handleDelete(record)}>
                  <Button size="small" danger>Delete</Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />
      <Modal title="Create User" open={open} onCancel={() => setOpen(false)} onOk={() => form.submit()}>
        <Form form={form} layout="vertical" onFinish={handleCreate}>
          <Form.Item name="username" label="Username" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="password" label="Password" rules={[{ required: true }]}><Input.Password /></Form.Item>
          <Form.Item name="is_admin" label="Admin" valuePropName="checked"><Switch /></Form.Item>
        </Form>
      </Modal>
    </>
  );
}
