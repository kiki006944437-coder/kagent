import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneLight, oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import { Button, Dialog, DialogTitle, DialogContent, DialogActions, TextField, IconButton, Box } from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import CodeIcon from "@mui/icons-material/Code";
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
    <Box sx={{ position: "relative" }}>
      <Box sx={{ position: "absolute", top: 4, right: 4, zIndex: 1, display: "flex", gap: 0.5 }}>
        {workerId && (
          <IconButton size="small" onClick={() => { setApplyPath(""); setApplyOpen(true); }} sx={{ opacity: 0.6 }}>
            <CodeIcon fontSize="small" />
          </IconButton>
        )}
        <IconButton size="small" sx={{ opacity: 0.6 }} onClick={() => {
          navigator.clipboard.writeText(code);
          setCopied(true);
          success("Copied");
          setTimeout(() => setCopied(false), 2000);
        }}>
          <ContentCopyIcon fontSize="small" />
        </IconButton>
        {copied && <Button size="small" variant="text" sx={{ fontSize: 11 }}>Copied!</Button>}
      </Box>
      <SyntaxHighlighter style={mode === "dark" ? oneDark : oneLight} language={language} PreTag="div">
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
