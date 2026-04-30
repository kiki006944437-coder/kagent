import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneLight, oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import { Button, Dialog, DialogTitle, DialogContent, DialogActions, TextField, IconButton, Box } from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import CodeIcon from "@mui/icons-material/Code";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { useThemeStore } from "../stores/themeStore";
import { useToast } from "../hooks/useToast";
import api from "../api/client";

interface Props {
  content: string;
  workerId?: string;
}

function CodeBlock({ language, code, workerId }: { language: string; code: string; workerId?: string }) {
  const [copied, setCopied] = useState(false);
  const [applyOpen, setApplyOpen] = useState(false);
  const [applyPath, setApplyPath] = useState("");
  const { mode } = useThemeStore();
  const { success, error } = useToast();

  async function handleApply() {
    if (!applyPath.trim()) return;
    try {
      await api.post("/containers/files/write", {
        path: applyPath.startsWith("/") ? applyPath : "/" + applyPath,
        content: code,
      }, { params: workerId ? { worker_id: workerId } : {} });
      success(`Applied to ${applyPath}`);
      setApplyOpen(false);
    } catch { error("Failed to write file"); }
  }

  return (
    <Box sx={{ position: "relative", borderRadius: 1, overflow: "hidden", border: "1px solid", borderColor: "divider", my: 1 }}>
      {/* Language tag bar */}
      <Box sx={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        px: 1.5, py: 0.25, bgcolor: mode === "dark" ? "#2d2d2d" : "#f5f2f0",
        borderBottom: "1px solid", borderColor: "divider",
        fontSize: 11, color: "text.secondary", fontFamily: "monospace",
      }}>
        <Box component="span">{language || "code"}</Box>
        <Box sx={{ display: "flex", gap: 0.5 }}>
          {(language === "bash" || language === "sh" || language === "shell") && (
            <IconButton size="small" sx={{ p: 0.25 }} title="Copy & run in terminal"
              onClick={() => {
                navigator.clipboard.writeText(code);
                success("Copied — paste in Terminal to run");
              }}>
              <PlayArrowIcon sx={{ fontSize: 14, color: "success.main" }} />
            </IconButton>
          )}
          {workerId && (
            <IconButton size="small" onClick={() => { setApplyPath(""); setApplyOpen(true); }} sx={{ p: 0.25 }}>
              <CodeIcon sx={{ fontSize: 14 }} />
            </IconButton>
          )}
          <IconButton size="small" sx={{ p: 0.25 }} onClick={() => {
            navigator.clipboard.writeText(code);
            setCopied(true);
            success("Copied");
            setTimeout(() => setCopied(false), 2000);
          }}>
            <ContentCopyIcon sx={{ fontSize: 14 }} />
          </IconButton>
          {copied && <Button size="small" variant="text" sx={{ fontSize: 10, py: 0, minWidth: 0 }}>Copied!</Button>}
        </Box>
      </Box>
      <SyntaxHighlighter
        style={mode === "dark" ? oneDark : oneLight}
        language={language}
        PreTag="div"
        showLineNumbers={code.split("\n").length > 3}
        lineNumberStyle={{ minWidth: "2.5em", color: "#999", userSelect: "none" }}
        customStyle={{ margin: 0, borderRadius: 0, fontSize: 13 }}
      >
        {code}
      </SyntaxHighlighter>
      <Dialog open={applyOpen} onClose={() => setApplyOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Apply Code to File</DialogTitle>
        <DialogContent>
          <TextField
            placeholder="File path (e.g. /work/main.py)"
            value={applyPath}
            onChange={(e) => setApplyPath(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleApply()}
            fullWidth
            autoFocus
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setApplyOpen(false)}>Cancel</Button>
          <Button onClick={handleApply} variant="contained">Apply</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default function MarkdownMessage({ content, workerId }: Props) {
  return (
    <ReactMarkdown
      components={{
        code({ className, children, ...props }) {
          const match = /language-(\w+)/.exec(className || "");
          const codeStr = String(children).replace(/\n$/, "");
          if (match) {
            return <CodeBlock language={match[1]} code={codeStr} workerId={workerId} />;
          }
          return <code className={className} {...props}>{children}</code>;
        },
      }}
    >
      {content}
    </ReactMarkdown>
  );
}
