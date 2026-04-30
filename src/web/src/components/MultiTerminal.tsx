import { useState } from "react";
import { Tabs, Tab, Button, IconButton, Stack, Tooltip, Alert, AlertTitle, Box } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import OpenInFullIcon from "@mui/icons-material/OpenInFull";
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
      const remaining = terms.filter((x) => x.key !== key);
      return remaining[0]?.key || "term-1";
    });
  }

  const activeSession = terms.find((t) => t.key === activeKey)?.uuid;

  return (
    <Box>
      {showHelp && (
        <Alert severity="info" onClose={() => { setShowHelp(false); localStorage.setItem("terminalHelpDismissed", "1"); }}
          sx={{ m: "4px 8px" }}>
          <AlertTitle>Terminal Tips</AlertTitle>
          Use tmux to keep agents running in background: Ctrl+B then D to detach. Reattach with 'tmux attach'. Your session persists even if you close the browser tab.
        </Alert>
      )}
      <Tabs
        value={activeKey}
        onChange={(_, v) => setActiveKey(v)}
        variant="scrollable"
        sx={{ borderBottom: 1, borderColor: "divider" }}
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
      <Stack direction="row" spacing={0.5} sx={{ justifyContent: "flex-end", p: 0.5 }}>
        <Tooltip title="Open in fullscreen">
          <IconButton size="small" onClick={() => {
            const url = activeSession ? `/terminal/${activeSession}` : "/terminal";
            window.open(url, "_blank");
          }}><OpenInFullIcon fontSize="small" /></IconButton>
        </Tooltip>
        <Button size="small" startIcon={<AddIcon />} onClick={addTerminal}>New Terminal</Button>
      </Stack>
      {terms.map((t) => (
        <Box key={t.key} sx={{ display: activeKey === t.key ? "block" : "none", height: "100%" }}>
          <ShellTerminal key={t.key} sessionId={t.uuid} workerId={workerId} />
        </Box>
      ))}
    </Box>
  );
}
