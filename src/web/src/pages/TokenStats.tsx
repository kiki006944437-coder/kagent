import { useEffect, useState } from "react";
import { Card, CardContent, Grid, Typography, Box, CircularProgress, ToggleButton, ToggleButtonGroup, TextField } from "@mui/material";
import TokenChart from "../components/TokenChart";
import api from "../api/client";

interface Point {
  timestamp: string;
  input_tokens: number;
  output_tokens: number;
  total: number;
  requests: number;
}

interface Summary {
  input: number;
  output: number;
  total: number;
}

export default function TokenStatsPage() {
  const [data, setData] = useState<Point[]>([]);
  const [summary, setSummary] = useState<{ today: Summary; this_week: Summary; this_month: Summary } | null>(null);
  const [period, setPeriod] = useState<"hourly" | "daily">("daily");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const params: Record<string, string> = { period };
        if (fromDate) params.from = new Date(fromDate).toISOString();
        if (toDate) params.to = new Date(toDate).toISOString();
        const { data: chartResp } = await api.get("/stats/tokens", { params });
        setData(chartResp.data.points || []);
        const { data: sumResp } = await api.get("/stats/tokens/summary");
        setSummary(sumResp.data);
      } catch { /* ignore */ }
      finally { setLoading(false); }
    })();
  }, [period, fromDate, toDate]);

  function fmt(n: number) {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return String(n);
  }

  return (
    <Box>
      {loading && <CircularProgress sx={{ display: "block", mx: "auto", mb: 2 }} size={24} />}
      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid item xs={3}>
          <Card><CardContent><Typography variant="h5">{fmt(summary?.today?.total ?? 0)}</Typography><Typography variant="caption" color="text.secondary">Today · tokens</Typography></CardContent></Card>
        </Grid>
        <Grid item xs={3}>
          <Card><CardContent><Typography variant="h5">{fmt(summary?.this_week?.total ?? 0)}</Typography><Typography variant="caption" color="text.secondary">This Week · tokens</Typography></CardContent></Card>
        </Grid>
        <Grid item xs={3}>
          <Card><CardContent><Typography variant="h5">{fmt(summary?.this_month?.total ?? 0)}</Typography><Typography variant="caption" color="text.secondary">This Month · tokens</Typography></CardContent></Card>
        </Grid>
        <Grid item xs={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: "flex", gap: 1, mb: 1 }}>
                <TextField type="date" size="small" label="From" InputLabelProps={{ shrink: true }} value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
                <TextField type="date" size="small" label="To" InputLabelProps={{ shrink: true }} value={toDate} onChange={(e) => setToDate(e.target.value)} />
              </Box>
              <ToggleButtonGroup value={period} exclusive size="small" onChange={(_, v) => v && setPeriod(v)}>
                <ToggleButton value="daily">Daily</ToggleButton>
                <ToggleButton value="hourly">Hourly</ToggleButton>
              </ToggleButtonGroup>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
      <Card>
        <CardContent>
          {data.length === 0 ? (
            <Typography textAlign="center" color="text.disabled" sx={{ py: 5 }}>
              No token data yet. Start using the agent.
            </Typography>
          ) : (
            <TokenChart data={data} period={period} />
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
