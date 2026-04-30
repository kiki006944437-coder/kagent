import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ConfigProvider, Spin, theme } from "antd";
import zhCN from "antd/locale/zh_CN";
import enUS from "antd/locale/en_US";
import ErrorBoundary from "./components/ErrorBoundary";
import AppLayout from "./components/AppLayout";
import { useThemeStore } from "./stores/themeStore";
import { useTranslation } from "./i18n";

const LoginPage = lazy(() => import("./pages/Login"));
const DashboardPage = lazy(() => import("./pages/Dashboard"));
const WorkspacePage = lazy(() => import("./pages/Workspace"));
const WorkerListPage = lazy(() => import("./pages/WorkerList"));
const AgentConfigPage = lazy(() => import("./pages/AgentConfig"));
const ProfilePage = lazy(() => import("./pages/Profile"));
const EnvEditorPage = lazy(() => import("./pages/EnvEditor"));
const SkillsPage = lazy(() => import("./pages/SkillsPage"));
const ExtPage = lazy(() => import("./pages/ExtPage"));
const RepoPage = lazy(() => import("./pages/RepoPage"));
const TokenStatsPage = lazy(() => import("./pages/TokenStats"));
const UserManager = lazy(() => import("./pages/admin/UserManager"));
const GlobalMonitor = lazy(() => import("./pages/admin/GlobalMonitor"));
const AuditLogs = lazy(() => import("./pages/admin/AuditLogs"));
const SettingsPage = lazy(() => import("./pages/admin/SettingsPage"));
const ContainerList = lazy(() => import("./pages/admin/ContainerList"));
const TerminalPage = lazy(() => import("./pages/TerminalPage"));
const FileViewPage = lazy(() => import("./pages/FileView"));
const ActivityFeedPage = lazy(() => import("./pages/ActivityFeed"));
const NotificationHistoryPage = lazy(() => import("./pages/NotificationHistory"));
const SnippetsPage = lazy(() => import("./pages/SnippetsPage"));
const SharedConversationPage = lazy(() => import("./pages/SharedConversation"));
const NotFound = lazy(() => import("./pages/NotFound"));

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = localStorage.getItem("access_token");
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function Lazy({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<Spin style={{ display: "block", margin: "40px auto" }} />}>{children}</Suspense>;
}

export default function App() {
  const { mode } = useThemeStore();
  const { lang } = useTranslation();
  const locale = lang === "zh" ? zhCN : enUS;

  return (
    <ConfigProvider locale={locale} theme={{ algorithm: mode === "dark" ? theme.darkAlgorithm : theme.defaultAlgorithm }}>
    <ErrorBoundary>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/share/:token" element={<Lazy><SharedConversationPage /></Lazy>} />
        <Route path="/terminal" element={
          <ProtectedRoute>
            <Lazy><TerminalPage /></Lazy>
          </ProtectedRoute>
        } />
        <Route path="/terminal/:sessionId" element={
          <ProtectedRoute>
            <Lazy><TerminalPage /></Lazy>
          </ProtectedRoute>
        } />
        <Route path="/file-view" element={
          <ProtectedRoute>
            <Lazy><FileViewPage /></Lazy>
          </ProtectedRoute>
        } />
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<Lazy><DashboardPage /></Lazy>} />
          {/* Worker-based routes */}
          <Route path="/workers" element={<Lazy><WorkerListPage /></Lazy>} />
          <Route path="/workers/:workerId/workspace/:tab" element={<Lazy><WorkspacePage /></Lazy>} />
          <Route path="/workers/:workerId/workspace" element={<Lazy><WorkspacePage /></Lazy>} />
          {/* Legacy workspace routes (backward compat) */}
          <Route path="/workspace" element={<Lazy><WorkspacePage /></Lazy>} />
          <Route path="/workspace/:tab" element={<Lazy><WorkspacePage /></Lazy>} />
          <Route path="/agent-config" element={<Lazy><AgentConfigPage /></Lazy>} />
          <Route path="/env" element={<Lazy><EnvEditorPage /></Lazy>} />
          <Route path="/skills" element={<Lazy><SkillsPage /></Lazy>} />
          <Route path="/ext" element={<Lazy><ExtPage /></Lazy>} />
          <Route path="/repo" element={<Lazy><RepoPage /></Lazy>} />
          <Route path="/profile" element={<Lazy><ProfilePage /></Lazy>} />
          <Route path="/notifications" element={<Lazy><NotificationHistoryPage /></Lazy>} />
          <Route path="/snippets" element={<Lazy><SnippetsPage /></Lazy>} />
          <Route path="/stats" element={<Lazy><TokenStatsPage /></Lazy>} />
          <Route path="/activity" element={<Lazy><ActivityFeedPage /></Lazy>} />
          <Route path="/admin/users" element={<Lazy><UserManager /></Lazy>} />
          <Route path="/admin/monitoring" element={<Lazy><GlobalMonitor /></Lazy>} />
          <Route path="/admin/audit-logs" element={<Lazy><AuditLogs /></Lazy>} />
          <Route path="/admin/settings" element={<Lazy><SettingsPage /></Lazy>} />
          <Route path="/admin/containers" element={<Lazy><ContainerList /></Lazy>} />
        </Route>
        <Route path="*" element={<Lazy><NotFound /></Lazy>} />
      </Routes>
    </BrowserRouter>
    </ErrorBoundary>
    </ConfigProvider>
  );
}
