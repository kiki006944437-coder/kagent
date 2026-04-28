import { useState } from "react";
import { Card, Form, Input, Button, message } from "antd";
import api from "../api/client";
import { useAuthStore } from "../stores/authStore";

export default function ProfilePage() {
  const [loading, setLoading] = useState(false);
  const { user } = useAuthStore();

  async function handleChangePassword(values: { old_password: string; new_password: string }) {
    setLoading(true);
    try {
      await api.post("/auth/change-password", values);
      message.success("Password changed");
    } catch (e: any) {
      message.error(e.response?.data?.detail || "Failed to change password");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ maxWidth: 500, margin: "0 auto" }}>
      <Card title="Profile" style={{ marginBottom: 16 }}>
        <p><strong>Username:</strong> {user?.username}</p>
        <p><strong>Role:</strong> {user?.is_admin ? "Admin" : "User"}</p>
      </Card>
      <Card title="Change Password">
        <Form layout="vertical" onFinish={handleChangePassword}>
          <Form.Item name="old_password" label="Current Password" rules={[{ required: true }]}>
            <Input.Password />
          </Form.Item>
          <Form.Item name="new_password" label="New Password" rules={[{ required: true, min: 6, message: "At least 6 characters" }]}>
            <Input.Password />
          </Form.Item>
          <Form.Item name="confirm" label="Confirm Password"
            dependencies={["new_password"]}
            rules={[
              { required: true },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("new_password") === value) return Promise.resolve();
                  return Promise.reject(new Error("Passwords do not match"));
                },
              }),
            ]}>
            <Input.Password />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={loading}>Change Password</Button>
        </Form>
      </Card>
    </div>
  );
}
