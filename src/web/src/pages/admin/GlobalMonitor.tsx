import { useEffect, useState } from "react";
import { Card, CardContent, Grid, Typography, Button, Stack, Chip, Box, CircularProgress, Dialog, DialogTitle, DialogContent, Table, TableBody, TableRow, TableCell, TableContainer, Paper, TableHead } from "@mui/material";
import PersonIcon from "@mui/icons-material/Person";
import CloudIcon from "@mui/icons-material/Cloud";
import ContainerIcon from "@mui/icons-material/Storage";
import BoltIcon from "@mui/icons-material/Bolt";
import ApiIcon from "@mui/icons-material/Api";
import DownloadIcon from "@mui/icons-material/Download";
import RefreshIcon from "@mui/icons-material/Refresh";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, ResponsiveContainer, Legend } from "recharts";
import { useToast } from "../../hooks/useToast";
import api from "../../api/client";

interface MonitorData {
  containers_running: number; containers_total: number; users_total: number;
  token_history: { timestamp: string; total_tokens: number; user_count: number }[];
}
interface UserStat {
  user_id: string; username: string; is_admin: boolean; is_active: boolean;
  worker_count: number; skill_count: number; token_total: number;
  storage_bytes: number; storage_mb: number;
}

const fmtTokens = (n: number) => n >= 1000000 ? `${(n / 1000000).toFixed(1)}M` : n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n);
const fmtStorage = (mb: number) => mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`;

export default function GlobalMonitor() {
  const [data, setData] = useState<MonitorData | null>(null);
  const [userStats, setUserStats] = useState<UserStat[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshed, setRefreshed] = useState("");
  const [days, setDays] = useState(7);
  const [requestCount, setRequestCount] = useState(0);
  const [logsOpen, setLogsOpen] = useState(false);
  const [serverLogs, setServerLogs] = useState("");
  const { success, error } = useToast();

  useEffect(() => { fetchData(); }, [days]);

  async function fetchData() {
    setLoading(true);
    try {
      const [mRes, uRes, hRes] = await Promise.all([
        api.get("/admin/monitoring", { params: { days } }),
        api.get("/admin/user-stats"),
        api.get("/health"),
      ]);
      setData(mRes.data);
      setUserStats(uRes.data.data?.users || []);
      setRequestCount(hRes.data?.requests || 0);
      setRefreshed(new Date().toLocaleTimeString());
    } catch { /* admin only */ }
    finally { setLoading(false); }
  }

  async function showLogs() {
    try {
      const { data } = await api.get("/admin/logs", { params: { lines: 100 } });
      setServerLogs(data.data?.logs || "No logs");
      setLogsOpen(true);
    } catch { error("Failed to fetch logs"); }
  }

  async function runAction(url: string, label: string) {
    try {
      const { data } = await api.post(url);
      success(`${label}: ${data.data?.stopped || data.data?.restarted || 'done'}`);
      fetchData();
    } catch { error(`${label} failed`); }
  }

  const totalStorage = userStats.reduce((s, u) => s + u.storage_mb, 0);
  const totalWorkers = userStats.reduce((s, u) => s + u.worker_count, 0);
  const totalTokens = userStats.reduce((s, u) => s + u.token_total, 0);

  return (
    <Box>
      {loading && <CircularProgress size={24} sx={{ display: "block", mx: "auto", mb: 1 }} />}
      <Stack direction="row" spacing={1} sx={{ mb: 2 }} flexWrap="wrap">
        <Button startIcon={<BoltIcon />} onClick={() => runAction("/admin/cleanup-idle", "Cleanup")}>Cleanup Idle</Button>
        <Button onClick={() => runAction("/admin/health-check", "Health Check")}>Health Check</Button>
        <Button onClick={showLogs}>Server Logs</Button>
        <Button startIcon={<DownloadIcon />} onClick={async () => {
          const token = localStorage.getItem("access_token");
          const resp = await fetch("/api/admin/user-stats/csv", { headers: { Authorization: `Bearer ${token}` } });
          const blob = await resp.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url; a.download = "k-agent-users.csv"; a.click();
          URL.revokeObjectURL(url);
        }}>Export CSV</Button>
        <Button onClick={async () => {
          const token = localStorage.getItem("access_token");
          const resp = await fetch("/api/admin/db-backup", { headers: { Authorization: `Bearer ${token}` } });
          const blob = await resp.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url; a.download = "k-agent-backup.db"; a.click();
          URL.revokeObjectURL(url);
          success("Database backup downloaded");
        }}>Backup DB</Button>
        <Stack direction="row" spacing={0.5} alignItems="center">
          {[1,3,7,30,90,180,360].map((d) => (
            <Chip key={d} label={`${d}d`} size="small" variant={days===d?"filled":"outlined"}
              onClick={() => setDays(d)} color={days===d?"primary":"default"} />
          ))}
        </Stack>
        <Button startIcon={<RefreshIcon />} onClick={fetchData}>Refresh</Button>
        {refreshed && <Typography variant="caption" color="text.disabled">Updated: {refreshed}</Typography>}
      </Stack>

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid item xs={3}><Card><CardContent><Typography variant="h4">{userStats.length}</Typography><Typography variant="caption" color="text.secondary"><PersonIcon fontSize="inherit" /> Total Users</Typography></CardContent></Card></Grid>
        <Grid item xs={3}><Card><CardContent><Typography variant="h4">{totalWorkers}</Typography><Typography variant="caption" color="text.secondary"><CloudIcon fontSize="inherit" /> Workers</Typography></CardContent></Card></Grid>
        <Grid item xs={3}><Card><CardContent><Typography variant="h4">{fmtStorage(totalStorage)}</Typography><Typography variant="caption" color="text.secondary"><ContainerIcon fontSize="inherit" /> Storage</Typography></CardContent></Card></Grid>
        <Grid item xs={3}><Card><CardContent><Typography variant="h4">{fmtTokens(totalTokens)}</Typography><Typography variant="caption" color="text.secondary"><BoltIcon fontSize="inherit" /> Tokens</Typography></CardContent></Card></Grid>
      </Grid>
      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid item xs={3}><Card><CardContent><Typography variant="h4">{requestCount}</Typography><Typography variant="caption" color="text.secondary"><ApiIcon fontSize="inherit" /> API Requests</Typography></CardContent></Card></Grid>
      </Grid>

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Typography variant="h6">Global Token Usage</Typography>
          {(!data?.token_history || data.token_history.length === 0) ? (
            <Typography textAlign="center" color="text.disabled" sx={{ py: 5 }}>No token data yet.</Typography>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={data.token_history} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="timestamp" tickFormatter={(t: string) => t.slice(0, 10)} />
                <YAxis />
                <ReTooltip labelFormatter={(t: string) => t.slice(0, 10)} />
                <Legend />
                <Line type="monotone" dataKey="total_tokens" stroke="#1677ff" name="Tokens" dot={false} />
                <Line type="monotone" dataKey="user_count" stroke="#52c41a" name="Users" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" sx={{ mb: 1 }}>User Usage Breakdown</Typography>
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>User</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Workers</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Skills</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Tokens</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Storage</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {userStats.map((u) => (
                  <TableRow key={u.user_id}>
                    <TableCell>
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        {u.username}
                        {u.is_admin && <Chip label="admin" color="primary" size="small" />}
                        {!u.is_active && <Chip label="inactive" color="error" size="small" />}
                      </Stack>
                    </TableCell>
                    <TableCell>{u.worker_count}</TableCell>
                    <TableCell>{u.skill_count}</TableCell>
                    <TableCell>{fmtTokens(u.token_total)}</TableCell>
                    <TableCell>{fmtStorage(u.storage_mb)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      <Dialog open={logsOpen} onClose={() => setLogsOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Server Logs</DialogTitle>
        <DialogContent>
          <Box component="pre" sx={{ maxHeight: "60vh", overflow: "auto", fontSize: 11, bgcolor: "#1e1e1e", color: "#d4d4d4", p: 1.5, borderRadius: 1, whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
            {serverLogs}
          </Box>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
