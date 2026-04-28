import { useEffect, useState } from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { Layout, Menu, Button, Spin, Alert } from "antd";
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
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  HistoryOutlined,
  ToolOutlined,
  CloudServerOutlined,
} from "@ant-design/icons";
import { useAuthStore } from "../stores/authStore";
import { useThemeStore } from "../stores/themeStore";
import { logout } from "../api/auth";

const { Sider, Header, Content } = Layout;

export default function AppLayout() {
  const { user, loading, fetchUser } = useAuthStore();
  const { mode } = useThemeStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(localStorage.getItem("sidebarCollapsed") === "true");
  const [offline, setOffline] = useState(!navigator.onLine);
  const [viewAsAdmin, setViewAsAdmin] = useState(localStorage.getItem("viewAsAdmin") === "true");

  useEffect(() => {
    const go = () => setOffline(true);
    const back = () => setOffline(false);
    window.addEventListener("offline", go);
    window.addEventListener("online", back);
    return () => { window.removeEventListener("offline", go); window.removeEventListener("online", back); };
  }, []);

  useEffect(() => { fetchUser(); }, []);

  if (loading) return <Spin size="large" style={{ display: "block", margin: "200px auto" }} />;
  if (!user) { navigate("/login"); return null; }

  const menuItems = [
    { key: "/", icon: <DashboardOutlined />, label: "Dashboard" },
    { key: "/workspace", icon: <ApiOutlined />, label: "Workspace" },
    { key: "/agent-config", icon: <SettingOutlined />, label: "Agent Config" },
    { key: "/profile", icon: <ProfileOutlined />, label: "Profile" },
    { key: "/stats", icon: <BarChartOutlined />, label: "Token Stats" },
    ...(user.is_admin && viewAsAdmin
      ? [
          { key: "/admin/users", icon: <UserOutlined />, label: "Users" },
          { key: "/admin/monitoring", icon: <MonitorOutlined />, label: "Monitoring" },
          { key: "/admin/audit-logs", icon: <HistoryOutlined />, label: "Audit Logs" },
          { key: "/admin/containers", icon: <CloudServerOutlined />, label: "Containers" },
          { key: "/admin/settings", icon: <ToolOutlined />, label: "Settings" },
        ]
      : []),
  ];

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={(c) => { setCollapsed(c); localStorage.setItem("sidebarCollapsed", String(c)); }}
        trigger={null}
        style={{ background: mode === "dark" ? "#001529" : "#fff" }}
      >
        <div style={{ height: 48, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 16, color: mode === "dark" ? "#fff" : "#000" }}>
          {collapsed ? "SA" : "Stock Agent"}
        </div>
        <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
          <Menu
            theme={mode === "dark" ? "dark" : "light"}
            mode="inline"
            selectedKeys={[location.pathname]}
            items={menuItems}
            onClick={({ key }) => navigate(key)}
            style={{ flex: 1 }}
          />
          {!collapsed && (
            <div style={{ padding: "8px 16px", fontSize: 11, color: "#999", borderTop: "1px solid #f0f0f0", textAlign: "center" }}>
              Stock Agent v0.0.1
            </div>
          )}
        </div>
      </Sider>
      <Layout>
        <Header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 16px", background: mode === "dark" ? "#141414" : "#fff", borderBottom: "1px solid #f0f0f0" }}>
          <Button type="text" icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)} />
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span>{user.username}</span>
            {user.is_admin && (
              <Button size="small" onClick={() => {
                const next = !viewAsAdmin;
                setViewAsAdmin(next);
                localStorage.setItem("viewAsAdmin", String(next));
              }}>{viewAsAdmin ? "Admin" : "User"}</Button>
            )}
            <Button type="text" icon={<BulbOutlined />} onClick={() => useThemeStore.getState().toggle()} />
            <Button type="text" icon={<LogoutOutlined />} onClick={logout}>Logout</Button>
          </div>
        </Header>
        {offline && <Alert type="error" message="Network disconnected — some features unavailable" banner />}
        <Content style={{ padding: 24, overflow: "auto" }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
