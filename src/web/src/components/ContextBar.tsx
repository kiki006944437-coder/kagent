import { useEffect, useState } from "react";
import { Progress, Tooltip } from "antd";

interface Props {
  threshold: number;
  onCompress: () => void;
}

export default function ContextBar({ threshold, onCompress }: Props) {
  const [percent, setPercent] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      // Simulate context tracking — in production, read from Claude Code output
      setPercent((p) => {
        const delta = Math.random() * 5;
        return Math.min(100, p + delta);
      });
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (percent >= threshold) {
      onCompress();
    }
  }, [percent, threshold]);

  const color = percent < threshold * 0.7 ? "#52c41a" : percent < threshold ? "#faad14" : "#ff4d4f";

  return (
    <Tooltip title={`Context: ${percent.toFixed(1)}% (compress at ${threshold}%)`}>
      <div style={{ padding: "4px 12px" }}>
        <Progress
          percent={Math.round(percent)}
          strokeColor={color}
          size="small"
          format={(p) => `Context ${p}%`}
        />
      </div>
    </Tooltip>
  );
}
