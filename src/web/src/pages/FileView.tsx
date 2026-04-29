import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Spin, Button, Space, Tabs, Table, Card } from "antd";
import { DownloadOutlined, CodeOutlined, TableOutlined, FileTextOutlined } from "@ant-design/icons";
import ReactMarkdown from "react-markdown";
import api from "../api/client";

type ViewMode = "rendered" | "raw";

export default function FileViewPage() {
  const [searchParams] = useSearchParams();
  const path = searchParams.get("path") || "";
  const workerId = searchParams.get("worker_id") || "";
  const fileName = path.split("/").pop() || "file";

  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<ViewMode>("rendered");

  useEffect(() => {
    if (!path) { setError("No file path specified"); setLoading(false); return; }
    setLoading(true);
    const params: Record<string, string> = { path };
    if (workerId) params.worker_id = workerId;
    api.get("/containers/files/read", { params })
      .then(({ data }) => {
        if (data.code === 0) setContent(data.data?.content || "");
        else setError(data.message || "Failed to read");
      })
      .catch(() => setError("Failed to load file"))
      .finally(() => setLoading(false));
  }, [path, workerId]);

  const ext = fileName.split(".").pop()?.toLowerCase() || "";
  const isMarkdown = ext === "md" || ext === "mdx" || ext === "markdown";
  const isJson = ext === "json" || ext === "jsonl";
  const isCsv = ext === "csv" || ext === "tsv";

  if (loading) return <Spin size="large" style={{ display: "block", margin: "80px auto" }} />;
  if (error) return <div style={{ textAlign: "center", padding: 40, color: "#999" }}>{error}</div>;
  if (!content) return <div style={{ textAlign: "center", padding: 40, color: "#999" }}>Empty file</div>;

  return (
    <div style={{ maxWidth: 960, margin: "0 auto", padding: 24 }}>
      <Card size="small" style={{ marginBottom: 16 }}>
        <Space style={{ width: "100%", justifyContent: "space-between" }}>
          <Space>
            <FileTextOutlined />
            <strong>{fileName}</strong>
            <span style={{ fontSize: 11, color: "#999" }}>{path}</span>
          </Space>
          <Space>
            {isMarkdown && (
              <Button size="small" onClick={() => setMode(mode === "rendered" ? "raw" : "rendered")}
                icon={mode === "rendered" ? <CodeOutlined /> : <FileTextOutlined />}>
                {mode === "rendered" ? "Raw" : "Rendered"}
              </Button>
            )}
            <Button size="small" icon={<DownloadOutlined />}
              href={`/api/containers/files/download?path=${encodeURIComponent(path)}&worker_id=${workerId}`}>
              Download
            </Button>
          </Space>
        </Space>
      </Card>

      {isMarkdown && mode === "rendered" ? (
        <Card>
          <ReactMarkdown>{content}</ReactMarkdown>
        </Card>
      ) : isJson ? (
        <Card>
          <Tabs
            items={[
              {
                key: "formatted",
                label: <span><TableOutlined /> Formatted</span>,
                children: (
                  <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-all", fontSize: 13,
                    background: "#f5f5f5", padding: 16, borderRadius: 4, maxHeight: "80vh", overflow: "auto" }}>
                    {(() => {
                      try {
                        if (ext === "jsonl") {
                          return content.split("\n").filter(Boolean).map((line) => {
                            try { return JSON.stringify(JSON.parse(line), null, 2); }
                            catch { return line; }
                          }).join("\n");
                        }
                        return JSON.stringify(JSON.parse(content), null, 2);
                      } catch { return content; }
                    })()}
                  </pre>
                ),
              },
              { key: "raw", label: <span><CodeOutlined /> Raw</span>, children: (
                <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-all", fontSize: 13,
                  background: "#1e1e1e", color: "#d4d4d4", padding: 16, borderRadius: 4, maxHeight: "80vh", overflow: "auto" }}>
                  {content}
                </pre>
              )},
            ]}
          />
        </Card>
      ) : isCsv ? (
        <Card>
          <Tabs items={[
            {
              key: "table",
              label: <span><TableOutlined /> Table</span>,
              children: <CsvTable content={content} />,
            },
            { key: "raw", label: <span><CodeOutlined /> Raw</span>, children: (
              <pre style={{ whiteSpace: "pre-wrap", fontSize: 12, background: "#1e1e1e", color: "#d4d4d4",
                padding: 16, borderRadius: 4, maxHeight: "80vh", overflow: "auto" }}>{content}</pre>
            )},
          ]} />
        </Card>
      ) : (
        <Card>
          <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-all", fontSize: 13,
            background: "#1e1e1e", color: "#d4d4d4", padding: 16, borderRadius: 4, maxHeight: "80vh", overflow: "auto" }}>
            {content.length > 100000 ? content.slice(0, 100000) + "\n... (truncated at 100KB)" : content}
          </pre>
        </Card>
      )}
    </div>
  );
}

function CsvTable({ content }: { content: string }) {
  const lines = content.trim().split("\n");
  if (lines.length < 1) return <div style={{ color: "#999" }}>Empty CSV</div>;

  const headers = lines[0].split(",").map((h) => h.trim());
  const rows = lines.slice(1).map((line) => {
    const cells = line.split(",").map((c) => c.trim());
    const row: Record<string, string> = {};
    headers.forEach((h, i) => { row[h] = cells[i] || ""; });
    return row;
  });

  return (
    <Table
      dataSource={rows} rowKey={(_, i) => String(i)} size="small"
      scroll={{ x: true, y: "calc(80vh - 200px)" }}
      columns={headers.map((h) => ({ title: h, dataIndex: h, key: h, ellipsis: true }))}
      pagination={rows.length > 50 ? { pageSize: 50 } : false}
    />
  );
}
