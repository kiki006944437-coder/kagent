import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import AppLayout from "./components/AppLayout";
import LoginPage from "./pages/Login";
import DashboardPage from "./pages/Dashboard";
import WorkspacePage from "./pages/Workspace";
import AgentConfigPage from "./pages/AgentConfig";
import ProfilePage from "./pages/Profile";
import TokenStatsPage from "./pages/TokenStats";
import UserManager from "./pages/admin/UserManager";
import GlobalMonitor from "./pages/admin/GlobalMonitor";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = localStorage.getItem("access_token");
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<DashboardPage />} />
          <Route path="/workspace" element={<WorkspacePage />} />
          <Route path="/agent-config" element={<AgentConfigPage />} />
          <Route path="/admin/users" element={<UserManager />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/stats" element={<TokenStatsPage />} />
          <Route path="/admin/users" element={<UserManager />} />
          <Route path="/admin/monitoring" element={<GlobalMonitor />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
