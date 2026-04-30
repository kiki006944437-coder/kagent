import { useEffect, useState } from "react";
import { Button, Table, TableBody, TableRow, TableCell, TableContainer, Paper, TableHead, Chip, Stack, Tabs, Tab, Dialog, DialogTitle, DialogContent, DialogActions, TextField, Select, MenuItem, Typography, Box, IconButton, InputLabel, FormControl } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import RefreshIcon from "@mui/icons-material/Refresh";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { useToast } from "../hooks/useToast";
import api from "../api/client";

interface RepoAuthItem { id: string; name: string; auth_type: string; has_ssh_key: boolean; has_http_token: boolean; http_username: string | null; }
interface RepoItem { id: string; name: string; url: string; branch: string; auth_id: string | null; status: string; status_msg: string | null; clone_depth: number; }

const statusColors: Record<string, "success" | "warning" | "default" | "error"> = { ok: "success", readonly: "warning", unverified: "default", error: "error" };

export default function RepoPage() {
  const [auths, setAuths] = useState<RepoAuthItem[]>([]);
  const [repos, setRepos] = useState<RepoItem[]>([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [repoOpen, setRepoOpen] = useState(false);
  const [tab, setTab] = useState(0);
  const [authType, setAuthType] = useState<"ssh" | "http_token">("ssh");
  const [authName, setAuthName] = useState("");
  const [sshKey, setSshKey] = useState("");
  const [httpToken, setHttpToken] = useState("");
  const [httpUser, setHttpUser] = useState("");
  const [repoName, setRepoName] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [repoBranch, setRepoBranch] = useState("main");
  const [repoAuthId, setRepoAuthId] = useState<string | null>(null);
  const [repoDepth, setRepoDepth] = useState(1);
  const [verifying, setVerifying] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: "auth" | "repo"; id: string } | null>(null);
  const { success, error } = useToast();

  async function fetchAll() {
    try {
      const [aRes, rRes] = await Promise.all([
        api.get("/repo/auth"), api.get("/repo/list"),
      ]);
      setAuths(aRes.data.data?.auths || []);
      setRepos(rRes.data.data?.repos || []);
    } catch { /* ignore */ }
  }

  useEffect(() => { fetchAll(); }, []);

  async function handleCreateAuth() {
    try {
      await api.post("/repo/auth", {
        name: authName, auth_type: authType,
        ssh_private_key: authType === "ssh" ? sshKey : null,
        http_token: authType === "http_token" ? httpToken : null,
        http_username: authType === "http_token" ? httpUser : null,
      });
      success("Credential created");
      setAuthOpen(false); setAuthName(""); setSshKey(""); setHttpToken(""); setHttpUser(""); setAuthType("ssh");
      fetchAll();
    } catch (e: any) { error(e.response?.data?.detail || "Failed"); }
  }

  async function handleCreateRepo() {
    try {
      await api.post("/repo/create", {
        name: repoName, url: repoUrl, branch: repoBranch,
        auth_id: repoAuthId || undefined, clone_depth: repoDepth,
      });
      success("Repo added");
      setRepoOpen(false); setRepoName(""); setRepoUrl(""); setRepoBranch("main"); setRepoAuthId(null); setRepoDepth(1);
      fetchAll();
    } catch (e: any) { error(e.response?.data?.detail || "Failed"); }
  }

  async function handleVerify(repoId: string) {
    setVerifying(repoId);
    try {
      const { data } = await api.post(`/repo/${repoId}/verify`);
      const d = data.data;
      // Use info-level toast pattern
      success(`Verification: ${d.status} — ${d.message.slice(0, 100)}`);
      fetchAll();
    } catch (e: any) { error(e.response?.data?.detail || "Verify failed"); }
    finally { setVerifying(null); }
  }

  async function handleDeleteAuth(id: string) { setDeleteConfirm(null); try { await api.delete(`/repo/auth/${id}`); success("Deleted"); fetchAll(); } catch { error("Failed"); } }
  async function handleDeleteRepo(id: string) { setDeleteConfirm(null); try { await api.delete(`/repo/${id}`); success("Deleted"); fetchAll(); } catch { error("Failed"); } }

  return (
    <Box>
      <Tabs value={tab} onChange={(_, v) => setTab(v as number)} sx={{ mb: 2 }}>
        <Tab label="Repositories" />
        <Tab label="Credentials" />
      </Tabs>

      {tab === 0 ? (
        <Box>
          <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => setRepoOpen(true)}>Add Repo</Button>
            <Button startIcon={<RefreshIcon />} onClick={fetchAll}>Refresh</Button>
          </Stack>
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>URL</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Branch</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {repos.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.name}</TableCell>
                    <TableCell><code style={{ fontSize: 11 }}>{r.url}</code></TableCell>
                    <TableCell>{r.branch}</TableCell>
                    <TableCell>
                      <Chip label={`${r.status}${r.status_msg ? ` — ${r.status_msg.slice(0, 50)}` : ""}`} color={statusColors[r.status] || "default"} size="small" />
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" gap={0.5}>
                        <Button size="small" startIcon={<CheckCircleIcon />} loading={verifying === r.id}
                          onClick={() => handleVerify(r.id)}>Verify</Button>
                        <IconButton size="small" color="error" onClick={() => setDeleteConfirm({ type: "repo", id: r.id })}><DeleteIcon fontSize="small" /></IconButton>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      ) : (
        <Box>
          <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAuthOpen(true)}>Add Credential</Button>
            <Button startIcon={<RefreshIcon />} onClick={fetchAll}>Refresh</Button>
          </Stack>
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Type</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Details</TableCell>
                  <TableCell sx={{ fontWeight: 600 }} />
                </TableRow>
              </TableHead>
              <TableBody>
                {auths.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>{a.name}</TableCell>
                    <TableCell><Chip label={a.auth_type} size="small" /></TableCell>
                    <TableCell>
                      <Typography variant="caption" color="text.disabled">
                        {a.auth_type === "ssh" ? `SSH Key: ${a.has_ssh_key ? "✓" : "✗"}` : `HTTP: ${a.http_username || "token"} ${a.has_http_token ? "✓" : "✗"}`}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <IconButton size="small" color="error" onClick={() => setDeleteConfirm({ type: "auth", id: a.id })}><DeleteIcon fontSize="small" /></IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      )}

      {/* Create Auth Dialog */}
      <Dialog open={authOpen} onClose={() => setAuthOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Credential</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Name" value={authName} onChange={(e) => setAuthName(e.target.value)} placeholder="e.g. github-key" size="small" fullWidth />
            <FormControl size="small" fullWidth>
              <InputLabel>Type</InputLabel>
              <Select value={authType} label="Type" onChange={(e) => setAuthType(e.target.value as "ssh" | "http_token")}>
                <MenuItem value="ssh">SSH Key</MenuItem>
                <MenuItem value="http_token">HTTP Token</MenuItem>
              </Select>
            </FormControl>
            {authType === "ssh" ? (
              <TextField label="SSH Private Key" multiline rows={6} value={sshKey} onChange={(e) => setSshKey(e.target.value)} placeholder="-----BEGIN OPENSSH PRIVATE KEY-----" size="small" fullWidth />
            ) : (
              <>
                <TextField label="Username (optional)" value={httpUser} onChange={(e) => setHttpUser(e.target.value)} placeholder="oauth2 or username" size="small" fullWidth />
                <TextField label="Token" type="password" value={httpToken} onChange={(e) => setHttpToken(e.target.value)} placeholder="ghp_... or x-access-token" size="small" fullWidth />
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAuthOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreateAuth}>Create</Button>
        </DialogActions>
      </Dialog>

      {/* Create Repo Dialog */}
      <Dialog open={repoOpen} onClose={() => setRepoOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Repository</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Name" value={repoName} onChange={(e) => setRepoName(e.target.value)} placeholder="e.g. my-project" size="small" fullWidth />
            <TextField label="Git URL" value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} placeholder="git@github.com:user/repo.git or https://..." size="small" fullWidth />
            <TextField label="Branch" value={repoBranch} onChange={(e) => setRepoBranch(e.target.value)} placeholder="main" size="small" fullWidth />
            <FormControl size="small" fullWidth>
              <InputLabel>Credential</InputLabel>
              <Select value={repoAuthId || ""} label="Credential" onChange={(e) => setRepoAuthId(e.target.value || null)}>
                <MenuItem value="">None (public repo)</MenuItem>
                {auths.map((a) => (
                  <MenuItem key={a.id} value={a.id}>{a.name} ({a.auth_type})</MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField label="Clone Depth" type="number" value={repoDepth} onChange={(e) => setRepoDepth(Number(e.target.value))} size="small" fullWidth inputProps={{ min: 1, max: 100 }} />
          </Stack>
          <Typography variant="caption" color="text.disabled" sx={{ mt: 1, display: "block" }}>After saving, click "Verify" to test clone and push access.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRepoOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreateRepo}>Create</Button>
        </DialogActions>
      </Dialog>

      {/* Delete confirmation */}
      <Dialog open={!!deleteConfirm} onClose={() => setDeleteConfirm(null)}>
        <DialogTitle>Delete?</DialogTitle>
        <DialogActions>
          <Button onClick={() => setDeleteConfirm(null)}>Cancel</Button>
          <Button color="error" onClick={() => { if (!deleteConfirm) return; deleteConfirm.type === "auth" ? handleDeleteAuth(deleteConfirm.id) : handleDeleteRepo(deleteConfirm.id); }}>Delete</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
