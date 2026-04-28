import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneLight, oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import { Button, message } from "antd";
import { CopyOutlined } from "@ant-design/icons";
import { useThemeStore } from "../stores/themeStore";

interface Props {
  content: string;
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const { mode } = useThemeStore();
  return (
    <div style={{ position: "relative" }}>
      <Button
        size="small" type="text"
        icon={<CopyOutlined />}
        style={{ position: "absolute", top: 4, right: 4, zIndex: 1, opacity: 0.6 }}
        onClick={() => {
          navigator.clipboard.writeText(code);
          setCopied(true);
          message.success("Copied");
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? "Copied!" : "Copy"}
      </Button>
      <SyntaxHighlighter style={mode === "dark" ? oneDark : oneLight} language={language} PreTag="div">
        {code}
      </SyntaxHighlighter>
    </div>
  );
}

export default function MarkdownMessage({ content }: Props) {
  return (
    <ReactMarkdown
      components={{
        code({ className, children, ...props }) {
          const match = /language-(\w+)/.exec(className || "");
          const codeStr = String(children).replace(/\n$/, "");
          if (match) {
            return <CodeBlock language={match[1]} code={codeStr} />;
          }
          return <code className={className} {...props}>{children}</code>;
        },
      }}
    >
      {content}
    </ReactMarkdown>
  );
}
