import { useEffect, useState } from "react";
import { Card, CardContent, TextField, Button, Typography, Grid, Chip, Select, MenuItem, FormControl, InputLabel, Box, Skeleton } from "@mui/material";
import PersonIcon from "@mui/icons-material/Person";
import BoltIcon from "@mui/icons-material/Bolt";
import CloudIcon from "@mui/icons-material/Cloud";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { useToast } from "../hooks/useToast";
import api from "../api/client";
import { useAuthStore } from "../stores/authStore";
import { useThemeStore } from "../stores/themeStore";
import { useTranslation } from "../i18n";

export default function ProfilePage() {
  const [loading, setLoading] = useState(false);
  const [statsLoading, setStatsLoading] = useState(true);
  const [stats, setStats] = useState({ tokens_today: 0, tokens_total: 0, worker_count: 0 });
  const [pw, setPw] = useState({ old_password: "", new_password: "", confirm: "" });
  const [pwError, setPwError] = useState("");
  const { user } = useAuthStore();
  const { lang, setLang } = useTranslation();
  const { success, error } = useToast();

  useEffect(() => {
    (async () => {
      setStatsLoading(true);
      try {
        const [tRes, wRes] = await Promise.all([
          api.get("/stats/tokens/summary"),
          api.get("/containers/workers"),
        ]);
        setStats({
          tokens_today: tRes.data.data?.today?.total || 0,
          tokens_total: tRes.data.data?.all_time?.total || 0,
          worker_count: wRes.data.data?.workers?.length || 0,
        });
      } catch { setStats({ tokens_today: -1, tokens_total: -1, worker_count: -1 }); }
      finally { setStatsLoading(false); }
    })();
  }, []);

  async function savePrefs(update: Record<string, unknown>) {
    try { await api.put("/auth/me/preferences", update); } catch { /* best effort */ }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pw.new_password !== pw.confirm) { setPwError("Passwords do not match"); return; }
    if (pw.new_password.length < 6) { setPwError("At least 6 characters"); return; }
    setPwError("");
    setLoading(true);
    try {
      await api.post("/auth/change-password", { old_password: pw.old_password, new_password: pw.new_password });
      success("Password changed");
      setPw({ old_password: "", new_password: "", confirm: "" });
    } catch (e: any) {
      error(e.response?.data?.detail || "Failed");
    } finally { setLoading(false); }
  }

  function fmt(n: number) {
    if (n === -1) return "-";
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return String(n);
  }

  return (
    <Box sx={{ maxWidth: 600, mx: "auto" }}>
      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Typography variant="h6">Profile</Typography>
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid item xs={6}>
              <Typography><PersonIcon fontSize="small" sx={{ verticalAlign: "middle", mr: 0.5 }} /><strong>{user?.username}</strong></Typography>
              <Chip label={user?.is_admin ? "Admin" : "User"} color={user?.is_admin ? "primary" : "default"} size="small" sx={{ mt: 0.5 }} />
            </Grid>
            <Grid item xs={6}>
              <Typography variant="body2"><CalendarTodayIcon fontSize="small" sx={{ verticalAlign: "middle", mr: 0.5 }} />Member</Typography>
            </Grid>
          </Grid>
          <Grid container spacing={2}>
            <Grid item xs={4}>
              {statsLoading ? <Skeleton /> : (
                <Box>
                  <Typography variant="h4">{fmt(stats.worker_count)}</Typography>
                  <Typography variant="caption" color="text.secondary"><CloudIcon fontSize="inherit" sx={{ verticalAlign: "middle" }} /> Workers</Typography>
                </Box>
              )}
            </Grid>
            <Grid item xs={4}>
              {statsLoading ? <Skeleton /> : (
                <Box>
                  <Typography variant="h4">{fmt(stats.tokens_today)}</Typography>
                  <Typography variant="caption" color="text.secondary"><BoltIcon fontSize="inherit" sx={{ verticalAlign: "middle" }} /> Tokens Today</Typography>
                </Box>
              )}
            </Grid>
            <Grid item xs={4}>
              {statsLoading ? <Skeleton /> : (
                <Box>
                  <Typography variant="h4">{fmt(stats.tokens_total)}</Typography>
                  <Typography variant="caption" color="text.secondary"><BoltIcon fontSize="inherit" sx={{ verticalAlign: "middle" }} /> Tokens Total</Typography>
                </Box>
              )}
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Typography variant="h6">Preferences</Typography>
          <Box sx={{ mt: 1, display: "flex", gap: 2 }}>
            <FormControl size="small" sx={{ minWidth: 200 }}>
              <InputLabel>Language</InputLabel>
              <Select value={lang} label="Language" onChange={(e) => { setLang(e.target.value as "en" | "zh"); savePrefs({ lang: e.target.value }); }}>
                <MenuItem value="en">English</MenuItem>
                <MenuItem value="zh">中文</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 200 }}>
              <InputLabel>Theme</InputLabel>
              <Select value={useThemeStore.getState().mode} label="Theme" onChange={(e) => { useThemeStore.getState().setMode(e.target.value as "light" | "dark"); savePrefs({ theme: e.target.value }); }}>
                <MenuItem value="light">Light</MenuItem>
                <MenuItem value="dark">Dark</MenuItem>
              </Select>
            </FormControl>
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6">Change Password</Typography>
          <Box component="form" onSubmit={handleChangePassword} sx={{ mt: 1 }}>
            <TextField label="Current Password" type="password" fullWidth margin="normal" size="small"
              value={pw.old_password} onChange={(e) => setPw({ ...pw, old_password: e.target.value })} required />
            <TextField label="New Password" type="password" fullWidth margin="normal" size="small"
              value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} required inputProps={{ minLength: 6 }} />
            <TextField label="Confirm New Password" type="password" fullWidth margin="normal" size="small"
              value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required
              error={!!pwError} helperText={pwError} />
            <Button type="submit" variant="contained" loading={loading} sx={{ mt: 1 }}>Change Password</Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
