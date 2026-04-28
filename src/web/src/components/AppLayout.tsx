import { useEffect } from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { Layout, Menu, Button, Spin } from "antd";
import {
  DashboardOutlined,
  SettingOutlined,
  LogoutOutlined,
  ApiOutlined,
  UserOutlined,
  MonitorOutlined,
  BarChartOutlined,
  ProfileOutlined,
  BulbOutlined,
} from "@ant-design/icons";
import { useAuthStore } from "../stores/authStore";
import { useThemeStore } from "../stores/themeStore";
import { logout } from "../api/auth";

const { Header, Content } = Layout;

export default function AppLayout() {
  const { user, loading, fetchUser } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => { fetchUser(); }, []);

  if (loading) return <Spin size="large" style={{ display: "block", margin: "200px auto" }} />;
  if (!user) { navigate("/login"); return null; }

  const menuItems = [
    { key: "/", icon: <DashboardOutlined />, label: "Dashboard" },
    { key: "/workspace", icon: <ApiOutlined />, label: "Workspace" },
    { key: "/agent-config", icon: <SettingOutlined />, label: "Agent Config" },
    { key: "/profile", icon: <ProfileOutlined />, label: "Profile" },
    { key: "/stats", icon: <BarChartOutlined />, label: "Token Stats" },
    ...(user.is_admin
      ? [
          { key: "/admin/users", icon: <UserOutlined />, label: "Users" },
          { key: "/admin/monitoring", icon: <MonitorOutlined />, label: "Monitoring" },
        ]
      : []),
  ];

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Header style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Menu
          theme="dark"
          mode="horizontal"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{ flex: 1 }}
        />
        <span style={{ color: "#fff", marginRight: 16 }}>{user.username}</span>
        <Button type="text" icon={<BulbOutlined />} onClick={() => useThemeStore.getState().toggle()} style={{ color: "#fff" }} />
        <Button type="text" icon={<LogoutOutlined />} onClick={logout} style={{ color: "#fff" }}>
          Logout
        </Button>
      </Header>
      <Content style={{ padding: 24 }}>
        <Outlet />
      </Content>
    </Layout>
  );
}
