import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Box, CircularProgress, Button, Stack, Tabs, Tab, Card, CardContent, Typography, Table, TableBody, TableRow, TableCell, TableHead, TableContainer, Paper } from "@mui/material";
import DownloadIcon from "@mui/icons-material/Download";
import CodeIcon from "@mui/icons-material/Code";
import TableChartIcon from "@mui/icons-material/TableChart";
import DescriptionIcon from "@mui/icons-material/Description";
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
  const [tab, setTab] = useState(0);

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

  if (loading) return <Box sx={{ display: "flex", justifyContent: "center", mt: 10 }}><CircularProgress /></Box>;
  if (error) return <Typography textAlign="center" sx={{ py: 5, color: "text.disabled" }}>{error}</Typography>;
  if (!content) return <Typography textAlign="center" sx={{ py: 5, color: "text.disabled" }}>Empty file</Typography>;

  return (
    <Box sx={{ maxWidth: 960, mx: "auto", p: 3 }}>
      <Card sx={{ mb: 2 }}>
        <CardContent sx={{ py: 1, "&:last-child": { pb: 1 } }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Stack direction="row" alignItems="center" gap={1}>
              <DescriptionIcon fontSize="small" />
              <strong>{fileName}</strong>
              <Typography variant="caption" color="text.disabled">{path}</Typography>
            </Stack>
            <Stack direction="row" gap={1}>
              {isMarkdown && (
                <Button size="small" onClick={() => setMode(mode === "rendered" ? "raw" : "rendered")}
                  startIcon={mode === "rendered" ? <CodeIcon /> : <DescriptionIcon />}>
                  {mode === "rendered" ? "Raw" : "Rendered"}
                </Button>
              )}
              <Button size="small" startIcon={<DownloadIcon />}
                href={`/api/containers/files/download?path=${encodeURIComponent(path)}&worker_id=${workerId}`}>
                Download
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      {isMarkdown && mode === "rendered" ? (
        <Card><CardContent><ReactMarkdown>{content}</ReactMarkdown></CardContent></Card>
      ) : isJson ? (
        <Card>
          <Tabs value={tab} onChange={(_, v) => setTab(v as number)}>
            <Tab label={<><TableChartIcon fontSize="small" sx={{ mr: 0.5 }} />Formatted</>} />
            <Tab label={<><CodeIcon fontSize="small" sx={{ mr: 0.5 }} />Raw</>} />
          </Tabs>
          {tab === 0 ? (
            <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-all", fontSize: 13, background: "#f5f5f5", padding: 16, borderRadius: 4, maxHeight: "80vh", overflow: "auto", margin: 0 }}>
              {(() => {
                try {
                  if (ext === "jsonl") {
                    return content.split("\n").filter(Boolean).map((line) => {
                      try { return JSON.stringify(JSON.parse(line), null, 2); } catch { return line; }
                    }).join("\n");
                  }
                  return JSON.stringify(JSON.parse(content), null, 2);
                } catch { return content; }
              })()}
            </pre>
          ) : (
            <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-all", fontSize: 13, background: "#1e1e1e", color: "#d4d4d4", padding: 16, borderRadius: 4, maxHeight: "80vh", overflow: "auto", margin: 0 }}>
              {content}
            </pre>
          )}
        </Card>
      ) : isCsv ? (
        <Card>
          <Tabs value={tab} onChange={(_, v) => setTab(v as number)}>
            <Tab label={<><TableChartIcon fontSize="small" sx={{ mr: 0.5 }} />Table</>} />
            <Tab label={<><CodeIcon fontSize="small" sx={{ mr: 0.5 }} />Raw</>} />
          </Tabs>
          {tab === 0 ? (
            <CsvTable content={content} />
          ) : (
            <pre style={{ whiteSpace: "pre-wrap", fontSize: 12, background: "#1e1e1e", color: "#d4d4d4", padding: 16, borderRadius: 4, maxHeight: "80vh", overflow: "auto", margin: 0 }}>{content}</pre>
          )}
        </Card>
      ) : (
        <Card>
          <CardContent sx={{ p: 0, "&:last-child": { pb: 0 } }}>
            <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-all", fontSize: 13, background: "#1e1e1e", color: "#d4d4d4", padding: 16, borderRadius: 4, maxHeight: "80vh", overflow: "auto", margin: 0 }}>
              {content.length > 100000 ? content.slice(0, 100000) + "\n... (truncated at 100KB)" : content}
            </pre>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}

function CsvTable({ content }: { content: string }) {
  const lines = content.trim().split("\n");
  if (lines.length < 1) return <Typography color="text.disabled">Empty CSV</Typography>;

  const headers = lines[0].split(",").map((h) => h.trim());
  const rows = lines.slice(1).map((line) => {
    const cells = line.split(",").map((c) => c.trim());
    const row: Record<string, string> = {};
    headers.forEach((h, i) => { row[h] = cells[i] || ""; });
    return row;
  });

  return (
    <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: "calc(80vh - 200px)" }}>
      <Table size="small" stickyHeader>
        <TableHead>
          <TableRow>
            {headers.map((h) => (
              <TableCell key={h} sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>{h}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.slice(0, 50).map((row, i) => (
            <TableRow key={i}>
              {headers.map((h) => (
                <TableCell key={h} sx={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 200 }}>
                  {row[h]}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
