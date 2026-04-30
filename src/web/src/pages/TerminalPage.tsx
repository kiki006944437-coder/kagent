import { useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Tabs, Tab, Button, IconButton, Stack, Box } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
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
    (uuid: string) => { navigate(`/terminal/${uuid}`, { replace: true }); },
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

  function handleTabChange(_: React.SyntheticEvent, key: string) {
    setActiveKey(key);
    const tab = terms.find((t) => t.key === key);
    if (tab) updateURL(tab.uuid);
  }

  const fullHeight = "calc(100vh - 42px)";

  return (
    <Box sx={{ bgcolor: "#1e1e1e", height: "100vh", overflow: "hidden" }}>
      <Tabs
        value={activeKey}
        onChange={handleTabChange}
        variant="scrollable"
        sx={{ bgcolor: "#252526", "& .MuiTab-root": { color: "#999" }, "& .Mui-selected": { color: "#fff" } }}
      >
        {terms.map((t) => (
          <Tab
            key={t.key}
            value={t.key}
            label={
              <Stack direction="row" alignItems="center" gap={0.5}>
                <span>{t.label}</span>
                {terms.length > 1 && (
                  <IconButton size="small" component="span"
                    onClick={(e) => { e.stopPropagation(); removeTerminal(t.key); }}>
                    ×
                  </IconButton>
                )}
              </Stack>
            }
          />
        ))}
      </Tabs>
      <Stack direction="row" sx={{ justifyContent: "flex-end", p: 0.5, bgcolor: "#252526" }}>
        <Button size="small" startIcon={<AddIcon />} onClick={addTerminal} sx={{ color: "#ccc" }}>New Terminal</Button>
      </Stack>
      {terms.map((t) => (
        activeKey === t.key
          ? <ShellTerminal key={t.key} fullscreen sessionId={t.uuid} />
          : <Box key={t.key} sx={{ height: fullHeight, bgcolor: "#1e1e1e", display: activeKey === t.key ? "block" : "none" }} />
      ))}
    </Box>
  );
}
