import { Box, Button, Typography, Stack } from "@mui/material";
import { useNavigate } from "react-router-dom";
import SearchOffIcon from "@mui/icons-material/SearchOff";

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <Box sx={{ textAlign: "center", py: 10 }}>
      <SearchOffIcon sx={{ fontSize: 64, color: "text.disabled" }} />
      <Typography variant="h4" sx={{ mt: 2 }}>Page Not Found</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1, mb: 3 }}>
        The page you're looking for doesn't exist or has been moved.
      </Typography>
      <Stack direction="row" spacing={1} justifyContent="center">
        <Button variant="contained" onClick={() => navigate("/")}>Dashboard</Button>
        <Button variant="outlined" onClick={() => navigate("/workers")}>Workers</Button>
        <Button variant="outlined" onClick={() => navigate("/workspace")}>Workspace</Button>
      </Stack>
      <Typography variant="caption" color="text.disabled" sx={{ mt: 2, display: "block" }}>
        K-Agent v0.9.2 · <a href="/agent-config">Agent Config</a> · <a href="/env">Env</a> · <a href="/skills">Skills</a>
      </Typography>
    </Box>
  );
}
