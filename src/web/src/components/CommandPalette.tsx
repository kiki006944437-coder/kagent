import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Dialog, DialogTitle, DialogContent, TextField, List, ListItemButton,
  ListItemIcon, ListItemText, Typography, Chip, Box,
} from "@mui/material";
import DashboardIcon from "@mui/icons-material/Dashboard";
import CloudIcon from "@mui/icons-material/Cloud";
import ApiIcon from "@mui/icons-material/Api";
import SettingsIcon from "@mui/icons-material/Settings";
import BuildIcon from "@mui/icons-material/Build";
import CodeIcon from "@mui/icons-material/Code";
import LanguageIcon from "@mui/icons-material/Language";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import BarChartIcon from "@mui/icons-material/BarChart";
import HistoryIcon from "@mui/icons-material/History";
import NotificationsIcon from "@mui/icons-material/NotificationsNone";
import PersonIcon from "@mui/icons-material/Person";
import MonitorIcon from "@mui/icons-material/Monitor";
import SearchIcon from "@mui/icons-material/Search";

interface Props {
  open: boolean;
  onClose: () => void;
}

interface Action {
  key: string;
  label: string;
  icon: React.ReactNode;
  path?: string;
  category: string;
}

export default function CommandPalette({ open, onClose }: Props) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const navigate = useNavigate();

  const actions = useMemo<Action[]>(() => [
    { key: "dashboard", label: "Dashboard", icon: <DashboardIcon fontSize="small" />, path: "/", category: "Pages" },
    { key: "workers", label: "Workers", icon: <CloudIcon fontSize="small" />, path: "/workers", category: "Pages" },
    { key: "workspace", label: "Workspace", icon: <ApiIcon fontSize="small" />, path: "/workspace", category: "Pages" },
    { key: "agent-config", label: "Agent Config", icon: <SettingsIcon fontSize="small" />, path: "/agent-config", category: "Pages" },
    { key: "env", label: "Environment", icon: <BuildIcon fontSize="small" />, path: "/env", category: "Pages" },
    { key: "skills", label: "Skills", icon: <CodeIcon fontSize="small" />, path: "/skills", category: "Pages" },
    { key: "ext", label: "Extensions", icon: <LanguageIcon fontSize="small" />, path: "/ext", category: "Pages" },
    { key: "repo", label: "Repositories", icon: <CloudIcon fontSize="small" />, path: "/repo", category: "Pages" },
    { key: "profile", label: "Profile", icon: <PersonOutlineIcon fontSize="small" />, path: "/profile", category: "Pages" },
    { key: "snippets", label: "Snippets", icon: <CodeIcon fontSize="small" />, path: "/snippets", category: "Pages" },
    { key: "stats", label: "Token Stats", icon: <BarChartIcon fontSize="small" />, path: "/stats", category: "Pages" },
    { key: "notifications", label: "Notifications", icon: <NotificationsIcon fontSize="small" />, path: "/notifications", category: "Pages" },
    { key: "activity", label: "Activity Feed", icon: <HistoryIcon fontSize="small" />, path: "/activity", category: "Pages" },
    { key: "admin-users", label: "Admin · Users", icon: <PersonIcon fontSize="small" />, path: "/admin/users", category: "Admin" },
    { key: "admin-monitoring", label: "Admin · Monitoring", icon: <MonitorIcon fontSize="small" />, path: "/admin/monitoring", category: "Admin" },
    { key: "admin-audit", label: "Admin · Audit Logs", icon: <HistoryIcon fontSize="small" />, path: "/admin/audit-logs", category: "Admin" },
    { key: "admin-containers", label: "Admin · Containers", icon: <CloudIcon fontSize="small" />, path: "/admin/containers", category: "Admin" },
    { key: "admin-settings", label: "Admin · Settings", icon: <BuildIcon fontSize="small" />, path: "/admin/settings", category: "Admin" },
  ], []);

  const filtered = useMemo(() => {
    if (!query.trim()) return actions;
    const q = query.toLowerCase();
    return actions.filter((a) => a.label.toLowerCase().includes(q) || a.category.toLowerCase().includes(q));
  }, [query, actions]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelected(0);
    }
  }, [open]);

  useEffect(() => {
    setSelected(0);
  }, [query]);

  function handleSelect(action: Action) {
    if (action.path) {
      navigate(action.path);
      onClose();
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelected((s) => (s + 1) % Math.max(filtered.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelected((s) => (s - 1 + filtered.length) % Math.max(filtered.length, 1));
    } else if (e.key === "Enter" && filtered[selected]) {
      e.preventDefault();
      handleSelect(filtered[selected]);
    } else if (e.key === "Escape") {
      onClose();
    }
  }

  let lastCategory = "";

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth
      PaperProps={{ sx: { mt: "15vh", maxHeight: "60vh" } }}>
      <DialogTitle sx={{ p: 1 }}>
        <TextField
          autoFocus
          fullWidth
          size="small"
          placeholder="Type to search pages... (Ctrl+K)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          slotProps={{ input: { startAdornment: <SearchIcon fontSize="small" sx={{ mr: 0.5, color: "text.disabled" }} /> } }}
          sx={{ "& fieldset": { border: "none" } }}
        />
      </DialogTitle>
      <DialogContent sx={{ p: 0, overflow: "auto" }}>
        <List dense disablePadding>
          {filtered.length === 0 && (
            <Typography variant="body2" color="text.disabled" textAlign="center" sx={{ py: 3 }}>
              No matching pages. Try a different search.
            </Typography>
          )}
          {filtered.map((action, i) => {
            const showCategory = action.category !== lastCategory;
            lastCategory = action.category;
            return (
              <Box key={action.key}>
                {showCategory && query && (
                  <Typography variant="caption" color="text.disabled" sx={{ px: 2, py: 0.5, display: "block", bgcolor: "action.hover" }}>
                    {action.category}
                  </Typography>
                )}
                <ListItemButton
                  selected={i === selected}
                  onClick={() => handleSelect(action)}
                  sx={{ borderRadius: 1, mx: 0.5 }}
                >
                  <ListItemIcon sx={{ minWidth: 32 }}>{action.icon}</ListItemIcon>
                  <ListItemText primary={action.label} primaryTypographyProps={{ fontSize: 14 }} />
                  <Chip label={action.category} size="small" variant="outlined" sx={{ fontSize: 10 }} />
                </ListItemButton>
              </Box>
            );
          })}
        </List>
      </DialogContent>
    </Dialog>
  );
}
