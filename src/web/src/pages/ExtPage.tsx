import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Table, TableBody, TableRow, TableCell, TableContainer, Paper, TableHead, Chip, Stack, Tabs, Tab, Card, CardContent, Typography, Box, TextField } from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import InputIcon from "@mui/icons-material/Input";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import { useToast } from "../hooks/useToast";
import api from "../api/client";
import { useAuthStore } from "../stores/authStore";

interface Published {
  id: string; user_id?: string; username: string; item_type: string; name: string;
  title: string; description: string | null; created_at: string | null;
}

const typeColors: Record<string, "success" | "primary" | "warning"> = { skill: "success", agent_config: "primary", env: "warning" };
const typeLabels: Record<string, string> = { skill: "Skill", agent_config: "Agent Config", env: "Env Group" };

export default function ExtPage() {
  const [items, setItems] = useState<Published[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState("all");
  const [importing, setImporting] = useState<string | null>(null);
  const [myMode, setMyMode] = useState(false);
  const [search, setSearch] = useState("");
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const { success, error } = useToast();
  const abortRef = useRef<AbortController | null>(null);

  async function fetchItems() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const url = myMode ? "/ext/my" : "/ext/list";
      const { data } = await api.get(url, {
        params: tab !== "all" ? { item_type: tab } : {},
        signal: controller.signal,
      });
      if (!controller.signal.aborted) setItems(data.data?.items || []);
    } catch {
      if (!controller.signal.aborted) setItems([]);
    }
    finally { if (!controller.signal.aborted) setLoading(false); }
  }

  useEffect(() => { fetchItems(); }, [tab, myMode]);

  async function handleImport(pub: Published) {
    setImporting(pub.id);
    try {
      const { data } = await api.post("/ext/import", { published_id: pub.id });
      success(`Imported as "${data.data.imported_as}"`);
    } catch (e: any) {
      error(e.response?.data?.detail || "Import failed");
    } finally { setImporting(null); }
  }

  async function handleUnpublish(pub: Published) {
    try {
      await api.delete(`/ext/publish/${pub.id}`);
      success("Unpublished");
      fetchItems();
    } catch { error("Failed"); }
  }

  const filtered = items.filter((i) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (i.title || "").toLowerCase().includes(q) ||
           (i.description || "").toLowerCase().includes(q) ||
           (i.username || "").toLowerCase().includes(q);
  });

  return (
    <Box>
      <Card sx={{ mb: 2 }}>
        <CardContent sx={{ py: 1, "&:last-child": { pb: 1 } }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="subtitle2"><CloudUploadIcon fontSize="small" sx={{ mr: 0.5 }} />{myMode ? "My Publications" : "Community Extensions"}</Typography>
            <Stack direction="row" spacing={1}>
              <TextField size="small" placeholder="Search..." value={search}
                onChange={(e) => setSearch(e.target.value)} sx={{ width: 180 }} />
              <Button size="small" onClick={() => setMyMode(!myMode)}>
                {myMode ? "Browse All" : "My Publications"}
              </Button>
              <Button startIcon={<RefreshIcon />} loading={loading} onClick={fetchItems}>Refresh</Button>
            </Stack>
          </Stack>
          <Typography variant="caption" color="text.disabled" sx={{ mt: 0.5, display: "block" }}>
            Browse and import skills, agent configs, and env groups shared by other users.
            Sensitive data (tokens, keys, passwords) is automatically stripped before publishing.
          </Typography>
        </CardContent>
      </Card>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 1 }}>
        <Tab value="all" label="All" />
        <Tab value="skill" label="Skills" />
        <Tab value="agent_config" label="Agent Configs" />
        <Tab value="env" label="Env Groups" />
      </Tabs>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 600 }}>Title</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Type</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Author</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Description</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>Published</TableCell>
              <TableCell sx={{ fontWeight: 600 }} />
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                  <Typography color="text.disabled">No extensions yet</Typography>
                  <Stack direction="row" spacing={1} justifyContent="center" sx={{ mt: 1 }}>
                    <Button size="small" onClick={() => navigate("/skills")}>Go to Skills</Button>
                    <Button size="small" onClick={() => navigate("/env")}>Go to Env</Button>
                    <Button size="small" onClick={() => navigate("/agent-config")}>Agent Config</Button>
                  </Stack>
                  <Typography variant="caption" color="text.disabled" sx={{ mt: 1, display: "block" }}>
                    Publish your skills, env groups, or agent configs to share with other users.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>{p.title}</TableCell>
                  <TableCell><Chip label={typeLabels[p.item_type] || p.item_type} color={typeColors[p.item_type]} size="small" /></TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      {p.username}
                      {p.user_id === user?.id && <Chip label="Yours" color="primary" size="small" sx={{ fontSize: 10 }} />}
                    </Stack>
                  </TableCell>
                  <TableCell>{p.description || "-"}</TableCell>
                  <TableCell>{p.created_at ? new Date(p.created_at).toLocaleDateString() : "-"}</TableCell>
                  <TableCell>
                    {myMode ? (
                      <Button size="small" color="error" onClick={() => handleUnpublish(p)}>Unpublish</Button>
                    ) : (
                      <Button size="small" startIcon={<InputIcon />} loading={importing === p.id}
                        onClick={() => handleImport(p)}>Import</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
