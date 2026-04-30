import { useState } from "react";
import { Tabs, Button, Space, Tooltip, Alert } from "antd";
import { PlusOutlined, ExpandOutlined } from "@ant-design/icons";
import ShellTerminal from "./ShellTerminal";

interface TermTab {
  key: string;
  label: string;
  uuid: string;
}

function newUUID(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return "term-" + Math.random().toString(36).slice(2, 10);
}

export default function MultiTerminal({ workerId }: { workerId?: string }) {
  const [terms, setTerms] = useState<TermTab[]>([
    { key: "term-1", label: "Terminal 1", uuid: newUUID() },
  ]);
  const [activeKey, setActiveKey] = useState("term-1");
  const [counter, setCounter] = useState(1);
  const [showHelp, setShowHelp] = useState(!localStorage.getItem("terminalHelpDismissed"));

  function addTerminal() {
    const next = counter + 1;
    setCounter(next);
    const key = `term-${next}`;
    setTerms((t) => [...t, { key, label: `Terminal ${next}`, uuid: newUUID() }]);
    setTimeout(() => setActiveKey(key), 50);
  }

  function removeTerminal(key: string) {
    setTerms((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((x) => x.key !== key);
    });
    setActiveKey((prev) => {
      if (prev !== key) return prev;
      // Find the next tab to switch to, excluding the removed one
      const remaining = terms.filter((x) => x.key !== key);
      return remaining[0]?.key || "term-1";
    });
  }

  const terminalHeight = "100%";
  const activeSession = terms.find((t) => t.key === activeKey)?.uuid;

  return (
    <div>
      {showHelp && (
        <Alert
          type="info" showIcon closable
          onClose={() => { setShowHelp(false); localStorage.setItem("terminalHelpDismissed", "1"); }}
          message="Terminal Tips"
          description="Use tmux to keep agents running in background: Ctrl+B then D to detach. Reattach with 'tmux attach'. Your session persists even if you close the browser tab."
          style={{ margin: "4px 8px" }}
        />
      )}
      <Tabs
        type="editable-card"
        activeKey={activeKey}
        onChange={setActiveKey}
        onEdit={(key, action) => {
          if (action === "add") addTerminal();
          if (action === "remove" && typeof key === "string") removeTerminal(key);
        }}
        items={terms.map((t) => ({
          key: t.key,
          label: t.label,
          children: (
            <div style={{ display: activeKey === t.key ? "block" : "none", height: terminalHeight }}>
              <ShellTerminal key={t.key} sessionId={t.uuid} workerId={workerId} />
            </div>
          ),
          closable: terms.length > 1,
        }))}
        tabBarExtraContent={
          <Space size={0}>
            <Tooltip title="Open in fullscreen">
              <Button size="small" type="text" icon={<ExpandOutlined />}
                onClick={() => {
                  const url = activeSession ? `/terminal/${activeSession}` : "/terminal";
                  window.open(url, "_blank");
                }} />
            </Tooltip>
            <Button size="small" type="text" icon={<PlusOutlined />} onClick={addTerminal}>
              New Terminal
            </Button>
          </Space>
        }
      />
    </div>
  );
}
