import { useEffect, useState } from "react";
import { Progress, Tooltip } from "antd";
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
        // Estimate context usage: ~100K tokens per 10% in a typical Claude session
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
      <div style={{ padding: "4px 12px" }}>
        <Progress
          percent={percent}
          strokeColor={color}
          size="small"
          format={(p) => `Context ~${p}%`}
        />
      </div>
    </Tooltip>
  );
}
