import { useState } from "react";
import { Dialog, DialogTitle, DialogContent, Tabs, Tab, Chip, Table, TableBody, TableRow, TableCell, Stack, Typography, Box } from "@mui/material";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function HelpModal({ open, onClose }: Props) {
  const [tab, setTab] = useState("shortcuts");
  const shortcuts = [
    { key: "Ctrl+K", action: "Command palette — search & navigate" },
    { key: "Ctrl+1/2/3", action: "Switch workspace tabs (QA / Dev / Terminal)" },
    { key: "Ctrl+Enter", action: "Send message (Q&A / Dev Mode)" },
    { key: "Shift+Enter", action: "New line in message" },
    { key: "Ctrl+C", action: "Interrupt running command (Terminal)" },
    { key: "Ctrl+L", action: "Clear terminal screen" },
    { key: "Ctrl+U", action: "Clear input line (Terminal)" },
    { key: "Ctrl+D", action: "Exit shell (Terminal, blocked by default)" },
    { key: "?", action: "Show/hide this help dialog" },
  ];

  const tips = [
    "Use tmux in Terminal: Ctrl+B D to detach, 'tmux attach' to reconnect.",
    "Terminal sessions persist even if you close the browser tab.",
    "Create multiple workers for different projects with isolated environments.",
    "Publish your skills, env groups, or agent configs to share with your team.",
    "Use @filename in Dev Mode to include file contents in your prompt.",
    "Pin important conversations to the top of your session list.",
    "Save reusable prompts in Snippets — accessible from the sidebar.",
    "Share conversations via the share button for team collaboration.",
    "Press Ctrl+K anywhere to open the command palette.",
    "Drag & drop folders onto the file tree to upload entire directories.",
    "Worker quotas are configured by admin in Settings.",
  ];

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Help & Shortcuts</DialogTitle>
      <DialogContent>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
          <Tab value="shortcuts" label="Keyboard Shortcuts" />
          <Tab value="tips" label="Tips & Tricks" />
          <Tab value="about" label="About" />
        </Tabs>
        <TabsPanel value="shortcuts" hidden={tab !== "shortcuts"}>
          <Table size="small">
            <TableBody>
              {shortcuts.map((s) => (
                <TableRow key={s.key}>
                  <TableCell sx={{ width: 130, py: 0.5 }}><Chip label={s.key} size="small" /></TableCell>
                  <TableCell sx={{ py: 0.5 }}><Typography variant="body2">{s.action}</Typography></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsPanel>
        <TabsPanel value="tips" hidden={tab !== "tips"}>
          <Typography component="ul" variant="body2" sx={{ pl: 2.5, lineHeight: 2.2 }}>
            {tips.map((tip, i) => <li key={i}>{tip}</li>)}
          </Typography>
        </TabsPanel>
        <TabsPanel value="about" hidden={tab !== "about"}>
          <Typography variant="body2" sx={{ lineHeight: 1.8 }}>
            <strong>K-Agent v0.9.5</strong><br />
            Multi-tenant cloud agent platform — use Claude in your browser
            with isolated Docker containers.
          </Typography>
          <Typography variant="body2" sx={{ mt: 1 }}>
            <strong>Quick Start:</strong>
          </Typography>
          <Typography component="ol" variant="body2" sx={{ pl: 2.5 }}>
            <li>Configure <strong>Agent Config</strong> with your API credentials</li>
            <li>Set up <strong>Env</strong> variables for your project</li>
            <li>Create a <strong>Worker</strong> to launch your container</li>
            <li>Open <strong>Workspace</strong> to start using Claude</li>
          </Typography>
          <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
            <Chip label="Ctrl+K" color="warning" size="small" variant="outlined" />
            <Chip label="Q&A" color="success" size="small" />
            <Chip label="Dev Mode" color="primary" size="small" />
            <Chip label="Terminal" color="secondary" size="small" />
          </Stack>
        </TabsPanel>
      </DialogContent>
    </Dialog>
  );
}

function TabsPanel({ children, hidden }: { value: string; children: React.ReactNode; hidden?: boolean }) {
  return <Box role="tabpanel" sx={{ pt: 1, display: hidden ? "none" : "block" }}>{children}</Box>;
}
