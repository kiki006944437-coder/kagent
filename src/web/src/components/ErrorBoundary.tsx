import { Component } from "react";
import { Box, Button, Typography } from "@mui/material";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";

interface Props { children: React.ReactNode }
interface State { error: Error | null }

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <Box sx={{ textAlign: "center", py: 10 }}>
          <ErrorOutlineIcon sx={{ fontSize: 64, color: "error.main" }} />
          <Typography variant="h4" sx={{ mt: 2 }}>Something went wrong</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1, mb: 3 }}>
            {this.state.error.message}
          </Typography>
          <Button variant="contained" onClick={() => { this.setState({ error: null }); window.location.reload(); }}>
            Reload Page
          </Button>
        </Box>
      );
    }
    return this.props.children;
  }
}
