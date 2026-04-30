import { useEffect, useState } from "react";
import { Button, Table, TableBody, TableRow, TableCell, TableContainer, Paper, TableHead, Dialog, DialogTitle, DialogContent, DialogActions, TextField, Stack, Chip, Box, Typography, IconButton, Tooltip } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import RefreshIcon from "@mui/icons-material/Refresh";
import InfoIcon from "@mui/icons-material/Info";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import { useToast } from "../hooks/useToast";
import api from "../api/client";
import { loadDraft, clearDraft } from "../hooks/useDraft";

interface EnvGroup {
  id: string;
  name: string;
  vars: Record<string, string>;
  description: string | null;
  created_at: string | null;
}

interface VarPair { key: string; value: string }

export default function EnvEditorPage() {
  const [groups, setGroups] = useState<EnvGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<EnvGroup | null>(null);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [vars, setVars] = useState<VarPair[]>([{ key: "", value: "" }]);
  const { success, error } = useToast();

  async function fetchGroups() {
    setLoading(true);
    try {
      const { data } = await api.get("/env/groups");
      setGroups(data.data?.groups || []);
    } catch { error("Failed to load env groups"); }
    finally { setLoading(false); }
  }

  useEffect(() => { fetchGroups(); }, []);

  function handleEdit(group: EnvGroup) {
    setEditing(group);
    setName(group.name);
    setDesc(group.description || "");
    setVars(Object.entries(group.vars).map(([k, v]) => ({ key: k, value: v })));
    setOpen(true);
  }

  function handleNew() {
    setEditing(null);
    const draft = loadDraft("env-form");
    if (draft && (draft as any).vars) {
      setName((draft as any).name || "");
      setDesc((draft as any).description || "");
      setVars((draft as any).vars || [{ key: "", value: "" }]);
    } else {
      setName("");
      setDesc("");
      setVars([{ key: "", value: "" }]);
    }
    setOpen(true);
  }

  async function handleSave() {
    const v = vars.filter((v) => v.key.trim());
    try {
      await api.post("/env/groups", {
        name,
        description: desc,
        vars: v,
      });
      success(editing ? "Updated" : "Created");
      clearDraft("env-form");
      setOpen(false);
      fetchGroups();
    } catch (e: any) {
      error(e.response?.data?.detail || "Failed to save");
    }
  }

  async function handleDelete(name: string) {
    try {
      await api.delete(`/env/groups/${name}`);
      success("Deleted");
      fetchGroups();
    } catch (e: any) { error(e.response?.data?.detail || "Failed"); }
  }

  async function handleCopy(group: EnvGroup) {
    try {
      await api.post("/env/groups/copy", { source_name: group.name, target_name: group.name + "-copy" });
      success("Copied");
      fetchGroups();
    } catch (e: any) { error(e.response?.data?.detail || "Failed"); }
  }

  async function handlePublish(group: EnvGroup) {
    try {
      const { data } = await api.post("/ext/publish", {
        item_type: "env", name: group.name, title: group.name, description: group.description,
      });
      success(data.data?.message || "Published to Extensions");
    } catch (e: any) { error(e.response?.data?.detail || "Failed"); }
  }

  const isSensitive = (k: string) => /(KEY|TOKEN|SECRET|PASSWORD|AUTH|PWD|CRED)/i.test(k);

  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
        <Button variant="contained" startIcon={<AddIcon />} onClick={handleNew}>New Group</Button>
        <Button startIcon={<RefreshIcon />} onClick={fetchGroups}>Refresh</Button>
        <Tooltip title="Env vars from the selected group are injected when a worker starts or a new terminal tab is opened. Running terminals are not affected by env changes.">
          <Chip icon={<InfoIcon />} label="How env works" color="primary" variant="outlined" size="small" />
        </Tooltip>
      </Stack>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Description</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Created</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Variables</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={5} align="center">Loading...</TableCell></TableRow>
            ) : groups.length === 0 ? (
              <TableRow><TableCell colSpan={5} align="center">No env groups yet</TableCell></TableRow>
            ) : (
              groups.map((g) => (
                <TableRow key={g.id}>
                  <TableCell><strong>{g.name}</strong></TableCell>
                  <TableCell>{g.description || "-"}</TableCell>
                  <TableCell>{g.created_at ? new Date(g.created_at).toLocaleDateString() : "-"}</TableCell>
                  <TableCell>
                    <Stack direction="row" gap={0.5} flexWrap="wrap">
                      {Object.keys(g.vars).length === 0 ? (
                        <Typography variant="caption" color="text.disabled">empty</Typography>
                      ) : (
                        Object.entries(g.vars).map(([k, v]) => (
                          <Chip key={k} label={`${k}=${isSensitive(k) ? "••••••" : v}`} size="small" variant="outlined" />
                        ))
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" gap={0.5}>
                      <Button size="small" onClick={() => handleEdit(g)}>Edit</Button>
                      <IconButton size="small" onClick={() => handleCopy(g)}><ContentCopyIcon fontSize="small" /></IconButton>
                      <IconButton size="small" onClick={() => handlePublish(g)} title="Publish"><CloudUploadIcon fontSize="small" /></IconButton>
                      {g.name !== "default" && (
                        <IconButton size="small" color="error" onClick={() => handleDelete(g.name)}><DeleteIcon fontSize="small" /></IconButton>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editing ? `Edit: ${editing.name}` : "New Env Group"}</DialogTitle>
        <DialogContent>
          <TextField label="Group Name" fullWidth margin="normal" size="small"
            value={name} onChange={(e) => setName(e.target.value)}
            disabled={!!editing} placeholder="e.g. production, staging, dev" required />
          <TextField label="Description" fullWidth margin="normal" size="small"
            value={desc} onChange={(e) => setDesc(e.target.value)}
            placeholder="What is this group for?" />
          <Typography variant="body2" sx={{ mt: 2, mb: 1, fontWeight: 600 }}>Variables</Typography>
          {vars.map((v, i) => (
            <Stack key={i} direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
              <TextField size="small" placeholder="KEY" value={v.key}
                onChange={(e) => { const n = [...vars]; n[i] = { ...n[i], key: e.target.value }; setVars(n); }}
                sx={{ width: 200 }} />
              <Typography>=</Typography>
              <TextField size="small" placeholder="value" value={v.value}
                onChange={(e) => { const n = [...vars]; n[i] = { ...n[i], value: e.target.value }; setVars(n); }}
                sx={{ width: 250 }} />
              <IconButton size="small" color="error" onClick={() => { const n = vars.filter((_, j) => j !== i); setVars(n.length ? n : [{ key: "", value: "" }]); }}>
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Stack>
          ))}
          <Button size="small" onClick={() => setVars([...vars, { key: "", value: "" }])} fullWidth>
            + Add Variable
          </Button>
          <Typography variant="caption" color="text.disabled" sx={{ mt: 1, display: "flex", alignItems: "center", gap: 0.5 }}>
            <InfoIcon fontSize="inherit" /> Running terminals are NOT affected by env changes. Open a new terminal tab to pick up updated env vars.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={!name.trim()}>Save</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
