import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Form, Input, Button, Card, Tabs, Checkbox, message } from "antd";
import { UserOutlined, LockOutlined } from "@ant-design/icons";
import { login, register } from "../api/auth";

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const savedUser = localStorage.getItem("remembered_username") || "";
  const navigate = useNavigate();

  async function handleLogin(values: { username: string; password: string; remember?: boolean }) {
    setLoading(true);
    try {
      await login(values.username, values.password);
      if (values.remember) localStorage.setItem("remembered_username", values.username);
      message.success("Login successful");
      navigate("/");
    } catch {
      message.error("Invalid username or password");
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(values: { username: string; password: string }) {
    setLoading(true);
    try {
      await register(values.username, values.password);
      message.success("Account created");
      navigate("/");
    } catch (e: any) {
      message.error(e.response?.data?.detail || "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", background: "#f0f2f5" }}>
      <Card style={{ width: 400 }}>
        <Tabs
          centered
          items={[
            {
              key: "login",
              label: "Log In",
              children: (
                <Form onFinish={handleLogin} size="large" initialValues={{ username: savedUser }}>
                  <Form.Item name="username" rules={[{ required: true, message: "Please input username" }]}>
                    <Input prefix={<UserOutlined />} placeholder="Username" />
                  </Form.Item>
                  <Form.Item name="password" rules={[{ required: true, message: "Please input password" }]}>
                    <Input.Password prefix={<LockOutlined />} placeholder="Password" />
                  </Form.Item>
                  <Form.Item name="remember" valuePropName="checked">
                    <Checkbox>Remember me</Checkbox>
                  </Form.Item>
                  <Form.Item>
                    <Button type="primary" htmlType="submit" loading={loading} block>Log In</Button>
                  </Form.Item>
                  <div style={{ textAlign: "center", fontSize: 12, color: "#999" }}>
                    Forgot password? Contact admin to reset.
                  </div>
                  <div style={{ textAlign: "center", fontSize: 11, color: "#bbb", marginTop: 16 }}>
                    Stock Agent v0.0.1
                  </div>
                </Form>
              ),
            },
            {
              key: "register",
              label: "Register",
              children: (
                <Form onFinish={handleRegister} size="large">
                  <Form.Item name="username" rules={[
                    { required: true, message: "Please input username" },
                    { min: 3, message: "At least 3 characters" },
                  ]}>
                    <Input prefix={<UserOutlined />} placeholder="Username" />
                  </Form.Item>
                  <Form.Item name="password" rules={[
                    { required: true, message: "Please input password" },
                    { min: 6, message: "At least 6 characters" },
                  ]}>
                    <Input.Password prefix={<LockOutlined />} placeholder="Password" />
                  </Form.Item>
                  <Form.Item>
                    <Button type="primary" htmlType="submit" loading={loading} block>Register</Button>
                  </Form.Item>
                </Form>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
