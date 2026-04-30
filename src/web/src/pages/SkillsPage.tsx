import { useEffect, useState, useRef } from "react";
import { Button, Table, TableBody, TableRow, TableCell, TableContainer, Paper, TableHead, Chip, Stack, Card, CardContent, Tooltip, TextField, Dialog, DialogTitle, DialogContent, DialogActions, Typography, Box, IconButton } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import RefreshIcon from "@mui/icons-material/Refresh";
import UploadIcon from "@mui/icons-material/Upload";
import InboxIcon from "@mui/icons-material/Inbox";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import { useToast } from "../hooks/useToast";
import api from "../api/client";

interface Skill {
  id: string; name: string; sha256: string; description: string | null;
  file_count: number; created_at: string | null;
}
interface SkillGroup {
  id: string; name: string; description: string | null;
  skill_ids: string[]; created_at: string | null;
}

export default function SkillsPage() {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [groups, setGroups] = useState<SkillGroup[]>([]);
  const [activeGroup, setActiveGroup] = useState("default");
  const [uploading, setUploading] = useState(false);
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishTitle, setPublishTitle] = useState("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { success, error } = useToast();

  async function fetchAll() {
    try {
      const [sRes, gRes] = await Promise.all([
        api.get("/skills/list"),
        api.get("/skills/groups"),
      ]);
      setSkills(sRes.data.data?.skills || []);
      setGroups(gRes.data.data?.groups || []);
    } catch { /* ignore */ }
  }

  useEffect(() => { fetchAll(); }, []);

  async function handleUpload(file: File) {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      await api.post("/skills/upload", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      success(`Uploaded: ${file.name}`);
      fetchAll();
      if (fileRef.current) fileRef.current.value = "";
    } catch (e: any) {
      error(e.response?.data?.detail || "Upload failed");
    } finally { setUploading(false); }
  }

  async function handleDelete(id: string) {
    setDeleteConfirmId(null);
    try {
      await api.delete(`/skills/${id}`);
      success("Deleted");
      fetchAll();
    } catch { error("Delete failed"); }
  }

  const currentGroup = groups.find((g) => g.name === activeGroup);
  const groupSkills = skills.filter((s) => currentGroup?.skill_ids?.includes(s.id));

  async function handleAddToGroup(skillId: string) {
    const ids = [...(currentGroup?.skill_ids || []), skillId];
    try {
      await api.post("/skills/groups", { name: activeGroup, skill_ids: ids });
      success("Added to group");
      fetchAll();
    } catch { error("Failed"); }
  }

  async function handleRemoveFromGroup(skillId: string) {
    const ids = (currentGroup?.skill_ids || []).filter((id) => id !== skillId);
    try {
      await api.post("/skills/groups", { name: activeGroup, skill_ids: ids });
      success("Removed from group");
      fetchAll();
    } catch { error("Failed"); }
  }

  async function handleCreateGroup() {
    const n = newGroupName.trim();
    if (!n) return;
    try {
      await api.post("/skills/groups", { name: n, skill_ids: [] });
      setActiveGroup(n);
      setNewGroupOpen(false);
      fetchAll();
    } catch (e: any) { error(e.response?.data?.detail || "Failed"); }
  }

  async function handleDeleteGroup(name: string) {
    try {
      await api.delete(`/skills/groups/${name}`);
      setActiveGroup("default");
      fetchAll();
    } catch (e: any) { error(e.response?.data?.detail || "Failed"); }
  }

  async function handlePublishConfirm() {
    try {
      const { data } = await api.post("/ext/publish", {
        item_type: "skill", name: activeGroup,
        title: publishTitle || activeGroup,
        description: `Skill group: ${activeGroup}`,
      });
      success(data.data?.message || "Published to Extensions");
      setPublishOpen(false);
    } catch (e: any) { error(e.response?.data?.detail || "Failed"); }
  }

  return (
    <Box>
      <Card sx={{ mb: 2 }}>
        <CardContent sx={{ py: 1, "&:last-child": { pb: 1 } }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Stack direction="row" spacing={1} alignItems="center">
              <input type="file" ref={fileRef} hidden
                accept=".tar.gz,.tgz,.zip,.md"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUpload(f); }} />
              <Button variant="contained" startIcon={<UploadIcon />} loading={uploading}
                onClick={() => fileRef.current?.click()}>
                Upload Skill
              </Button>
              <Typography variant="caption" color="text.disabled">Supports .tar.gz, .zip, .md (max 50MB)</Typography>
            </Stack>
            <Stack direction="row" spacing={1}>
              <Button startIcon={<CloudUploadIcon />} onClick={() => { setPublishTitle(activeGroup); setPublishOpen(true); }}>Publish</Button>
              <Button startIcon={<RefreshIcon />} onClick={fetchAll}>Refresh</Button>
              <Button startIcon={<AddIcon />} onClick={() => { setNewGroupName(""); setNewGroupOpen(true); }}>New Group</Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      <Stack direction="row" spacing={1} sx={{ mb: 1.5 }} flexWrap="wrap">
        <Typography variant="body2" fontWeight={600}>Groups:</Typography>
        {groups.map((g) => (
          <Chip
            key={g.name}
            label={`${g.name} (${g.skill_ids.length})`}
            color={g.name === activeGroup ? "primary" : "default"}
            variant={g.name === activeGroup ? "filled" : "outlined"}
            onClick={() => setActiveGroup(g.name)}
            onDelete={g.name !== "default" ? () => handleDeleteGroup(g.name) : undefined}
          />
        ))}
      </Stack>

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
            <Typography variant="subtitle1">Skills in "{activeGroup}"</Typography>
            <Typography variant="caption" color="text.disabled">{groupSkills.length} skills</Typography>
          </Stack>
          {groupSkills.length === 0 ? (
            <Box sx={{ textAlign: "center", py: 3, color: "text.disabled" }}>
              <InboxIcon sx={{ fontSize: 32 }} />
              <Typography>No skills in this group. Upload skills and add them below.</Typography>
            </Box>
          ) : (
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Files</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>SHA256</TableCell>
                    <TableCell sx={{ fontWeight: 600 }} />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {groupSkills.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell>{s.name}</TableCell>
                      <TableCell>{s.file_count}</TableCell>
                      <TableCell><code style={{ fontSize: 10 }}>{s.sha256.slice(0, 12)}...</code></TableCell>
                      <TableCell>
                        <Button size="small" color="error" onClick={() => handleRemoveFromGroup(s.id)}>Remove</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
            <Typography variant="subtitle1">All Uploaded Skills</Typography>
            <Typography variant="caption" color="text.disabled">{skills.length} total</Typography>
          </Stack>
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Files</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Uploaded</TableCell>
                  <TableCell sx={{ fontWeight: 600 }} />
                </TableRow>
              </TableHead>
              <TableBody>
                {skills.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>{s.name}</TableCell>
                    <TableCell>{s.file_count}</TableCell>
                    <TableCell>{s.created_at ? new Date(s.created_at).toLocaleDateString() : "-"}</TableCell>
                    <TableCell>
                      <Stack direction="row" gap={0.5}>
                        {!currentGroup?.skill_ids?.includes(s.id) && (
                          <Button size="small" onClick={() => handleAddToGroup(s.id)}>Add to Group</Button>
                        )}
                        <IconButton size="small" color="error" onClick={() => setDeleteConfirmId(s.id)}><DeleteIcon fontSize="small" /></IconButton>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      <Dialog open={newGroupOpen} onClose={() => setNewGroupOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>New Skill Group</DialogTitle>
        <DialogContent>
          <TextField placeholder="Group name" fullWidth autoFocus
            value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleCreateGroup()} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNewGroupOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreateGroup}>Create</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={publishOpen} onClose={() => setPublishOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Publish to Extensions</DialogTitle>
        <DialogContent>
          <TextField placeholder="Publication title" fullWidth autoFocus
            value={publishTitle} onChange={(e) => setPublishTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handlePublishConfirm()} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPublishOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handlePublishConfirm}>Publish</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!deleteConfirmId} onClose={() => setDeleteConfirmId(null)}>
        <DialogTitle>Delete skill?</DialogTitle>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmId(null)}>Cancel</Button>
          <Button color="error" onClick={() => deleteConfirmId && handleDelete(deleteConfirmId)}>Delete</Button>
        </DialogActions>
      </Dialog>

      <Card sx={{ mt: 2 }}>
        <CardContent>
          <Typography variant="subtitle1">Skills Hub</Typography>
          <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
            <a href="https://openskills.io" target="_blank" rel="noopener">openskills.io</a>
            <span>|</span>
            <a href="https://github.com/topics/claude-code-skills" target="_blank" rel="noopener">GitHub: claude-code-skills</a>
            <span>|</span>
            <a href="https://platform.openai.com/docs/guides/prompt-engineering" target="_blank" rel="noopener">Prompt Engineering Guide</a>
            <span>|</span>
            <Tooltip title="Install from URL: openskills install <url>">
              <Chip label="openskills install" color="primary" variant="outlined" size="small" />
            </Tooltip>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
