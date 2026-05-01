import { useState } from "react";
import { Box, Tabs, Tab, IconButton, Stack, Tooltip } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import OpenInFullIcon from "@mui/icons-material/OpenInFull";
import ShellTerminal from "./ShellTerminal";

const MAX_TABS = 5;

interface TermTab { key: string; label: string; uuid: string; }

function newUUID(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return "term-" + Math.random().toString(36).slice(2, 10);
}

export default function MultiTerminal({ workerId }: { workerId?: string }) {
  const [terms, setTerms] = useState<TermTab[]>([
    { key: "term-1", label: "Terminal 1", uuid: newUUID() },
  ]);
  const [activeKey, setActiveKey] = useState("term-1");
  const [counter, setCounter] = useState(1);
  const [showHelp, setShowHelp] = useState(
    () => !localStorage.getItem("terminalHelpDismissed"),
  );

  const atLimit = terms.length >= MAX_TABS;

  function addTerminal() {
    if (atLimit) return;
    const next = counter + 1;
    setCounter(next);
    const key = `term-${next}`;
    setTerms((t) => [...t, { key, label: `Terminal ${next}`, uuid: newUUID() }]);
    setActiveKey(key);
  }

  function removeTerminal(key: string) {
    setTerms((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((x) => x.key !== key);
    });
    setActiveKey((prev) => {
      if (prev !== key) return prev;
      const remaining = terms.filter((x) => x.key !== key);
      return remaining[0]?.key || "term-1";
    });
  }

  const activeSession = terms.find((t) => t.key === activeKey)?.uuid;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
      {showHelp && (
        <Box sx={{
          bgcolor: "#1e3a5f", color: "#90caf9", fontSize: 11, px: 1, py: 0.25,
          display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0,
        }}>
          <span>Tip: Use tmux with Ctrl+B D to detach, 'tmux attach' to reconnect.</span>
          <Box component="span" sx={{ cursor: "pointer", ml: 1 }}
            onClick={() => { setShowHelp(false); localStorage.setItem("terminalHelpDismissed", "1"); }}>✕</Box>
        </Box>
      )}
      <Box sx={{ display: "flex", alignItems: "center", borderBottom: 1, borderColor: "divider", height: 30, flexShrink: 0 }}>
        <Tabs
          value={activeKey}
          onChange={(_, v) => setActiveKey(v)}
          variant="scrollable"
          sx={{
            flex: 1, minHeight: 30,
            "& .MuiTabs-flexContainer": { minHeight: 30 },
            "& .MuiTab-root": { minHeight: 30, minWidth: "auto", px: 1.5, py: 0, fontSize: 12, textTransform: "none" },
            "& .MuiTabs-indicator": { height: 2 },
          }}
        >
          {terms.map((t) => (
            <Tab key={t.key} value={t.key}
              label={
                <Stack direction="row" alignItems="center" gap={0.5}>
                  <Box component="span" sx={{ maxWidth: 80, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.label}</Box>
                  {terms.length > 1 && (
                    <Box component="span" sx={{ cursor: "pointer", fontSize: 14, lineHeight: 1 }}
                      onClick={(e: React.MouseEvent) => { e.stopPropagation(); removeTerminal(t.key); }}>×</Box>
                  )}
                </Stack>
              }
            />
          ))}
        </Tabs>
        <Stack direction="row" gap={0.25} sx={{ pr: 0.5 }}>
          <Tooltip title="Open in fullscreen">
            <IconButton size="small" onClick={() => {
              const url = activeSession ? `/terminal/${activeSession}` : "/terminal";
              window.open(url, "_blank");
            }} sx={{ p: 0.25 }}><OpenInFullIcon sx={{ fontSize: 14 }} /></IconButton>
          </Tooltip>
          <Tooltip title={atLimit ? `Max ${MAX_TABS} tabs` : "Add terminal"}>
            <span>
              <IconButton size="small" disabled={atLimit} onClick={addTerminal} sx={{ p: 0.25 }}>
                <AddIcon sx={{ fontSize: 14 }} />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, position: "relative" }}>
        {terms.map((t) => (
          <Box key={t.key} sx={{
            display: "flex", flexDirection: "column",
            ...(activeKey === t.key
              ? { flex: 1, position: "relative", visibility: "visible" }
              : { position: "absolute", inset: 0, visibility: "hidden" }),
          }}>
            <ShellTerminal key={t.key} sessionId={t.uuid} workerId={workerId} active={activeKey === t.key} />
          </Box>
        ))}
      </Box>
    </Box>
  );
}
