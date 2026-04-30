import { useEffect, useState } from "react";
import { Box, Button, TextField, IconButton, Stack, CircularProgress, List, ListItemButton, ListItemText, ListItemIcon, Collapse, Dialog, DialogTitle, DialogActions } from "@mui/material";
import FolderIcon from "@mui/icons-material/Folder";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import UploadIcon from "@mui/icons-material/Upload";
import CreateNewFolderIcon from "@mui/icons-material/CreateNewFolder";
import NoteAddIcon from "@mui/icons-material/NoteAdd";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import DescriptionIcon from "@mui/icons-material/Description";
import UnfoldLessIcon from "@mui/icons-material/UnfoldLess";
import CodeIcon from "@mui/icons-material/Code";
import ImageIcon from "@mui/icons-material/Image";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import ArticleIcon from "@mui/icons-material/Article";
import { useToast } from "../hooks/useToast";
import api from "../api/client";

function fileIcon(name: string): React.ReactNode {
  const ext = name.split(".").pop()?.toLowerCase();
  const iconMap: Record<string, React.ReactNode> = {
    ts: <CodeIcon fontSize="small" />, tsx: <CodeIcon fontSize="small" />, js: <CodeIcon fontSize="small" />, jsx: <CodeIcon fontSize="small" />,
    py: <CodeIcon fontSize="small" />, go: <CodeIcon fontSize="small" />, rs: <CodeIcon fontSize="small" />, java: <CodeIcon fontSize="small" />,
    css: <CodeIcon fontSize="small" />, html: <CodeIcon fontSize="small" />, json: <CodeIcon fontSize="small" />, yaml: <CodeIcon fontSize="small" />, yml: <CodeIcon fontSize="small" />,
    png: <ImageIcon fontSize="small" />, jpg: <ImageIcon fontSize="small" />, jpeg: <ImageIcon fontSize="small" />, gif: <ImageIcon fontSize="small" />, svg: <ImageIcon fontSize="small" />,
    pdf: <PictureAsPdfIcon fontSize="small" />,
    md: <ArticleIcon fontSize="small" />, txt: <ArticleIcon fontSize="small" />,
  };
  return iconMap[ext || ""] || <InsertDriveFileIcon fontSize="small" />;
}

interface Props {
  refreshKey: number;
  workerId?: string;
  onFileSelect?: (path: string, name: string) => void;
  onRefresh?: () => void;
}

interface TreeNode {
  name: string; path: string; type: "file" | "directory"; size: number;
  children?: TreeNode[]; loaded?: boolean; expanded?: boolean;
}

function fmtSize(bytes: number): string {
  if (bytes >= 1073741824) return `${(bytes / 1073741824).toFixed(1)} GB`;
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

export default function FileTree({ refreshKey, workerId, onFileSelect, onRefresh }: Props) {
  const [nodes, setNodes] = useState<TreeNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [addingType, setAddingType] = useState<"file" | "folder">("file");
  const [newName, setNewName] = useState("");
  const [newFileDir, setNewFileDir] = useState("/");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [gitFiles, setGitFiles] = useState<Record<string, string>>({});
  const { success, error } = useToast();

  useEffect(() => {
    setLoading(true); setNodes([]);
    loadDir("/").then((data) => { setNodes(data); setLoading(false); });
  }, [refreshKey]);

  useEffect(() => {
    if (!workerId) { setGitFiles({}); return; }
    api.get("/containers/git-status", { params: { worker_id: workerId } }).then(({ data }) => {
      const map: Record<string, string> = {};
      for (const f of data.data?.files || []) map[f.file] = f.status;
      setGitFiles(map);
    }).catch(() => setGitFiles({}));
  }, [refreshKey, workerId]);

  async function loadDir(path: string): Promise<TreeNode[]> {
    try {
      const { data } = await api.get("/containers/files", { params: { path } });
      return data.data.entries.map((e: { name: string; type: string; size: number }) => ({
        name: e.name, type: e.type, size: e.size,
        path: path === "/" ? `/${e.name}` : `${path}/${e.name}`,
        loaded: e.type === "file", expanded: false,
        children: e.type === "directory" ? [] : undefined,
      }));
    } catch { return []; }
  }

  async function toggleExpand(node: TreeNode) {
    if (node.type === "file") return;
    if (node.expanded) { toggleNode(nodes, node.path, false); setNodes([...nodes]); return; }
    if (!node.loaded && node.children) {
      const children = await loadDir(node.path);
      setChildren(nodes, node.path, children);
    }
    toggleNode(nodes, node.path, true);
    setNodes([...nodes]);
  }

  function setChildren(list: TreeNode[], path: string, children: TreeNode[]): void {
    for (const n of list) {
      if (n.path === path) { n.children = children; n.loaded = true; return; }
      if (n.children) setChildren(n.children, path, children);
    }
  }

  function toggleNode(list: TreeNode[], path: string, expanded: boolean): void {
    for (const n of list) {
      if (n.path === path) { n.expanded = expanded; return; }
      if (n.children) toggleNode(n.children, path, expanded);
    }
  }

  async function handleNewItem() {
    if (!newName.trim()) return;
    const basePath = newFileDir === "/" ? `/${newName}` : `${newFileDir}/${newName}`;
    try {
      if (addingType === "folder") {
        await api.post("/containers/files/write", { path: basePath + "/.gitkeep", content: "" });
        success("Folder created");
      } else {
        await api.post("/containers/files/write", { path: basePath, content: "" });
        success("File created");
      }
      setAdding(false); setNewName(""); onRefresh?.();
    } catch { error("Failed to create"); }
  }

  async function handleDelete(path: string) {
    setConfirmDelete(null);
    try { await api.delete("/containers/files/delete", { params: { path } }); success("Deleted"); onRefresh?.(); }
    catch { error("Failed to delete"); }
  }

  async function handleRenameSave() {
    if (!renaming || !renameValue.trim()) { setRenaming(null); return; }
    const oldName = renaming.split("/").pop() || "";
    if (renameValue === oldName) { setRenaming(null); return; }
    try {
      await api.post("/containers/files/rename", null, { params: { path: renaming, new_name: renameValue } });
      success("Renamed"); onRefresh?.();
    } catch { error("Rename failed"); }
    setRenaming(null);
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return;
    const form = new FormData(); form.append("file", file);
    try { await api.post("/containers/files/upload", form, { params: { path: selectedPath || "/" } }); success("Uploaded"); onRefresh?.(); }
    catch { error("Upload failed"); }
  }

  function renderNode(node: TreeNode, depth: number): React.ReactNode {
    const isDir = node.type === "directory";
    return (
      <Box key={node.path}>
        <ListItemButton
          dense
          selected={selectedPath === node.path}
          onClick={() => {
            setSelectedPath(node.path);
            if (isDir) toggleExpand(node);
            else if (onFileSelect) onFileSelect(node.path, node.name);
          }}
          sx={{ pl: 1 + depth * 2 }}
        >
          <ListItemIcon sx={{ minWidth: 24 }}>
            {isDir ? (node.expanded ? <FolderOpenIcon fontSize="small" color="primary" /> : <FolderIcon fontSize="small" />) : fileIcon(node.name)}
          </ListItemIcon>
          <ListItemText
            primary={
              <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                {isDir ? node.name : `${node.name} (${fmtSize(node.size)})`}
                {gitFiles[node.path] && (
                  <Box component="span" sx={{
                    width: 8, height: 8, borderRadius: "50%", flexShrink: 0,
                    bgcolor: gitFiles[node.path] === "M" ? "#faad14" : gitFiles[node.path] === "??" ? "#ff4d4f" : "#52c41a",
                  }} title={`Git: ${gitFiles[node.path]}`} />
                )}
              </Box>
            }
            primaryTypographyProps={{ fontSize: 13, noWrap: true }}
          />
        </ListItemButton>
        {isDir && node.children && (
          <Collapse in={node.expanded}>
            {node.children.map((child) => renderNode(child, depth + 1))}
          </Collapse>
        )}
      </Box>
    );
  }

  return (
    <Box onDrop={async (e: React.DragEvent) => {
      e.preventDefault();
      const items = e.dataTransfer.items;
      if (!items.length) return;
      const basePath = selectedPath || "/";
      let count = 0;

      async function uploadEntry(entry: FileSystemEntry, parentPath: string) {
        if (entry.isFile) {
          const file = await new Promise<File>((resolve) => (entry as FileSystemFileEntry).file(resolve));
          const form = new FormData(); form.append("file", file);
          await api.post("/containers/files/upload", form, { params: { path: parentPath } });
          count++;
        } else if (entry.isDirectory) {
          const dirPath = parentPath === "/" ? `/${entry.name}` : `${parentPath}/${entry.name}`;
          const reader = (entry as FileSystemDirectoryEntry).createReader();
          const readAll = (): Promise<FileSystemEntry[]> => new Promise((resolve) => {
            const all: FileSystemEntry[] = [];
            (function read() { reader.readEntries((entries) => { if (entries.length) { all.push(...entries); read(); } else resolve(all); }); })();
          });
          const children = await readAll();
          for (const child of children) await uploadEntry(child, dirPath);
        }
      }

      try {
        for (let i = 0; i < items.length; i++) {
          const entry = items[i].webkitGetAsEntry?.();
          if (entry) await uploadEntry(entry, basePath);
        }
        if (count > 0) { success(`Uploaded ${count} file${count > 1 ? "s" : ""}`); onRefresh?.(); }
        else {
          // Fallback: single file drop
          const file = e.dataTransfer.files[0];
          if (file) {
            const form = new FormData(); form.append("file", file);
            await api.post("/containers/files/upload", form, { params: { path: basePath } });
            success(`Uploaded: ${file.name}`); onRefresh?.();
          }
        }
      } catch { error("Upload failed"); }
    }} onDragOver={(e) => e.preventDefault()}>
      <Box sx={{ px: 1, py: 0.5, borderBottom: 1, borderColor: "divider" }}>
        <Stack direction="row" gap={0.5} flexWrap="wrap" alignItems="center">
          <input type="file" id="file-upload" hidden onChange={handleUpload} />
          <input type="file" id="folder-upload" hidden {...{ webkitdirectory: "" } as any} onChange={handleUpload} />
          <IconButton size="small" onClick={() => document.getElementById("file-upload")?.click()} title="Upload File"><UploadIcon fontSize="small" /></IconButton>
          <IconButton size="small" onClick={() => document.getElementById("folder-upload")?.click()} title="Upload Folder"><CreateNewFolderIcon fontSize="small" /></IconButton>
          <IconButton size="small" onClick={() => { setNodes([]); loadDir("/").then(setNodes); }} title="Collapse all"><UnfoldLessIcon fontSize="small" /></IconButton>
          {!adding ? (<>
            <IconButton size="small" onClick={() => { setAdding(true); setAddingType("folder"); setNewFileDir(selectedPath || "/"); setNewName(""); }} title="New Folder">
              <CreateNewFolderIcon fontSize="small" />
            </IconButton>
            <IconButton size="small" onClick={() => { setAdding(true); setAddingType("file"); setNewFileDir(selectedPath || "/"); setNewName(""); }} title="New File">
              <NoteAddIcon fontSize="small" />
            </IconButton>
          </>) : (
            <TextField size="small" placeholder={addingType === "folder" ? "folder name" : "filename"}
              value={newName} onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleNewItem(); if (e.key === "Escape") setAdding(false); }}
              onBlur={() => { if (!newName) setAdding(false); }}
              autoFocus sx={{ width: 140 }} />
          )}
          {selectedPath && (<>
            <IconButton size="small" onClick={() => { navigator.clipboard.writeText(selectedPath); success("Path copied"); }} title="Copy path"><ContentCopyIcon fontSize="small" /></IconButton>
            <IconButton size="small" onClick={() => { setRenaming(selectedPath); setRenameValue(selectedPath.split("/").pop() || ""); }} title="Rename"><EditIcon fontSize="small" /></IconButton>
            <IconButton size="small" onClick={() => window.open(`/file-view?path=${encodeURIComponent(selectedPath)}&worker_id=${workerId || ""}`, "_blank")} title="Open in Viewer"><DescriptionIcon fontSize="small" /></IconButton>
            <IconButton size="small" onClick={() => {
              const params = new URLSearchParams({ path: selectedPath });
              if (workerId) params.set("worker_id", workerId);
              window.open(`/api/containers/files/download?${params}`, "_blank");
            }} title="Download"><DownloadIcon fontSize="small" /></IconButton>
            <IconButton size="small" color="error" onClick={() => setConfirmDelete(selectedPath)} title="Delete"><DeleteIcon fontSize="small" /></IconButton>
          </>)}
        </Stack>
      </Box>
      {loading && nodes.length === 0 ? (
        <CircularProgress size={16} sx={{ display: "block", mx: "auto", my: 2 }} />
      ) : (
        <List dense disablePadding>
          {nodes.map((node) => renderNode(node, 0))}
        </List>
      )}

      <Dialog open={!!renaming} onClose={() => setRenaming(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Rename</DialogTitle>
        <DialogActions sx={{ p: 2 }}>
          <TextField size="small" fullWidth autoFocus value={renameValue} onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleRenameSave(); if (e.key === "Escape") setRenaming(null); }} />
          <Button onClick={handleRenameSave}>Save</Button>
          <Button onClick={() => setRenaming(null)}>Cancel</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!confirmDelete} onClose={() => setConfirmDelete(null)}>
        <DialogTitle>Delete "{confirmDelete?.split("/").pop()}"?</DialogTitle>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(null)}>Cancel</Button>
          <Button color="error" onClick={() => confirmDelete && handleDelete(confirmDelete)}>Delete</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
