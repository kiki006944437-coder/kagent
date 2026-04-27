import { useEffect, useState } from "react";
import { Tree } from "antd";
import { FolderOutlined, FileOutlined } from "@ant-design/icons";
import type { DataNode } from "antd/es/tree";
import api from "../api/client";

interface Props {
  refreshKey: number;
  onFileSelect?: (path: string, name: string) => void;
}

export default function FileTree({ refreshKey, onFileSelect }: Props) {
  const [tree, setTree] = useState<DataNode[]>([]);

  useEffect(() => {
    setTree([]);
    loadDir("/").then(setTree);
  }, [refreshKey]);

  async function loadDir(path: string): Promise<DataNode[]> {
    try {
      const { data } = await api.get("/containers/files", { params: { path } });
      return data.data.entries.map((e: { name: string; type: string; size: number }) => ({
        title: e.name,
        key: path === "/" ? `/${e.name}` : `${path}/${e.name}`,
        icon: e.type === "directory" ? <FolderOutlined /> : <FileOutlined />,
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

  return (
    <Tree
      showIcon
      loadData={onLoadData}
      treeData={tree}
      style={{ fontSize: 13 }}
      onSelect={(keys, info) => {
        if (info.node.isLeaf && onFileSelect && keys[0]) {
          onFileSelect(keys[0] as string, info.node.title as string);
        }
      }}
    />
  );
}
