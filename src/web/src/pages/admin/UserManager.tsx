import { useEffect, useState } from "react";
import { Table, TableBody, TableRow, TableCell, TableContainer, Paper, TableHead, Button, Dialog, DialogTitle, DialogContent, DialogActions, TextField, Switch, FormControlLabel, Chip, Stack, Box, Select, MenuItem, FormControl, InputLabel } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useToast } from "../../hooks/useToast";
import api from "../../api/client";

interface UserData {
  id: string; username: string; is_admin: boolean; is_active: boolean;
  container_status: string; last_login?: string; created_at: string;
}

export default function UserManager() {
  const [users, setUsers] = useState<UserData[]>([]);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [nu, setNu] = useState({ username: "", password: "", is_admin: false });
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const { success, error } = useToast();

  async function fetchUsers() {
    try {
      const { data } = await api.get("/admin/users");
      setUsers(data.data.users);
    } catch { error("Failed to fetch users"); }
  }

  useEffect(() => { fetchUsers(); }, []);

  async function handleCreate() {
    try {
      await api.post("/admin/users", nu);
      success("User created");
      setOpen(false); setNu({ username: "", password: "", is_admin: false });
      fetchUsers();
    } catch { error("Failed to create user"); }
  }

  async function handleToggleActive(user: UserData) {
    try {
      await api.put(`/admin/users/${user.id}`, { is_active: !user.is_active });
      success(user.is_active ? "User disabled" : "User enabled");
      fetchUsers();
    } catch { error("Failed to update user"); }
  }

  async function handleDelete(id: string) {
    setDeleteConfirm(null);
    try { await api.delete(`/admin/users/${id}`); success("User deleted"); fetchUsers(); }
    catch { error("Failed to delete user"); }
  }

  const statusColors: Record<string, "success" | "error" | "warning" | "default"> = {
    running: "success", stopped: "error", error: "warning", none: "default",
  };

  const filtered = users.filter((u) => {
    if (search && !u.username.toLowerCase().includes(search.toLowerCase())) return false;
    if (statusFilter && u.container_status !== statusFilter) return false;
    return true;
  });

  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ mb: 2 }} flexWrap="wrap">
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpen(true)}>Create User</Button>
        <Button startIcon={<RefreshIcon />} onClick={fetchUsers}>Refresh</Button>
        <TextField size="small" placeholder="Search username" value={search}
          onChange={(e) => setSearch(e.target.value)} sx={{ width: 200 }} />
        <FormControl size="small" sx={{ minWidth: 130 }}>
          <InputLabel>Status</InputLabel>
          <Select value={statusFilter} label="Status" onChange={(e) => setStatusFilter(e.target.value || "")}>
            <MenuItem value="">All</MenuItem>
            <MenuItem value="running">Running</MenuItem>
            <MenuItem value="stopped">Stopped</MenuItem>
            <MenuItem value="none">No Container</MenuItem>
          </Select>
        </FormControl>
      </Stack>
      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 600 }}>Username</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Admin</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Active</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Container</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Last Login</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Created</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.map((u) => (
              <TableRow key={u.id}>
                <TableCell>{u.username}</TableCell>
                <TableCell><Chip label={u.is_admin ? "Admin" : "User"} color={u.is_admin ? "primary" : "default"} size="small" /></TableCell>
                <TableCell><Chip label={u.is_active ? "Yes" : "No"} color={u.is_active ? "success" : "error"} size="small" /></TableCell>
                <TableCell><Chip label={u.container_status} color={statusColors[u.container_status] || "default"} size="small" /></TableCell>
                <TableCell>{u.last_login ? new Date(u.last_login).toLocaleString() : "Never"}</TableCell>
                <TableCell>{u.created_at ? new Date(u.created_at).toLocaleDateString() : "-"}</TableCell>
                <TableCell>
                  <Stack direction="row" gap={0.5}>
                    <Button size="small" onClick={() => handleToggleActive(u)}>{u.is_active ? "Disable" : "Enable"}</Button>
                    <Button size="small" color="error" onClick={() => setDeleteConfirm(u.id)}>Delete</Button>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Create User</DialogTitle>
        <DialogContent>
          <TextField label="Username" fullWidth margin="normal" size="small" required
            value={nu.username} onChange={(e) => setNu({ ...nu, username: e.target.value })} />
          <TextField label="Password" type="password" fullWidth margin="normal" size="small" required
            value={nu.password} onChange={(e) => setNu({ ...nu, password: e.target.value })} />
          <FormControlLabel control={<Switch checked={nu.is_admin}
            onChange={(e) => setNu({ ...nu, is_admin: e.target.checked })} />} label="Admin" />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate}>Create</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={!!deleteConfirm} onClose={() => setDeleteConfirm(null)}>
        <DialogTitle>Delete user?</DialogTitle>
        <DialogActions>
          <Button onClick={() => setDeleteConfirm(null)}>Cancel</Button>
          <Button color="error" onClick={() => deleteConfirm && handleDelete(deleteConfirm)}>Delete</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
