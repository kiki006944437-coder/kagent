import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Form, Input, Button, Card, Tabs, Checkbox, message, Dropdown } from "antd";
import { GithubOutlined, GoogleOutlined, UserOutlined, LockOutlined, GlobalOutlined } from "@ant-design/icons";
import api from "../api/client";
import { login, register } from "../api/auth";
import { useTranslation } from "../i18n";

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const savedUser = localStorage.getItem("remembered_username") || "";
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { lang, t, setLang } = useTranslation();

  // Handle OAuth callback
  useEffect(() => {
    if (searchParams.get("oauth") === "success") {
      const accessToken = searchParams.get("access_token");
      const refreshToken = searchParams.get("refresh_token");
      if (accessToken && refreshToken) {
        localStorage.setItem("access_token", accessToken);
        localStorage.setItem("refresh_token", refreshToken);
        message.success("Logged in via OAuth");
        navigate("/", { replace: true });
      }
    }
  }, []);

  async function handleLogin(values: { username: string; password: string; remember?: boolean }) {
    setLoading(true);
    try {
      await login(values.username, values.password);
      if (values.remember) localStorage.setItem("remembered_username", values.username);
      message.success(t("loginSuccess"));
      navigate("/");
    } catch {
      message.error(t("invalidCredentials"));
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(values: { username: string; password: string }) {
    setLoading(true);
    try {
      await register(values.username, values.password);
      // Auto-login after registration
      await login(values.username, values.password);
      message.success(t("accountCreated"));
      navigate("/");
    } catch (e: any) {
      message.error(e.response?.data?.detail || "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  const langItems = [
    { key: "en", label: "English" },
    { key: "zh", label: "中文" },
  ];

  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", background: "#f0f2f5", flexDirection: "column" }}>
      <Card style={{ width: 400 }}>
        <Tabs
          centered
          items={[
            {
              key: "login",
              label: t("logIn"),
              children: (
                <Form onFinish={handleLogin} size="large" initialValues={{ username: savedUser }}>
                  <Form.Item name="username" rules={[{ required: true, message: t("invalidCredentials") }]}>
                    <Input prefix={<UserOutlined />} placeholder={t("username")} />
                  </Form.Item>
                  <Form.Item name="password" rules={[{ required: true, message: t("invalidCredentials") }]}>
                    <Input.Password prefix={<LockOutlined />} placeholder={t("password")} />
                  </Form.Item>
                  <Form.Item name="remember" valuePropName="checked">
                    <Checkbox>{t("rememberMe")}</Checkbox>
                  </Form.Item>
                  <Form.Item>
                    <Button type="primary" htmlType="submit" loading={loading} block>{t("logIn")}</Button>
                  </Form.Item>
                  <div style={{ textAlign: "center", marginTop: -8, marginBottom: 8 }}>
                    <span style={{ fontSize: 11, color: "#bbb" }}>or login with</span>
                  </div>
                  <div style={{ display: "flex", gap: 8, justifyContent: "center", marginBottom: 16 }}>
                    <Button icon={<GithubOutlined />} onClick={async () => {
                      try {
                        const { data } = await api.get("/oauth/github/login", { params: { redirect_uri: window.location.origin + "/login" } });
                        if (data.data?.url) window.location.href = data.data.url;
                      } catch { message.error("GitHub OAuth not available"); }
                    }}>GitHub</Button>
                    <Button icon={<GoogleOutlined />} onClick={async () => {
                      try {
                        const { data } = await api.get("/oauth/google/login", { params: { redirect_uri: window.location.origin + "/login" } });
                        if (data.data?.url) window.location.href = data.data.url;
                      } catch { message.error("Google OAuth not available"); }
                    }}>Google</Button>
                  </div>
                  <div style={{ textAlign: "center", fontSize: 12, color: "#999" }}>
                    {t("forgotPassword")}
                  </div>
                  <div style={{ textAlign: "center", fontSize: 11, color: "#bbb", marginTop: 16 }}>
                    K-Agent v0.9.2
                  </div>
                </Form>
              ),
            },
            {
              key: "register",
              label: t("register"),
              children: (
                <Form onFinish={handleRegister} size="large">
                  <Form.Item name="username" rules={[
                    { required: true, message: t("invalidCredentials") },
                    { min: 3, message: "At least 3 characters" },
                  ]}>
                    <Input prefix={<UserOutlined />} placeholder={t("username")} />
                  </Form.Item>
                  <Form.Item name="password" rules={[
                    { required: true, message: t("invalidCredentials") },
                    { min: 6, message: "At least 6 characters" },
                  ]}>
                    <Input.Password prefix={<LockOutlined />} placeholder={t("password")} />
                  </Form.Item>
                  <Form.Item>
                    <Button type="primary" htmlType="submit" loading={loading} block>{t("register")}</Button>
                  </Form.Item>
                </Form>
              ),
            },
          ]}
        />
      </Card>
      <div style={{ marginTop: 16 }}>
        <Dropdown
          menu={{
            items: langItems,
            selectable: true,
            defaultSelectedKeys: [lang],
            onClick: ({ key }) => setLang(key as "en" | "zh"),
          }}
        >
          <Button size="small" type="text" icon={<GlobalOutlined />} style={{ color: "#999" }}>
            {lang === "en" ? "English" : "中文"}
          </Button>
        </Dropdown>
      </div>
    </div>
  );
}
