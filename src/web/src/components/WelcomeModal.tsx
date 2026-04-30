import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Chip, Stepper, Step, StepLabel, Box, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";
import SettingsIcon from "@mui/icons-material/Settings";
import BuildIcon from "@mui/icons-material/Build";
import CloudIcon from "@mui/icons-material/Cloud";
import ApiIcon from "@mui/icons-material/Api";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function WelcomeModal({ open, onClose }: Props) {
  const navigate = useNavigate();

  const steps = [
    { title: "Agent Config", desc: "Set your API credentials", icon: <SettingsIcon />, path: "/agent-config" },
    { title: "Env Variables", desc: "Configure project environment", icon: <BuildIcon />, path: "/env" },
    { title: "Create Worker", desc: "Launch your first container", icon: <CloudIcon />, path: "/workers" },
    { title: "Start Using", desc: "Open workspace and chat with Claude", icon: <ApiIcon />, path: "/workspace" },
  ];

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Welcome to K-Agent</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Your cloud Claude workspace is ready. Follow these steps to get started:
        </Typography>
        <Stepper activeStep={-1} orientation="vertical">
          {steps.map((s) => (
            <Step key={s.title}>
              <StepLabel icon={s.icon}>
                {s.title} — <Typography variant="caption" color="text.secondary">{s.desc}</Typography>
              </StepLabel>
            </Step>
          ))}
        </Stepper>
        <Box sx={{ mt: 2, display: "flex", gap: 1, justifyContent: "center" }}>
          {steps.map((s) => (
            <Button key={s.path} size="small" startIcon={s.icon}
              onClick={() => { navigate(s.path); onClose(); }}>{s.title}</Button>
          ))}
        </Box>
        <Typography variant="caption" color="text.disabled" textAlign="center" sx={{ mt: 1.5, display: "block" }}>
          Need help? Press <Chip label="?" size="small" /> anywhere for keyboard shortcuts and tips.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button variant="contained" onClick={onClose}>Get Started</Button>
      </DialogActions>
    </Dialog>
  );
}
