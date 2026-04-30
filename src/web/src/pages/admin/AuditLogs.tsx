import { useEffect, useState } from "react";
import { Table, TableBody, TableRow, TableCell, TableContainer, Paper, TableHead, Chip, Select, MenuItem, FormControl, InputLabel, Box } from "@mui/material";
import api from "../../api/client";

interface LogEntry {
  id: string; user_id: string; action: string; detail: string | null;
  ip_address: string | null; created_at: string;
}

export default function AuditLogs() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [actionFilter, setActionFilter] = useState<string>("");

  useEffect(() => { fetchLogs(); }, []);

  async function fetchLogs() {
    try {
      const { data } = await api.get("/admin/audit-logs");
      setLogs(data.data.logs);
    } catch { /* admin only */ }
  }

  const actionColors: Record<string, "primary" | "default" | "success" | "error" | "warning"> = {
    login: "primary", logout: "default", create_user: "success", delete_user: "error", update_user: "warning",
  };

  const actions = [...new Set(logs.map((l) => l.action))];
  const filtered = actionFilter ? logs.filter((l) => l.action === actionFilter) : logs;
  return (
    <Box>
      <FormControl size="small" sx={{ mb: 2, minWidth: 180 }}>
        <InputLabel>Filter by action</InputLabel>
        <Select value={actionFilter} label="Filter by action" onChange={(e) => setActionFilter(e.target.value || "")}>
          <MenuItem value="">All</MenuItem>
          {actions.map((a) => <MenuItem key={a} value={a}>{a}</MenuItem>)}
        </Select>
      </FormControl>
      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 600 }}>Action</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Detail</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>User ID</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>IP</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Time</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.map((l) => (
              <TableRow key={l.id}>
                <TableCell><Chip label={l.action} color={actionColors[l.action] || "default"} size="small" /></TableCell>
                <TableCell sx={{ maxWidth: 300, overflow: "hidden", textOverflow: "ellipsis" }}>{l.detail}</TableCell>
                <TableCell sx={{ maxWidth: 120, overflow: "hidden", textOverflow: "ellipsis" }}>{l.user_id}</TableCell>
                <TableCell>{l.ip_address}</TableCell>
                <TableCell>{l.created_at ? new Date(l.created_at).toLocaleString() : "-"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
