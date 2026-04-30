import { useEffect, useState, useMemo } from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import {
  Box, AppBar, Toolbar, Drawer, List, ListItemButton, ListItemIcon, ListItemText,
  Button, IconButton, CircularProgress, Alert, Menu, MenuItem, Stack, Badge,
  Autocomplete, TextField, Tooltip, Typography, Divider,
} from "@mui/material";
import NotificationsIcon from "@mui/icons-material/NotificationsNone";
import DashboardIcon from "@mui/icons-material/Dashboard";
import SettingsIcon from "@mui/icons-material/Settings";
import LogoutIcon from "@mui/icons-material/Logout";
import ApiIcon from "@mui/icons-material/Api";
import PersonIcon from "@mui/icons-material/Person";
import MonitorIcon from "@mui/icons-material/Monitor";
import BarChartIcon from "@mui/icons-material/BarChart";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import LightbulbIcon from "@mui/icons-material/Lightbulb";
import MenuOpenIcon from "@mui/icons-material/MenuOpen";
import MenuIcon from "@mui/icons-material/Menu";
import HistoryIcon from "@mui/icons-material/History";
import BuildIcon from "@mui/icons-material/Build";
import CloudIcon from "@mui/icons-material/Cloud";
import LanguageIcon from "@mui/icons-material/Language";
import CodeIcon from "@mui/icons-material/Code";
import { useAuthStore } from "../stores/authStore";
import { useThemeStore } from "../stores/themeStore";
import { logout } from "../api/auth";
import { useTranslation } from "../i18n";
import { useNotifications } from "../hooks/useNotifications";
import HelpModal from "./HelpModal";
import CommandPalette from "./CommandPalette";
import WelcomeModal from "./WelcomeModal";

const DRAWER_WIDTH = 240;

function SidebarItem({ icon, label, selected, onClick, collapsed }: {
  icon: React.ReactNode; label: React.ReactNode; selected: boolean; onClick: () => void; collapsed: boolean;
}) {
  return (
    <Tooltip title={collapsed ? label : ""} placement="right">
      <ListItemButton selected={selected} onClick={onClick} sx={{ borderRadius: 1, mx: 0.5, my: 0.25 }}>
        <ListItemIcon sx={{ minWidth: collapsed ? 0 : 40 }}>{icon}</ListItemIcon>
        {!collapsed && <ListItemText primary={label} slotProps={{ primary: { fontSize: 14 } }} />}
      </ListItemButton>
    </Tooltip>
  );
}

export default function AppLayout() {
  const { user, loading, fetchUser } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const { lang, t, setLang } = useTranslation();
  const manualCollapsed = localStorage.getItem("sidebarCollapsed") === "true";
  const [collapsed, setCollapsed] = useState(window.innerWidth < 768 || manualCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [runningWorkers, setRunningWorkers] = useState(0);
  const [workerList, setWorkerList] = useState<{ id: string; name: string; status: string }[]>([]);
  const [viewAsAdmin, setViewAsAdmin] = useState(localStorage.getItem("viewAsAdmin") === "true");
  const [helpOpen, setHelpOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(!localStorage.getItem("welcomeDismissed"));
  const [backendOnline, setBackendOnline] = useState(true);
  const [announceDismissed, setAnnounceDismissed] = useState(false);
  const { notifications, unread, announcement, markAllRead } = useNotifications();
  const [langAnchor, setLangAnchor] = useState<null | HTMLElement>(null);
  const [notifAnchor, setNotifAnchor] = useState<null | HTMLElement>(null);
  const [isNarrow, setIsNarrow] = useState(window.innerWidth < 768);
  const [version, setVersion] = useState("");
  const [idleWarning, setIdleWarning] = useState("");
  const [polledAnnouncement, setPolledAnnouncement] = useState("");
  const displayAnnouncement = announcement || polledAnnouncement;

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const handler = (e: MediaQueryListEvent) => setIsNarrow(e.matches);
    setIsNarrow(mq.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  useEffect(() => { document.documentElement.setAttribute("data-lang", lang); }, [lang]);

  useEffect(() => {
    const go = () => setOffline(true);
    const back = () => setOffline(false);
    window.addEventListener("offline", go);
    window.addEventListener("online", back);
    return () => { window.removeEventListener("offline", go); window.removeEventListener("online", back); };
  }, []);

  useEffect(() => { fetchUser(); }, []);

  useEffect(() => {
    const titles: Record<string, string> = {
      "/": "Dashboard", "/workers": "Workers", "/workspace": "Workspace",
      "/agent-config": "Agent Config", "/env": "Environment", "/skills": "Skills",
      "/ext": "Extensions", "/repo": "Repositories", "/profile": "Profile",
      "/stats": "Token Stats", "/admin/users": "Admin · Users",
      "/admin/monitoring": "Admin · Monitoring", "/admin/containers": "Admin · Containers",
      "/admin/settings": "Admin · Settings", "/activity": "Activity Feed",
    };
    const base = titles[location.pathname] || "K-Agent";
    const count = runningWorkers > 0 ? ` (${runningWorkers})` : "";
    document.title = `${base}${count} — K-Agent`;
  }, [location.pathname]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Ctrl+K or Cmd+K → Command Palette
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      if (e.key === "?" && !e.ctrlKey && !e.metaKey && !(e.target as HTMLElement)?.closest("input, textarea, [contenteditable]")) {
        e.preventDefault();
        setHelpOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    const update = async () => {
      try {
        const { default: api } = await import("../api/client");
        const { data } = await api.get("/containers/workers");
        setBackendOnline(true);
        const workers = data.data?.workers || [];
        setRunningWorkers(workers.filter((w: { status: string }) => w.status === "running").length);
        setWorkerList(workers.map((w: { id: string; name: string; status: string }) => ({ id: w.id, name: w.name, status: w.status })));
        try {
          const aRes = await api.get("/admin/settings");
          const settings = aRes.data?.data?.settings || aRes.data?.settings || {};
          const val = settings.announcement || "";
          if (val && !announcement) setPolledAnnouncement(val);
        } catch { /* ignore */ }
        try {
          const hRes = await api.get("/health");
          if (hRes.data?.version) setVersion(hRes.data.version);
        } catch { /* ignore */ }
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

  const menuItems = useMemo(() => [
    { key: "/", icon: <DashboardIcon />, label: t("dashboard") },
    { key: "/workers", icon: <CloudIcon />, label: (
      <Tooltip title={workerList.filter(w => w.status === "running").map(w => w.name).join(", ") || ""}>
        <Stack direction="row" alignItems="center" gap={1}>
          Workers
          {runningWorkers > 0 && <Badge badgeContent={runningWorkers} color="success" sx={{ "& .MuiBadge-badge": { position: "static", transform: "none" } }} />}
        </Stack>
      </Tooltip>
    )},
    // Running worker quick-links below Workers
    ...workerList.filter(w => w.status === "running").map(w => ({
      key: `/workers/${w.id}/workspace/qa`,
      icon: <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "#52c41a", ml: 0.5 }} />,
      label: <Typography noWrap sx={{ fontSize: 12, color: "text.secondary" }}>{w.name}</Typography>,
    })),
    { key: "/workspace", icon: <ApiIcon />, label: t("workspace") },
    { key: "/agent-config", icon: <SettingsIcon />, label: t("agentConfig") },
    { key: "/env", icon: <BuildIcon />, label: "Env" },
    { key: "/skills", icon: <CodeIcon />, label: "Skills" },
    { key: "/ext", icon: <LanguageIcon />, label: "Extensions" },
    { key: "/repo", icon: <CloudIcon />, label: "Repo" },
    { key: "/profile", icon: <PersonOutlineIcon />, label: t("profile") },
    { key: "/snippets", icon: <CodeIcon />, label: "Snippets" },
    { key: "/stats", icon: <BarChartIcon />, label: t("tokenStats") },
    { key: "/notifications", icon: <NotificationsIcon />, label: "Notifications" },
    { key: "/activity", icon: <HistoryIcon />, label: "Activity" },
    ...(user?.is_admin && viewAsAdmin
      ? [
          { key: "/admin/users", icon: <PersonIcon />, label: t("users") },
          { key: "/admin/monitoring", icon: <MonitorIcon />, label: t("monitoring") },
          { key: "/admin/audit-logs", icon: <HistoryIcon />, label: t("auditLogs") },
          { key: "/admin/containers", icon: <CloudIcon />, label: t("containers") },
          { key: "/admin/settings", icon: <BuildIcon />, label: t("settings") },
        ]
      : []),
  ], [runningWorkers, user?.is_admin, viewAsAdmin, t, workerList]);

  const langItems = useMemo(() => [
    { key: "en", label: "English" },
    { key: "zh", label: "中文" },
  ], []);

  if (loading) return <Box sx={{ display: "flex", justifyContent: "center", mt: 25 }}><CircularProgress /></Box>;
  if (!user) { navigate("/login"); return null; }

  const drawerContent = (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Box sx={{ height: 48, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: 16 }}>
        {collapsed ? "KA" : "K-Agent"}
      </Box>
      <Divider />
      <List sx={{ flex: 1, overflow: "auto", py: 0.5 }}>
        {menuItems.map((item) => (
          <SidebarItem
            key={item.key}
            icon={item.icon}
            label={item.label}
            selected={location.pathname === item.key}
            onClick={() => { navigate(item.key); setMobileOpen(false); }}
            collapsed={collapsed}
          />
        ))}
      </List>
      {!collapsed && (
        <Typography variant="caption" color="text.disabled" textAlign="center" sx={{ p: 1, borderTop: 1, borderColor: "divider" }}>
          K-Agent v{version || "0.9.2"}
        </Typography>
      )}
    </Box>
  );

  return (
    <Box sx={{ display: "flex", minHeight: "100vh" }}>
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        sx={{ "& .MuiDrawer-paper": { width: DRAWER_WIDTH } }}
      >
        {drawerContent}
      </Drawer>
      <Drawer
        variant="permanent"
        open
        sx={{
          width: collapsed ? 64 : DRAWER_WIDTH,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: collapsed ? 64 : DRAWER_WIDTH,
            transition: "width 0.2s",
            overflow: "hidden",
          },
        }}
      >
        {drawerContent}
      </Drawer>
      <Box sx={{ flexGrow: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <AppBar position="static" color="default" elevation={0} sx={{ borderBottom: 1, borderColor: "divider" }}>
          <Toolbar variant="dense" sx={{ gap: 1 }}>
            <IconButton onClick={() => { const next = !collapsed; setCollapsed(next); localStorage.setItem("sidebarCollapsed", String(next)); }}>
              {collapsed ? <MenuIcon /> : <MenuOpenIcon />}
            </IconButton>
            <IconButton edge="start" onClick={() => setMobileOpen(true)} sx={{ display: { md: "none" } }}>
              <MenuIcon />
            </IconButton>
            {workerList.length > 0 && (
              <Autocomplete
                size="small"
                options={workerList}
                getOptionLabel={(w) => `${w.name} (${w.status})`}
                onChange={(_, w) => w && navigate(`/workers/${w.id}/workspace/qa`)}
                renderInput={(p) => <TextField {...p} placeholder="Jump to worker..." />}
                sx={{ width: 180 }}
                disableClearable
              />
            )}
            <Box sx={{ flexGrow: 1 }} />
            <Stack direction="row" alignItems="center" gap={0.5}>
              <Button size="small" onClick={(e) => setLangAnchor(e.currentTarget)} startIcon={<LanguageIcon />}>
                {lang === "en" ? "EN" : "中文"}
              </Button>
              <Menu anchorEl={langAnchor} open={Boolean(langAnchor)} onClose={() => setLangAnchor(null)}>
                {langItems.map((li) => (
                  <MenuItem key={li.key} selected={lang === li.key} onClick={() => { setLang(li.key as "en" | "zh"); setLangAnchor(null); }}>
                    {li.label}
                  </MenuItem>
                ))}
              </Menu>
              {"Notification" in window && Notification.permission !== "granted" && (
                <IconButton size="small" title="Enable desktop notifications" onClick={() => {
                  Notification.requestPermission().then((p) => {
                    if (p === "granted") new Notification("K-Agent", { body: "Desktop notifications enabled!", icon: "/favicon.svg" });
                  });
                }} sx={{ opacity: 0.5 }}>
                  <NotificationsIcon fontSize="small" />
                </IconButton>
              )}
              <IconButton onClick={(e) => { setNotifAnchor(e.currentTarget); markAllRead(); }}>
                <Badge badgeContent={unread} color="error">
                  <NotificationsIcon />
                </Badge>
              </IconButton>
              <Menu anchorEl={notifAnchor} open={Boolean(notifAnchor)} onClose={() => setNotifAnchor(null)}>
                {notifications.slice(0, 5).map((n, i) => (
                  <MenuItem key={i} dense>
                    <Typography variant="caption"><strong>{n.type}:</strong> {n.detail}</Typography>
                  </MenuItem>
                ))}
                {notifications.length === 0 && <MenuItem dense disabled><Typography variant="caption">No notifications</Typography></MenuItem>}
              </Menu>
              <Badge color={backendOnline ? "success" : "error"} variant="dot" sx={{ mr: 1 }} />
              <Typography variant="body2">{user?.username}</Typography>
              {user?.is_admin && (
                <Button size="small" onClick={() => {
                  const next = !viewAsAdmin;
                  setViewAsAdmin(next);
                  localStorage.setItem("viewAsAdmin", String(next));
                }}>{viewAsAdmin ? t("admin") : t("user")}</Button>
              )}
              <IconButton onClick={() => setHelpOpen(true)} title="Help (?)" size="small">?</IconButton>
              <IconButton onClick={() => useThemeStore.getState().toggle()}><LightbulbIcon /></IconButton>
              <IconButton onClick={logout} title={t("logout")}><LogoutIcon /></IconButton>
            </Stack>
          </Toolbar>
        </AppBar>
        {displayAnnouncement && !announceDismissed && (
          <Alert severity="info" onClose={() => setAnnounceDismissed(true)} sx={{ borderRadius: 0 }}>{displayAnnouncement}</Alert>
        )}
        {idleWarning && (
          <Alert severity="warning" onClose={() => setIdleWarning("")} sx={{ borderRadius: 0 }}>{idleWarning}</Alert>
        )}
        {offline && <Alert severity="error" sx={{ borderRadius: 0 }}>{t("networkDisconnected")}</Alert>}
        <Box component="main" sx={{
          flexGrow: 1, p: isNarrow ? "4px 6px" : "8px 16px",
          overflow: "auto", display: "flex", flexDirection: "column",
        }}>
          <Outlet />
        </Box>
      </Box>
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <WelcomeModal open={welcomeOpen} onClose={() => {
        setWelcomeOpen(false);
        localStorage.setItem("welcomeDismissed", "1");
      }} />
    </Box>
  );
}
