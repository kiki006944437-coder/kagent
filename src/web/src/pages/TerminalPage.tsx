import { useParams, useNavigate } from "react-router-dom";
import { Box, Tabs, Tab, IconButton, Stack, Tooltip } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ShellTerminal from "../components/ShellTerminal";
import { useMultiTerminal } from "../hooks/useMultiTerminal";

const MAX_TABS = 5;

export default function TerminalPage() {
  const { sessionId } = useParams<{ sessionId?: string }>();
  const navigate = useNavigate();
  const { terms, activeKey, setActiveKey, atLimit, addTerminal, removeTerminal } =
    useMultiTerminal(sessionId);

  function handleTabChange(_: React.SyntheticEvent, key: string) {
    setActiveKey(key);
    const tab = terms.find((t) => t.key === key);
    if (tab) navigate(`/terminal/${tab.uuid}`, { replace: true });
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100vh", bgcolor: "#1e1e1e", overflow: "hidden" }}>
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
        <Tooltip title={atLimit ? `Max ${MAX_TABS} tabs` : "Add terminal"}>
          <span>
            <IconButton size="small" disabled={atLimit} onClick={addTerminal} sx={{ color: "#ccc", mx: 0.5, p: 0.25 }}>
              <AddIcon sx={{ fontSize: 16 }} />
            </IconButton>
          </span>
        </Tooltip>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, position: "relative" }}>
        {terms.map((t) => (
          <Box key={t.key} sx={{
            display: "flex", flexDirection: "column",
            ...(activeKey === t.key
              ? { flex: 1, position: "relative", visibility: "visible" }
              : { position: "absolute", inset: 0, visibility: "hidden" }),
          }}>
            <ShellTerminal key={t.key} fullscreen sessionId={t.uuid} active={activeKey === t.key} />
          </Box>
        ))}
      </Box>
    </Box>
  );
}
