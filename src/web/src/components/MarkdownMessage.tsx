import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneLight, oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import { Button, Input, message, Modal } from "antd";
import { CopyOutlined, CodeOutlined } from "@ant-design/icons";
import { useThemeStore } from "../stores/themeStore";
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

  async function handleApply() {
    if (!applyPath.trim()) return;
    try {
      await api.post("/containers/files/write", {
        path: applyPath.startsWith("/") ? applyPath : "/" + applyPath,
        content: code,
      }, { params: workerId ? { worker_id: workerId } : {} });
      message.success(`Applied to ${applyPath}`);
      setApplyOpen(false);
    } catch { message.error("Failed to write file"); }
  }

  return (
    <div style={{ position: "relative" }}>
      <div style={{ position: "absolute", top: 4, right: 4, zIndex: 1, display: "flex", gap: 4 }}>
        {workerId && (
          <Button size="small" type="text" icon={<CodeOutlined />}
            style={{ opacity: 0.6 }}
            onClick={() => { setApplyPath(""); setApplyOpen(true); }}>
            Apply
          </Button>
        )}
        <Button size="small" type="text" icon={<CopyOutlined />}
          style={{ opacity: 0.6 }}
          onClick={() => {
            navigator.clipboard.writeText(code);
            setCopied(true);
            message.success("Copied");
            setTimeout(() => setCopied(false), 2000);
          }}>
          {copied ? "Copied!" : "Copy"}
        </Button>
      </div>
      <SyntaxHighlighter style={mode === "dark" ? oneDark : oneLight} language={language} PreTag="div">
        {code}
      </SyntaxHighlighter>
      <Modal title="Apply Code to File" open={applyOpen} onCancel={() => setApplyOpen(false)} onOk={handleApply}
        okText="Apply">
        <Input placeholder="File path (e.g. /work/main.py)" value={applyPath}
          onChange={(e) => setApplyPath(e.target.value)} onPressEnter={handleApply} />
      </Modal>
    </div>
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
