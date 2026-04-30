import { useEffect, useState } from "react";
import { Table, TableBody, TableRow, TableCell, TableContainer, Paper, TableHead, Chip, Stack, Button, Dialog, DialogTitle, DialogActions, Typography, Box } from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import PauseCircleIcon from "@mui/icons-material/PauseCircle";
import { useToast } from "../../hooks/useToast";
import api from "../../api/client";

interface ContainerInfo {
  id: string; user_id: string; username: string; status: string;
  container_id: string | null; port: number | null; image_tag: string | null;
  uptime: string | null; created_at: string;
}

export default function ContainerList() {
  const [containers, setContainers] = useState<ContainerInfo[]>([]);
  const [refreshed, setRefreshed] = useState("");
  const [stopConfirm, setStopConfirm] = useState<string | null>(null);
  const { success, error } = useToast();

  async function fetch() {
    try {
      const { data } = await api.get("/admin/containers");
      setContainers(data.data.containers);
      setRefreshed(new Date().toLocaleTimeString());
    } catch { error("Failed"); }
  }

  useEffect(() => { fetch(); }, []);

  const colors: Record<string, "success" | "error" | "warning" | "primary" | "default"> = {
    running: "success", stopped: "error", error: "warning", creating: "primary",
  };

  async function handleStop(userId: string) {
    setStopConfirm(null);
    try { await api.post(`/admin/containers/${userId}/stop`); success("Stopped"); fetch(); }
    catch { error("Failed"); }
  }

  return (
    <Box>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
        <Button startIcon={<RefreshIcon />} onClick={fetch}>Refresh</Button>
        {refreshed && <Typography variant="caption" color="text.disabled">Updated: {refreshed}</Typography>}
      </Stack>
      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 600 }}>User</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Uptime</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Port</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Container ID</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Image</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Created</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {containers.map((c) => (
              <TableRow key={c.id}>
                <TableCell>{c.username}</TableCell>
                <TableCell><Chip label={c.status} color={colors[c.status] || "default"} size="small" /></TableCell>
                <TableCell>{c.uptime || "-"}</TableCell>
                <TableCell>
                  {c.port ? (
                    <Typography component="span" sx={{ cursor: "pointer", fontFamily: "monospace" }}
                      onClick={() => { navigator.clipboard.writeText(String(c.port)); success("Copied"); }}>
                      {c.port}
                    </Typography>
                  ) : "-"}
                </TableCell>
                <TableCell>
                  {c.container_id ? (
                    <Typography component="span" variant="caption" sx={{ cursor: "pointer", fontFamily: "monospace", fontSize: 12 }}
                      onClick={() => { navigator.clipboard.writeText(c.container_id!); success("Copied"); }}>
                      {c.container_id.slice(0, 12)}...
                    </Typography>
                  ) : "-"}
                </TableCell>
                <TableCell sx={{ maxWidth: 150, overflow: "hidden", textOverflow: "ellipsis" }}>{c.image_tag}</TableCell>
                <TableCell>{c.created_at ? new Date(c.created_at).toLocaleString() : "-"}</TableCell>
                <TableCell>
                  {c.status === "running" && (
                    <Button size="small" color="error" startIcon={<PauseCircleIcon />}
                      onClick={() => setStopConfirm(c.user_id)}>Stop</Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Dialog open={!!stopConfirm} onClose={() => setStopConfirm(null)}>
        <DialogTitle>Stop this container?</DialogTitle>
        <DialogActions>
          <Button onClick={() => setStopConfirm(null)}>Cancel</Button>
          <Button color="error" onClick={() => stopConfirm && handleStop(stopConfirm)}>Stop</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
