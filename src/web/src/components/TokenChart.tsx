import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

interface DataPoint {
  timestamp: string;
  input_tokens: number;
  output_tokens: number;
  total: number;
  requests?: number;
}

interface Props {
  data: DataPoint[];
  period: "hourly" | "daily";
}

export default function TokenChart({ data, period }: Props) {
  const fmt = period === "hourly" ? (t: string) => t.slice(11, 16) : (t: string) => t.slice(0, 10);

  return (
    <ResponsiveContainer width="100%" height={400}>
      <LineChart data={data} margin={{ top: 16, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="timestamp" tickFormatter={fmt} />
        <YAxis />
        <Tooltip labelFormatter={fmt} />
        <Legend />
        <Line type="monotone" dataKey="input_tokens" stroke="#1677ff" name="Input Tokens" dot={false} />
        <Line type="monotone" dataKey="output_tokens" stroke="#52c41a" name="Output Tokens" dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
