import { useEffect, useState } from "react";
import { LinearProgress, Tooltip, Box } from "@mui/material";
import api from "../api/client";

interface Props {
  threshold: number;
  onCompress: () => void;
}

export default function ContextBar({ threshold, onCompress }: Props) {
  const [percent, setPercent] = useState(0);
  const [triggered, setTriggered] = useState(false);

  useEffect(() => {
    const fetchUsage = async () => {
      try {
        const { data } = await api.get("/stats/tokens/summary");
        const today = data.data.today.total;
        const estimated = Math.min(100, Math.round(today / 10000));
        setPercent(estimated);
      } catch { /* ignore */ }
    };
    fetchUsage();
    const interval = setInterval(fetchUsage, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (percent >= threshold && !triggered) {
      setTriggered(true);
      onCompress();
    }
    if (percent < threshold) {
      setTriggered(false);
    }
  }, [percent, threshold]);

  const color = percent < threshold * 0.7 ? "#52c41a" : percent < threshold ? "#faad14" : "#ff4d4f";

  return (
    <Tooltip title={`Est. context: ${percent.toFixed(0)}% (compress at ${threshold}%)`}>
      <Box sx={{ px: 1.5, py: 0.5 }}>
        <LinearProgress
          variant="determinate"
          value={percent}
          sx={{ height: 8, borderRadius: 1, "& .MuiLinearProgress-bar": { bgcolor: color } }}
        />
        <Box component="span" sx={{ fontSize: 11, color: "text.secondary" }}>Context ~{percent}%</Box>
      </Box>
    </Tooltip>
  );
}
