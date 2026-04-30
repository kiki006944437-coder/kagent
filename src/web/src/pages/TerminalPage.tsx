import { useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Box, Tabs, Tab, IconButton, Stack } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ShellTerminal from "../components/ShellTerminal";

interface TermTab { key: string; label: string; uuid: string; }

function newUUID(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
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
    (uuid: string) => navigate(`/terminal/${uuid}`, { replace: true }),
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

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100vh", bgcolor: "#1e1e1e", overflow: "hidden" }}>
      {/* Single thin bar: tabs + add button, no extra rows */}
      <Box sx={{ display: "flex", alignItems: "center", bgcolor: "#252526", borderBottom: "1px solid #333", height: 30, flexShrink: 0 }}>
        <Tabs
          value={activeKey}
          onChange={handleTabChange}
          variant="scrollable"
          sx={{
            flex: 1, minHeight: 30,
            "& .MuiTabs-flexContainer": { minHeight: 30 },
            "& .MuiTab-root": { minHeight: 30, minWidth: "auto", px: 1.5, py: 0, fontSize: 12, color: "#999", textTransform: "none" },
            "& .Mui-selected": { color: "#fff" },
            "& .MuiTabs-indicator": { height: 2 },
          }}
        >
          {terms.map((t) => (
            <Tab
              key={t.key} value={t.key}
              label={
                <Stack direction="row" alignItems="center" gap={0.5}>
                  <Box component="span" sx={{ maxWidth: 100, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.label}</Box>
                  {terms.length > 1 && (
                    <Box component="span" sx={{ cursor: "pointer", fontSize: 14, lineHeight: 1, ml: 0.25 }}
                      onClick={(e: React.MouseEvent) => { e.stopPropagation(); removeTerminal(t.key); }}>×</Box>
                  )}
                </Stack>
              }
            />
          ))}
        </Tabs>
        <IconButton size="small" onClick={addTerminal} sx={{ color: "#ccc", mx: 0.5, p: 0.25 }}><AddIcon sx={{ fontSize: 16 }} /></IconButton>
      </Box>
      {/* Terminal fills remaining space */}
      <Box sx={{ flex: 1, overflow: "hidden" }}>
        {terms.map((t) => (
          <Box key={t.key} sx={{ display: activeKey === t.key ? "flex" : "none", height: "100%", flexDirection: "column" }}>
            <ShellTerminal key={t.key} fullscreen sessionId={t.uuid} />
          </Box>
        ))}
      </Box>
    </Box>
  );
}
