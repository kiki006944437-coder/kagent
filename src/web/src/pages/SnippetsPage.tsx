import { useEffect, useState } from "react";
import { Button, Table, TableBody, TableRow, TableCell, TableContainer, Paper, TableHead, Stack, Dialog, DialogTitle, DialogContent, DialogActions, TextField, Typography, Box, IconButton } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { useToast } from "../hooks/useToast";
import api from "../api/client";

interface Snippet {
  id: string; name: string; content: string; created_at: string | null;
}

export default function SnippetsPage() {
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [content, setContent] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const { success, error } = useToast();

  async function fetchAll() {
    setLoading(true);
    try {
      const { data } = await api.get("/snippets");
      setSnippets(data.data?.snippets || []);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }

  useEffect(() => { fetchAll(); }, []);

  async function handleCreate() {
    if (!name.trim() || !content.trim()) return;
    try {
      await api.post("/snippets", { name: name.trim(), content });
      success(`Snippet "${name}" saved`);
      setOpen(false); setName(""); setContent("");
      fetchAll();
    } catch { error("Failed to save"); }
  }

  async function handleDelete(id: string) {
    setDeleteConfirm(null);
    try {
      await api.delete(`/snippets/${id}`);
      success("Deleted");
      fetchAll();
    } catch { error("Delete failed"); }
  }

  return (
    <Box sx={{ maxWidth: 800, mx: "auto" }}>
      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => { setName(""); setContent(""); setOpen(true); }}>
          New Snippet
        </Button>
        <Button onClick={fetchAll} loading={loading}>Refresh</Button>
      </Stack>
      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Preview</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Created</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {snippets.map((s) => (
              <TableRow key={s.id}>
                <TableCell><strong>{s.name}</strong></TableCell>
                <TableCell>
                  <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 400, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {s.content.slice(0, 80)}{s.content.length > 80 ? "..." : ""}
                  </Typography>
                </TableCell>
                <TableCell>{s.created_at ? new Date(s.created_at).toLocaleDateString() : "-"}</TableCell>
                <TableCell>
                  <Stack direction="row" gap={0.5}>
                    <Button size="small" startIcon={<ContentCopyIcon />}
                      onClick={() => { navigator.clipboard.writeText(s.content); success("Copied to clipboard"); }}>
                      Copy
                    </Button>
                    <IconButton size="small" color="error" onClick={() => setDeleteConfirm(s.id)}><DeleteIcon fontSize="small" /></IconButton>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>New Prompt Snippet</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField placeholder="Snippet name (e.g. Code Review)" value={name}
              onChange={(e) => setName(e.target.value)} size="small" fullWidth />
            <TextField placeholder="Your prompt template..." multiline minRows={3} maxRows={10}
              value={content} onChange={(e) => setContent(e.target.value)} size="small" fullWidth
              onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") handleCreate(); }} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!deleteConfirm} onClose={() => setDeleteConfirm(null)}>
        <DialogTitle>Delete?</DialogTitle>
        <DialogActions>
          <Button onClick={() => setDeleteConfirm(null)}>Cancel</Button>
          <Button color="error" onClick={() => deleteConfirm && handleDelete(deleteConfirm)}>Delete</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
