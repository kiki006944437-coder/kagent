import { useEffect, useState } from "react";
import { Tree, Button, Input, message, Popconfirm, Space, Spin } from "antd";
import React from "react";
import { FolderOutlined, FileOutlined, FileAddOutlined, DeleteOutlined, DownloadOutlined, UploadOutlined, EditOutlined, CodeOutlined, FileImageOutlined, FileTextOutlined, FilePdfOutlined, FolderAddOutlined, CompressOutlined, CopyOutlined } from "@ant-design/icons";
import type { DataNode } from "antd/es/tree";
import api from "../api/client";

function fileIcon(name: string): React.ReactNode {
  const ext = name.split(".").pop()?.toLowerCase();
  const iconMap: Record<string, React.ReactNode> = {
    ts: <CodeOutlined />, tsx: <CodeOutlined />, js: <CodeOutlined />, jsx: <CodeOutlined />,
    py: <CodeOutlined />, go: <CodeOutlined />, rs: <CodeOutlined />, java: <CodeOutlined />,
    css: <CodeOutlined />, html: <CodeOutlined />, json: <CodeOutlined />, yaml: <CodeOutlined />, yml: <CodeOutlined />,
    png: <FileImageOutlined />, jpg: <FileImageOutlined />, jpeg: <FileImageOutlined />, gif: <FileImageOutlined />, svg: <FileImageOutlined />,
    pdf: <FilePdfOutlined />,
    md: <FileTextOutlined />, txt: <FileTextOutlined />,
  };
  return iconMap[ext || ""] || <FileOutlined />;
}

interface Props {
  refreshKey: number;
  workerId?: string;
  onFileSelect?: (path: string, name: string) => void;
  onRefresh?: () => void;
}

function fmtSize(bytes: number): string {
  if (bytes >= 1073741824) return `${(bytes / 1073741824).toFixed(1)} GB`;
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

export default function FileTree({ refreshKey, workerId, onFileSelect, onRefresh }: Props) {
  const [tree, setTree] = useState<DataNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [newFileDir, setNewFileDir] = useState("/");
  const [adding, setAdding] = useState(false);
  const [addingType, setAddingType] = useState<"file" | "folder">("file");
  const [newName, setNewName] = useState("");
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [treeKey, setTreeKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setTree([]);
    loadDir("/").then((data) => { setTree(data); setLoading(false); });
  }, [refreshKey]);

  async function loadDir(path: string): Promise<DataNode[]> {
    try {
      const { data } = await api.get("/containers/files", { params: { path } });
      return data.data.entries.map((e: { name: string; type: string; size: number }) => ({
        title: e.type === "file" ? `${e.name} (${fmtSize(e.size)})` : e.name,
        key: path === "/" ? `/${e.name}` : `${path}/${e.name}`,
        icon: e.type === "directory" ? <FolderOutlined /> : fileIcon(e.name),
        isLeaf: e.type === "file",
        ...(e.type === "file" ? {} : { children: [] }),
      }));
    } catch {
      return [];
    }
  }

  async function onLoadData(node: DataNode) {
    if (!node.key || node.children?.length) return;
    const children = await loadDir(node.key as string);
    setTree((prev) => updateTree(prev, node.key as string, children));
  }

  function updateTree(nodes: DataNode[], key: string, children: DataNode[]): DataNode[] {
    return nodes.map((node) => {
      if (node.key === key) return { ...node, children };
      if (node.children) return { ...node, children: updateTree(node.children, key, children) };
      return node;
    });
  }

  async function handleNewFolder() {
    setNewName("");
    setNewFileDir(selectedPath || "/");
    setAddingType("folder");
    setAdding(true);
  }

  async function handleNewItem() {
    if (!newName.trim()) return;
    const basePath = newFileDir === "/" ? `/${newName}` : `${newFileDir}/${newName}`;
    try {
      if (addingType === "folder") {
        await api.post("/containers/files/write", { path: basePath + "/.gitkeep", content: "" });
        message.success("Folder created");
      } else {
        await api.post("/containers/files/write", { path: basePath, content: "" });
        message.success("File created");
      }
      setAdding(false);
      setNewName("");
      onRefresh?.();
    } catch {
      message.error("Failed to create");
    }
  }

  async function handleRenameSave() {
    if (!renaming || !newName.trim()) { setRenaming(null); return; }
    const oldName = renaming.split("/").pop() || "";
    if (newName === oldName) { setRenaming(null); return; }
    try {
      await api.post("/containers/files/rename", null, { params: { path: renaming, new_name: newName } });
      message.success("Renamed");
      onRefresh?.();
    } catch { message.error("Rename failed"); }
    setRenaming(null);
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    try {
      await api.post("/containers/files/upload", form, { params: { path: selectedPath || "/" } });
      message.success("Uploaded");
      onRefresh?.();
    } catch {
      message.error("Upload failed");
    }
  }

  async function handleRename(path: string) {
    const baseName = path.split("/").pop() || "";
    setNewName(baseName);
    setRenaming(path);
  }

  async function handleDelete(path: string) {
    try {
      await api.delete("/containers/files/delete", { params: { path } });
      message.success("Deleted");
      onRefresh?.();
    } catch {
      message.error("Failed to delete");
    }
  }

  async function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    try {
      await api.post("/containers/files/upload", form, { params: { path: selectedPath || "/" } });
      message.success(`Uploaded: ${file.name}`);
      onRefresh?.();
    } catch { message.error("Upload failed"); }
  }

  return (
    <div onDrop={handleDrop} onDragOver={(e) => e.preventDefault()}>
      <div style={{ padding: "4px 8px", borderBottom: "1px solid #f0f0f0" }}>
        <Space size={4}>
          <input type="file" id="file-upload" hidden onChange={handleUpload} />
          <Button size="small" type="text" icon={<UploadOutlined />}
            onClick={() => document.getElementById("file-upload")?.click()}>Upload</Button>
          <Button size="small" type="text" icon={<CompressOutlined />}
            onClick={() => setTreeKey((k) => k + 1)} title="Collapse all" />
          {!adding ? (<>
            <Button size="small" type="text" icon={<FolderAddOutlined />}
              onClick={() => { setAdding(true); setAddingType("folder"); setNewFileDir(selectedPath || "/"); setNewName(""); }}>
              Folder
            </Button>
            <Button size="small" type="text" icon={<FileAddOutlined />}
              onClick={() => { setAdding(true); setAddingType("file"); setNewFileDir(selectedPath || "/"); setNewName(""); }}>
              File
            </Button>
          </>) : (
            <Input size="small" placeholder={addingType === "folder" ? "folder name" : "filename"} value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleNewItem(); if (e.key === "Escape") setAdding(false); }}
              onBlur={() => { if (!newName) setAdding(false); }}
              autoFocus style={{ width: 140 }} />
          )}
          {selectedPath && (
            <>
              <Button size="small" type="text" title="Copy path"
                onClick={() => { navigator.clipboard.writeText(selectedPath); message.success("Path copied"); }}>
                <CopyOutlined />
              </Button>
              <Button size="small" type="text" title="Rename"
                onClick={() => handleRename(selectedPath)}>
                <EditOutlined />
              </Button>
              <Button size="small" type="text"
                onClick={() => window.open(`/file-view?path=${encodeURIComponent(selectedPath)}&worker_id=${workerId || ""}`, "_blank")}
                title="Open in Viewer">
                <FileTextOutlined />
              </Button>
              <Button size="small" type="text"
                onClick={() => {
                  const params = new URLSearchParams({ path: selectedPath });
                  if (workerId) params.set("worker_id", workerId);
                  window.open(`/api/containers/files/download?${params}`, "_blank");
                }}
                title="Download">
                <DownloadOutlined />
              </Button>
              <Popconfirm title="Delete?" onConfirm={() => handleDelete(selectedPath)}>
                <Button size="small" type="text" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            </>
          )}
        </Space>
      </div>
      {loading && tree.length === 0 ? (
        <Spin size="small" style={{ display: "block", margin: "16px auto" }} />
      ) : (
        <Tree
          key={treeKey}
          showIcon
          loadData={onLoadData}
          treeData={tree}
          style={{ fontSize: 13 }}
        onSelect={(keys, info) => {
          setSelectedPath(keys[0] as string);
          if (info.node.isLeaf && onFileSelect && keys[0]) {
            onFileSelect(keys[0] as string, info.node.title as string);
          }
        }}
      />
      )}
    </div>
  );
}
