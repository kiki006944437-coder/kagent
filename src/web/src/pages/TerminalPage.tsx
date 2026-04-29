import { useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Tabs, Button, Space } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import ShellTerminal from "../components/ShellTerminal";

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

export default function TerminalPage() {
  const { sessionId } = useParams<{ sessionId?: string }>();
  const navigate = useNavigate();
  const initialUUID = sessionId || newUUID();

  const [terms, setTerms] = useState<TermTab[]>([
    { key: "term-1", label: "Terminal 1", uuid: initialUUID },
  ]);
  const [activeKey, setActiveKey] = useState("term-1");
  const [counter, setCounter] = useState(1);

  const updateURL = useCallback(
    (uuid: string) => {
      navigate(`/terminal/${uuid}`, { replace: true });
    },
    [navigate],
  );

  function addTerminal() {
    const next = counter + 1;
    setCounter(next);
    const key = `term-${next}`;
    setTerms((t) => [...t, { key, label: `Terminal ${next}`, uuid: newUUID() }]);
    setTimeout(() => setActiveKey(key), 50);
  }

  function removeTerminal(key: string) {
    if (terms.length <= 1) return;
    setTerms((t) => t.filter((x) => x.key !== key));
    if (activeKey === key) {
      setActiveKey(terms[0].key === key ? terms[1]?.key || "term-1" : terms[0].key);
    }
  }

  function handleTabChange(key: string) {
    setActiveKey(key);
    const tab = terms.find((t) => t.key === key);
    if (tab) updateURL(tab.uuid);
  }

  const fullHeight = "calc(100vh - 42px)";

  return (
    <div style={{ background: "#1e1e1e", height: "100vh", overflow: "hidden" }}>
      <Tabs
        type="editable-card"
        activeKey={activeKey}
        onChange={handleTabChange}
        onEdit={(key, action) => {
          if (action === "add") addTerminal();
          if (action === "remove" && typeof key === "string") removeTerminal(key);
        }}
        style={{ background: "#1e1e1e" }}
        tabBarStyle={{ background: "#252526", margin: 0, paddingTop: 4 }}
        items={terms.map((t) => ({
          key: t.key,
          label: <span style={{ color: activeKey === t.key ? "#fff" : "#999" }}>{t.label}</span>,
          children: activeKey === t.key
            ? <ShellTerminal key={t.key} fullscreen sessionId={t.uuid} />
            : <div style={{ height: fullHeight, background: "#1e1e1e" }} />,
          closable: terms.length > 1,
        }))}
        tabBarExtraContent={
          <Space size={4} style={{ marginRight: 8 }}>
            <Button size="small" type="text" icon={<PlusOutlined />}
              onClick={addTerminal} style={{ color: "#ccc" }}>
              New Terminal
            </Button>
          </Space>
        }
      />
    </div>
  );
}
