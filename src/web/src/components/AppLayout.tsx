import { useEffect, useState, useMemo } from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { Layout, Menu, Button, Spin, Alert, Dropdown, Space, Badge, Select, Tooltip } from "antd";
import {
  BellOutlined,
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
  GlobalOutlined,
  CodeOutlined,
} from "@ant-design/icons";
import { useAuthStore } from "../stores/authStore";
import { useThemeStore } from "../stores/themeStore";
import { logout } from "../api/auth";
import { useTranslation } from "../i18n";
import { useNotifications } from "../hooks/useNotifications";
import HelpModal from "./HelpModal";
import WelcomeModal from "./WelcomeModal";

const { Sider, Header, Content } = Layout;

export default function AppLayout() {
  const { user, loading, fetchUser } = useAuthStore();
  const { mode } = useThemeStore();
  const navigate = useNavigate();
  const location = useLocation();
  const { lang, t, setLang } = useTranslation();
  const manualCollapsed = localStorage.getItem("sidebarCollapsed") === "true";
  const [collapsed, setCollapsed] = useState(window.innerWidth < 768 || manualCollapsed);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [runningWorkers, setRunningWorkers] = useState(0);
  const [workerList, setWorkerList] = useState<{ id: string; name: string; status: string }[]>([]);
  const [viewAsAdmin, setViewAsAdmin] = useState(localStorage.getItem("viewAsAdmin") === "true");
  const [helpOpen, setHelpOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(!localStorage.getItem("welcomeDismissed"));
  const [backendOnline, setBackendOnline] = useState(true);
  const [announceDismissed, setAnnounceDismissed] = useState(false);
  const { notifications, unread, announcement, markAllRead } = useNotifications();
  const [isNarrow, setIsNarrow] = useState(window.innerWidth < 768);
  const [version, setVersion] = useState("");
  const [idleWarning, setIdleWarning] = useState("");
  const [polledAnnouncement, setPolledAnnouncement] = useState("");
  const displayAnnouncement = announcement || polledAnnouncement;
  // Auto-collapse sidebar on narrow screens
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const handler = (e: MediaQueryListEvent) => setIsNarrow(e.matches);
    setIsNarrow(mq.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // Sync antd locale via ConfigProvider in App.tsx — we use a simple approach:
  // set a data attr on the root and let the theme store handle it
  useEffect(() => {
    document.documentElement.setAttribute("data-lang", lang);
  }, [lang]);

  useEffect(() => {
    const go = () => setOffline(true);
    const back = () => setOffline(false);
    window.addEventListener("offline", go);
    window.addEventListener("online", back);
    return () => { window.removeEventListener("offline", go); window.removeEventListener("online", back); };
  }, []);

  useEffect(() => { fetchUser(); }, []);

  // Update page title based on route
  useEffect(() => {
    const titles: Record<string, string> = {
      "/": "Dashboard",
      "/workers": "Workers",
      "/workspace": "Workspace",
      "/agent-config": "Agent Config",
      "/env": "Environment",
      "/skills": "Skills",
      "/ext": "Extensions",
      "/repo": "Repositories",
      "/profile": "Profile",
      "/stats": "Token Stats",
      "/admin/users": "Admin · Users",
      "/admin/monitoring": "Admin · Monitoring",
      "/admin/containers": "Admin · Containers",
      "/admin/settings": "Admin · Settings",
      "/activity": "Activity Feed",
    };
    const base = titles[location.pathname] || "K-Agent";
    const count = runningWorkers > 0 ? ` (${runningWorkers})` : "";
    document.title = `${base}${count} — K-Agent`;
  }, [location.pathname]);

  // Keyboard shortcut: ? to open help
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "?" && !e.ctrlKey && !e.metaKey && !(e.target as HTMLElement)?.closest("input, textarea, [contenteditable]")) {
        e.preventDefault();
        setHelpOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // Poll running worker count for sidebar badge
  useEffect(() => {
    const update = async () => {
      try {
        const { default: api } = await import("../api/client");
        const { data } = await api.get("/containers/workers");
        setBackendOnline(true);
        const workers = data.data?.workers || [];
        setRunningWorkers(workers.filter((w: { status: string }) => w.status === "running").length);
        setWorkerList(workers.map((w: { id: string; name: string; status: string }) => ({ id: w.id, name: w.name, status: w.status })));
        // Fetch announcement from admin settings (only if no WebSocket announcement)
        try {
          const aRes = await api.get("/admin/settings");
          const settings = aRes.data?.data?.settings || aRes.data?.settings || {};
          const polledAnnouncement = settings.announcement || "";
          if (polledAnnouncement && !announcement) {
            setPolledAnnouncement(polledAnnouncement);
          }
        } catch { /* ignore */ }
        // Fetch version from health endpoint
        try {
          const hRes = await api.get("/health");
          if (hRes.data?.version) setVersion(hRes.data.version);
        } catch { /* ignore */ }
        // Check idle timeout for first running worker
        try {
          const iRes = await api.get("/containers/idle-timeout");
          const d = iRes.data?.data;
          setIdleWarning(d?.warning ? d.message : "");
        } catch { /* ignore */ }
      } catch { setBackendOnline(false); }
    };
    update();
    const interval = setInterval(update, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) return <Spin size="large" style={{ display: "block", margin: "200px auto" }} />;
  if (!user) { navigate("/login"); return null; }

  const menuItems = useMemo(() => [
    { key: "/", icon: <DashboardOutlined />, label: t("dashboard") },
    { key: "/workers", icon: <CloudServerOutlined />, label: (
      <Tooltip title={workerList.filter(w => w.status === "running").map(w => w.name).join(", ") || ""}>
        <Space>{`Workers`}{runningWorkers > 0 && <Badge count={runningWorkers} size="small" style={{ backgroundColor: "#52c41a" }} />}</Space>
      </Tooltip>
    )},
    { key: "/workspace", icon: <ApiOutlined />, label: t("workspace") },
    { key: "/agent-config", icon: <SettingOutlined />, label: t("agentConfig") },
    { key: "/env", icon: <ToolOutlined />, label: "Env" },
    { key: "/skills", icon: <CodeOutlined />, label: "Skills" },
    { key: "/ext", icon: <GlobalOutlined />, label: "Extensions" },
    { key: "/repo", icon: <CloudServerOutlined />, label: "Repo" },
    { key: "/profile", icon: <ProfileOutlined />, label: t("profile") },
    { key: "/snippets", icon: <CodeOutlined />, label: "Snippets" },
    { key: "/stats", icon: <BarChartOutlined />, label: t("tokenStats") },
    { key: "/notifications", icon: <BellOutlined />, label: "Notifications" },
    { key: "/activity", icon: <HistoryOutlined />, label: "Activity" },
    ...(user.is_admin && viewAsAdmin
      ? [
          { key: "/admin/users", icon: <UserOutlined />, label: t("users") },
          { key: "/admin/monitoring", icon: <MonitorOutlined />, label: t("monitoring") },
          { key: "/admin/audit-logs", icon: <HistoryOutlined />, label: t("auditLogs") },
          { key: "/admin/containers", icon: <CloudServerOutlined />, label: t("containers") },
          { key: "/admin/settings", icon: <ToolOutlined />, label: t("settings") },
        ]
      : []),
  ], [runningWorkers, user.is_admin, viewAsAdmin, t, workerList]);

  const langItems = [
    { key: "en", label: "English" },
    { key: "zh", label: "中文" },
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
          {collapsed ? "KA" : "K-Agent"}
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
              K-Agent v{version || "0.9.2"}
            </div>
          )}
        </div>
      </Sider>
      <Layout>
        <Header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 16px", background: mode === "dark" ? "#141414" : "#fff", borderBottom: "1px solid #f0f0f0" }}>
          <Button type="text" icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)} />
          {workerList.length > 0 && (
            <Select
              size="small"
              placeholder="Jump to worker..."
              style={{ width: 180 }}
              options={workerList.map((w) => ({
                value: w.id,
                label: `${w.name} (${w.status})`,
              }))}
              onChange={(id) => navigate(`/workers/${id}/workspace/qa`)}
              filterOption={(input, option) =>
                (option?.label as string)?.toLowerCase().includes(input.toLowerCase())
              }
              showSearch
            />
          )}
          <Space size={8}>
            <Dropdown
              menu={{
                items: langItems,
                selectable: true,
                defaultSelectedKeys: [lang],
                onClick: ({ key }) => setLang(key as "en" | "zh"),
              }}
            >
              <Button size="small" type="text" icon={<GlobalOutlined />}>
                {lang === "en" ? "EN" : "中文"}
              </Button>
            </Dropdown>
            <Dropdown
              menu={{
                items: notifications.slice(0, 5).map((n, i) => ({
                  key: String(i),
                  label: <span style={{ fontSize: 12 }}><strong>{n.type}:</strong> {n.detail}</span>,
                })),
              }}
              trigger={["click"]}
              onOpenChange={(open) => open && markAllRead()}
            >
              <Badge count={unread} size="small" offset={[-2, 2]}>
                <Button type="text" icon={<BellOutlined />} />
              </Badge>
            </Dropdown>
            <Badge status={backendOnline ? "success" : "error"} /> <span>{user.username}</span>
            {user.is_admin && (
              <Button size="small" onClick={() => {
                const next = !viewAsAdmin;
                setViewAsAdmin(next);
                localStorage.setItem("viewAsAdmin", String(next));
              }}>{viewAsAdmin ? t("admin") : t("user")}</Button>
            )}
            <Button type="text" onClick={() => setHelpOpen(true)} title="Help (?)">?</Button>
            <Button type="text" icon={<BulbOutlined />} onClick={() => useThemeStore.getState().toggle()} />
            <Button type="text" icon={<LogoutOutlined />} onClick={logout}>{t("logout")}</Button>
          </Space>
        </Header>
        {displayAnnouncement && !announceDismissed && (
          <Alert type="info" message={displayAnnouncement} banner closable
            onClose={() => setAnnounceDismissed(true)} />
        )}
        {idleWarning && <Alert type="warning" message={idleWarning} banner closable
          onClose={() => setIdleWarning("")} />}
        {offline && <Alert type="error" message={t("networkDisconnected")} banner />}
        <Content style={{ padding: isNarrow ? "4px 6px" : "8px 16px", overflow: "auto" }}>
          <Outlet />
        </Content>
      </Layout>
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      <WelcomeModal open={welcomeOpen} onClose={() => {
        setWelcomeOpen(false);
        localStorage.setItem("welcomeDismissed", "1");
      }} />
    </Layout>
  );
}
