# Token Usage Statistics v0.0.1

## Overview

Per-user token consumption tracking with Recharts line chart visualization (hourly / daily granularity).

---

## Data Model

参见 `data-model.md` → `token_usage` 表。

---

## Recording Strategy

Container 内 Claude Code CLI 调用完成后，将 token 用量写入 `/data/.token_logs/{timestamp}.json`。宿主机 API 每 5 分钟扫描并入库。

```json
// /data/.token_logs/2026-04-27T14-30-00.json
{
  "input_tokens": 15000,
  "output_tokens": 3200,
  "cache_read_tokens": 5000,
  "cache_write_tokens": 1000,
  "model": "deepseek-v4-pro[1m]",
  "timestamp": "2026-04-27T14:30:00Z"
}
```

---

## API

| Endpoint | Description |
|----------|-------------|
| `GET /api/stats/tokens?period=hourly&from=...&to=...` | Time-series data points |
| `GET /api/stats/tokens/summary` | Today / this week / this month totals |

详见 `api-spec.md` → Token Stats。

---

## Frontend

### Chart Component

- **Library**: Recharts `<LineChart>`
- **Lines**: Input tokens (blue), Output tokens (green)
- **Toggle**: Hourly | Daily
- **Date Picker**: Ant Design `DatePicker.RangePicker`

### Summary Cards

```
┌──────────┐ ┌──────────┐ ┌──────────┐
│  Today   │ │ This Week│ │ This Month│
│  62,000  │ │  405,000 │ │ 1,510,000 │
│  tokens  │ │  tokens  │ │  tokens   │
└──────────┘ └──────────┘ └──────────┘
```

### Admin Global Monitoring

Admin 面板额外展示：
- **All-user token line chart** — 所有用户累计 token 趋势
- **Per-user bar chart** — 每个用户的 token 用量排名
