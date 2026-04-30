import { Dialog, DialogTitle, DialogContent, Tabs, Tab, Chip, Table, TableBody, TableRow, TableCell, Stack, Typography, Box } from "@mui/material";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function HelpModal({ open, onClose }: Props) {
  const shortcuts = [
    { key: "Ctrl+1", action: "Switch to Q&A tab" },
    { key: "Ctrl+2", action: "Switch to Dev Mode tab" },
    { key: "Ctrl+3", action: "Switch to Terminal tab" },
    { key: "Ctrl+Enter", action: "Send message (Q&A/Dev)" },
    { key: "Enter", action: "New line in message" },
    { key: "Ctrl+C", action: "Interrupt (Terminal)" },
    { key: "Ctrl+L", action: "Clear terminal screen" },
    { key: "?", action: "Show this help dialog" },
  ];

  const tips = [
    "Use tmux in Terminal: Ctrl+B then D to detach, 'tmux attach' to reconnect.",
    "Terminal sessions persist even if you close the browser tab.",
    "Create multiple workers for different projects with isolated environments.",
    "Publish your skills, env groups, or agent configs to share with your team.",
    "Use @filename in Dev Mode to include file contents in your prompt.",
    "Pin important conversations to the top of your session list.",
    "Save reusable prompts in Snippets - accessible from the sidebar.",
    "Share conversations via the share button for team collaboration.",
    "Worker quotas are configured by admin in Settings.",
  ];

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Help & Shortcuts</DialogTitle>
      <DialogContent>
        <Tabs defaultValue="shortcuts" sx={{ mb: 2 }}>
          <Tab value="shortcuts" label="Keyboard Shortcuts" />
          <Tab value="tips" label="Tips & Tricks" />
          <Tab value="about" label="About" />
        </Tabs>
        <TabsPanel value="shortcuts">
          <Table size="small">
            <TableBody>
              {shortcuts.map((s) => (
                <TableRow key={s.key}>
                  <TableCell sx={{ width: 120 }}><Chip label={s.key} size="small" /></TableCell>
                  <TableCell>{s.action}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsPanel>
        <TabsPanel value="tips">
          <ul style={{ paddingLeft: 20, lineHeight: 2 }}>
            {tips.map((tip, i) => <li key={i} style={{ fontSize: 13 }}>{tip}</li>)}
          </ul>
        </TabsPanel>
        <TabsPanel value="about">
          <Typography variant="body2" sx={{ lineHeight: 1.8 }}>
            <strong>K-Agent v0.9.2</strong><br />
            Multi-tenant cloud agent platform - use Claude in your browser with isolated Docker containers.<br /><br />
            <strong>Quick Start:</strong>
          </Typography>
          <ol style={{ paddingLeft: 20, fontSize: 13 }}>
            <li>Configure <strong>Agent Config</strong> with your API credentials</li>
            <li>Set up <strong>Env</strong> variables for your project</li>
            <li>Create a <strong>Worker</strong> to launch your container</li>
            <li>Open <strong>Workspace</strong> to start using Claude</li>
          </ol>
          <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
            <Chip label="Q&A" color="success" size="small" />
            <Chip label="Dev Mode" color="primary" size="small" />
            <Chip label="Terminal" color="secondary" size="small" />
          </Stack>
        </TabsPanel>
      </DialogContent>
    </Dialog>
  );
}

function TabsPanel({ children }: { value: string; children: React.ReactNode }) {
  return <Box role="tabpanel" sx={{ pt: 1 }}>{children}</Box>;
}
