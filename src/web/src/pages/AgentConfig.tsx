import { useEffect, useState } from "react";
import { Card, CardContent, TextField, Button, Select, MenuItem, FormControl, InputLabel, Switch, FormControlLabel, Typography, Box, CircularProgress, Stack } from "@mui/material";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import { useToast } from "../hooks/useToast";
import api from "../api/client";
import { useTranslation } from "../i18n";

export default function AgentConfigPage() {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [writeSettings, setWriteSettings] = useState(true);
  const [config, setConfig] = useState<Record<string, string>>({
    driver: "claude", base_url: "https://api.deepseek.com/anthropic",
    model: "deepseek-v4-pro[1m]", opus_model: "deepseek-v4-pro[1m]",
    sonnet_model: "deepseek-v4-pro[1m]", haiku_model: "deepseek-v4-flash",
    subagent_model: "deepseek-v4-flash", effort_level: "max",
    compress_threshold: "30", auth_token: "",
  });
  const { success, error } = useToast();
  const { t } = useTranslation();

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const { data } = await api.get("/users/me/agent-config");
        if (data.data) setConfig((p) => ({ ...p, ...data.data }));
      } finally { setLoading(false); }
    })();
  }, []);

  const set = (k: string, v: string) => setConfig((p) => ({ ...p, [k]: v }));

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put("/users/me/agent-config", config);
      if (writeSettings) {
        try {
          await api.post("/containers/write-settings-json", {});
          success("Config saved & synced to container");
        } catch {
          success("Config saved (container not running — settings will apply on next start)");
        }
      } else { success("Config saved"); }
    } catch { error("Failed to save config"); }
    finally { setSaving(false); }
  }

  async function handleTest() {
    try {
      await api.put("/users/me/agent-config", config);
      const { data } = await api.post("/users/me/agent-config/test");
      if (data.data?.ok) success(data.data.message || "Connection OK");
      else error(data.data?.message || "Test failed");
    } catch { error("Test failed — check config and server"); }
  }

  if (loading) return <Box sx={{ display: "flex", justifyContent: "center", mt: 5 }}><CircularProgress /></Box>;

  const sel = (label: string, key: string, opts: { value: string; label: string; disabled?: boolean }[]) => (
    <FormControl fullWidth size="small" sx={{ mb: 2 }}>
      <InputLabel>{label}</InputLabel>
      <Select value={config[key] || ""} label={label} onChange={(e) => set(key, e.target.value)}>
        {opts.map((o) => <MenuItem key={o.value} value={o.value} disabled={o.disabled}>{o.label}</MenuItem>)}
      </Select>
    </FormControl>
  );

  const txt = (label: string, key: string, placeholder = "", type = "text") => (
    <TextField label={label} type={type} fullWidth size="small" placeholder={placeholder}
      value={config[key] || ""} onChange={(e) => set(key, e.target.value)} sx={{ mb: 2 }} />
  );

  return (
    <Box component="form" onSubmit={handleSave}>
      <Card>
        <CardContent>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Typography variant="h6">{t("agentConfig")}</Typography>
            <Stack direction="row" spacing={1} alignItems="center">
              <Button size="small" startIcon={<CloudUploadIcon />} onClick={async () => {
                try {
                  const { data } = await api.post("/ext/publish", {
                    item_type: "agent_config", name: "default", title: "Claude API Config",
                  });
                  success(data.data?.message || "Published");
                } catch (e: any) { error(e.response?.data?.detail || "Failed"); }
              }}>Publish</Button>
              <Typography variant="caption" color="text.disabled">Write to ~/.claude/settings.json</Typography>
              <FormControlLabel control={<Switch checked={writeSettings} onChange={(e) => setWriteSettings(e.target.checked)} />} label="" />
            </Stack>
          </Stack>

          {sel(t("agentDriver"), "driver", [
            { value: "claude", label: "Claude (Anthropic-compatible API)" },
            { value: "qwen", label: "Qwen — Coming Soon", disabled: true },
            { value: "kimi", label: "Kimi — Coming Soon", disabled: true },
          ])}
          {txt("API Base URL", "base_url", "https://api.deepseek.com/anthropic")}

          <TextField label="Auth Token" type="password" fullWidth size="small" placeholder="sk-... (unchanged if empty)"
            value={config.auth_token || ""} onChange={(e) => set("auth_token", e.target.value)} sx={{ mb: 2 }}
            slotProps={{ input: { endAdornment: <Button size="small" onClick={handleTest}>Test</Button> } }} />

          {txt(t("modelName") + " (default)", "model", "deepseek-v4-pro[1m]")}
          {txt("Opus-tier Model", "opus_model", "deepseek-v4-pro[1m]")}
          {txt("Sonnet-tier Model", "sonnet_model", "deepseek-v4-pro[1m]")}
          {txt("Haiku-tier Model", "haiku_model", "deepseek-v4-flash")}
          {txt("Sub-agent Model", "subagent_model", "deepseek-v4-flash")}

          {sel("Effort Level", "effort_level", [
            { value: "min", label: "Min — Fastest" },
            { value: "medium", label: "Medium" },
            { value: "max", label: "Max — Best results" },
          ])}
          {txt(t("compressThreshold"), "compress_threshold", "", "number")}

          <Button type="submit" variant="contained" loading={saving}>{t("save")}</Button>
        </CardContent>
      </Card>
    </Box>
  );
}
