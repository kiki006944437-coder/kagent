import { useEffect, useState } from "react";
import { Card, CardContent, TextField, Button, Divider, Typography, Box, CircularProgress, Stack } from "@mui/material";
import { useToast } from "../../hooks/useToast";
import api from "../../api/client";

export default function SettingsPage() {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<Record<string, string>>({
    max_global_workers: "8", max_user_workers: "3",
    default_cpu_limit: "", default_mem_limit: "",
    announcement: "", idle_timeout: "3600",
    default_model: "deepseek-v4-pro[1m]",
    default_base_url: "https://api.deepseek.com/anthropic",
    oauth_github_client_id: "", oauth_github_client_secret: "",
    oauth_google_client_id: "", oauth_google_client_secret: "",
  });
  const { success, error } = useToast();

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [sRes, qRes] = await Promise.all([
          api.get("/admin/settings"),
          api.get("/admin/quotas"),
        ]);
        const s = sRes.data?.data?.settings || sRes.data?.settings || {};
        const q = qRes.data?.data || {};
        setSettings((prev) => ({
          ...prev,
          max_global_workers: String(q.max_global_workers || prev.max_global_workers),
          max_user_workers: String(q.max_user_workers || prev.max_user_workers),
          default_cpu_limit: q.default_cpu_limit || "",
          default_mem_limit: q.default_mem_limit || "",
          announcement: s.announcement || "",
          idle_timeout: s.idle_timeout ? String(parseInt(s.idle_timeout as string)) : prev.idle_timeout,
          default_model: s.default_model || prev.default_model,
          default_base_url: s.default_base_url || prev.default_base_url,
          oauth_github_client_id: s.oauth_github_client_id || "",
          oauth_github_client_secret: s.oauth_github_client_secret || "",
          oauth_google_client_id: s.oauth_google_client_id || "",
          oauth_google_client_secret: s.oauth_google_client_secret || "",
        }));
      } finally { setLoading(false); }
    })();
  }, []);

  const set = (k: string, v: string) => setSettings((p) => ({ ...p, [k]: v }));

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const quotas = {
        max_global_workers: settings.max_global_workers,
        max_user_workers: settings.max_user_workers,
        default_cpu_limit: settings.default_cpu_limit,
        default_mem_limit: settings.default_mem_limit,
      };
      const sysSettings: Record<string, string> = {};
      for (const [k, v] of Object.entries(settings)) {
        if (!(k in quotas)) sysSettings[k] = v;
      }
      await Promise.all([
        api.put("/admin/quotas", quotas),
        api.post("/admin/settings", sysSettings),
      ]);
      success("Settings saved");
    } catch { error("Failed to save"); }
    finally { setSaving(false); }
  }

  if (loading) return <Box sx={{ display: "flex", justifyContent: "center", mt: 5 }}><CircularProgress /></Box>;

  const field = (label: string, key: string, placeholder = "", type = "text", extra = "") => (
    <Box sx={{ mb: 2 }}>
      <TextField label={label} type={type} fullWidth size="small" placeholder={placeholder}
        value={settings[key]} onChange={(e) => set(key, e.target.value)}
        helperText={extra || undefined} />
    </Box>
  );

  return (
    <Box component="form" onSubmit={handleSave} sx={{ maxWidth: 600 }}>
      <Card>
        <CardContent>
          <Typography variant="h6">System Settings</Typography>

          <Divider sx={{ my: 2 }}><Typography variant="caption">Worker Quotas</Typography></Divider>
          {field("Max Global Workers", "max_global_workers", "", "number", "Total concurrent workers across all users")}
          {field("Max Workers Per User", "max_user_workers", "", "number", "Maximum workers a single user can run simultaneously")}

          <Divider sx={{ my: 2 }}><Typography variant="caption">Default Resource Limits</Typography></Divider>
          {field("Default CPU Limit (cores)", "default_cpu_limit", "e.g. 1.0", "text", "e.g. 1.0 = 1 core, 0.5 = half core. Leave empty for unlimited")}
          {field("Default Memory Limit", "default_mem_limit", "e.g. 2g", "text", "e.g. 512m, 1g, 2g. Leave empty for unlimited")}

          <Divider sx={{ my: 2 }}><Typography variant="caption">Defaults</Typography></Divider>
          {field("Default Model", "default_model", "deepseek-v4-pro[1m]")}
          {field("Default API Base URL", "default_base_url", "https://api.deepseek.com/anthropic")}

          <Box sx={{ mb: 2 }}>
            <Stack direction="row" spacing={1} alignItems="flex-start">
              <TextField label="Announcement" size="small" fullWidth placeholder="e.g. Maintenance at 10PM..."
                value={settings.announcement} onChange={(e) => set("announcement", e.target.value)}
                helperText="Save first, then Broadcast to push instantly to all users." />
              <Button variant="outlined" sx={{ mt: 0.5 }} onClick={async () => {
                const msg = settings.announcement;
                if (!msg) { error("Enter a message first"); return; }
                try { await api.post("/admin/announce", { message: msg }); success("Broadcast sent!"); }
                catch { error("Broadcast failed"); }
              }}>Broadcast</Button>
            </Stack>
          </Box>
          {field("Idle Timeout (seconds)", "idle_timeout", "", "number")}

          <Divider sx={{ my: 2 }}><Typography variant="caption">OAuth / SSO</Typography></Divider>
          {field("GitHub Client ID", "oauth_github_client_id", "GitHub OAuth App Client ID")}
          {field("GitHub Client Secret", "oauth_github_client_secret", "GitHub OAuth App Client Secret", "password")}
          {field("Google Client ID", "oauth_google_client_id", "Google OAuth Client ID")}
          {field("Google Client Secret", "oauth_google_client_secret", "Google OAuth Client Secret", "password")}

          <Button type="submit" variant="contained" loading={saving} sx={{ mt: 1 }}>Save</Button>
        </CardContent>
      </Card>
    </Box>
  );
}
