import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Box, Card, CardContent, Tabs, Tab, TextField, Button, Checkbox, FormControlLabel, IconButton, Menu, MenuItem, InputAdornment, Typography } from "@mui/material";
import GitHubIcon from "@mui/icons-material/GitHub";
import GoogleIcon from "@mui/icons-material/Google";
import PersonIcon from "@mui/icons-material/Person";
import LockIcon from "@mui/icons-material/Lock";
import LanguageIcon from "@mui/icons-material/Language";
import { useToast } from "../hooks/useToast";
import api from "../api/client";
import { login, register } from "../api/auth";
import { useTranslation } from "../i18n";

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState(0);
  const savedUser = localStorage.getItem("remembered_username") || "";
  const [username, setUsername] = useState(savedUser);
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(!!savedUser);
  const [showPw, setShowPw] = useState(false);
  const [regUser, setRegUser] = useState("");
  const [regPw, setRegPw] = useState("");
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { lang, t, setLang } = useTranslation();
  const { success, error } = useToast();
  const [langAnchor, setLangAnchor] = useState<null | HTMLElement>(null);

  useEffect(() => {
    if (searchParams.get("oauth") === "success") {
      const accessToken = searchParams.get("access_token");
      const refreshToken = searchParams.get("refresh_token");
      if (accessToken && refreshToken) {
        localStorage.setItem("access_token", accessToken);
        localStorage.setItem("refresh_token", refreshToken);
        success("Logged in via OAuth");
        navigate("/", { replace: true });
      }
    }
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await login(username, password);
      if (remember) localStorage.setItem("remembered_username", username);
      success(t("loginSuccess"));
      navigate("/");
    } catch {
      error(t("invalidCredentials"));
    } finally { setLoading(false); }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await register(regUser, regPw);
      await login(regUser, regPw);
      success(t("accountCreated"));
      navigate("/");
    } catch (e: any) {
      error(e.response?.data?.detail || "Registration failed");
    } finally { setLoading(false); }
  }

  return (
    <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", bgcolor: "#f0f2f5", flexDirection: "column" }}>
      <Card sx={{ width: 400 }}>
        <CardContent>
          <Tabs value={tab} onChange={(_, v) => setTab(v as number)} centered>
            <Tab label={t("logIn")} />
            <Tab label={t("register")} />
          </Tabs>
          {tab === 0 ? (
            <Box component="form" onSubmit={handleLogin}>
              <TextField
                fullWidth margin="normal" size="medium"
                placeholder={t("username")}
                value={username} onChange={(e) => setUsername(e.target.value)}
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><PersonIcon /></InputAdornment> } }}
              />
              <TextField
                fullWidth margin="normal" size="medium"
                type={showPw ? "text" : "password"}
                placeholder={t("password")}
                value={password} onChange={(e) => setPassword(e.target.value)}
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><LockIcon /></InputAdornment>, endAdornment: <InputAdornment position="end"><IconButton size="small" onClick={() => setShowPw(!showPw)}><LockIcon fontSize="small" /></IconButton></InputAdornment> } }}
              />
              <FormControlLabel
                control={<Checkbox checked={remember} onChange={(e) => setRemember(e.target.checked)} />}
                label={t("rememberMe")} sx={{ mt: 0.5 }} />
              <Button type="submit" variant="contained" loading={loading} fullWidth sx={{ mt: 1 }}>{t("logIn")}</Button>
              <Typography variant="caption" color="text.disabled" textAlign="center" display="block" sx={{ mt: 1 }}>or login with</Typography>
              <Box sx={{ display: "flex", gap: 1, justifyContent: "center", mt: 0.5, mb: 2 }}>
                <Button startIcon={<GitHubIcon />} onClick={async () => {
                  try {
                    const { data } = await api.get("/oauth/github/login", { params: { redirect_uri: window.location.origin + "/login" } });
                    if (data.data?.url) window.location.href = data.data.url;
                  } catch { error("GitHub OAuth not available"); }
                }}>GitHub</Button>
                <Button startIcon={<GoogleIcon />} onClick={async () => {
                  try {
                    const { data } = await api.get("/oauth/google/login", { params: { redirect_uri: window.location.origin + "/login" } });
                    if (data.data?.url) window.location.href = data.data.url;
                  } catch { error("Google OAuth not available"); }
                }}>Google</Button>
              </Box>
              <Typography variant="caption" color="text.disabled" textAlign="center" display="block">
                {t("forgotPassword")}
              </Typography>
            </Box>
          ) : (
            <Box component="form" onSubmit={handleRegister}>
              <TextField
                fullWidth margin="normal" size="medium"
                placeholder={t("username")}
                value={regUser} onChange={(e) => setRegUser(e.target.value)}
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><PersonIcon /></InputAdornment> } }}
              />
              <TextField
                fullWidth margin="normal" size="medium"
                type="password"
                placeholder={t("password")}
                value={regPw} onChange={(e) => setRegPw(e.target.value)}
                slotProps={{ input: { startAdornment: <InputAdornment position="start"><LockIcon /></InputAdornment> } }}
              />
              <Button type="submit" variant="contained" loading={loading} fullWidth sx={{ mt: 2 }}>{t("register")}</Button>
            </Box>
          )}
          <Typography variant="caption" color="text.disabled" textAlign="center" sx={{ mt: 2, display: "block" }}>
            K-Agent v0.9.2
          </Typography>
        </CardContent>
      </Card>
      <Box sx={{ mt: 2 }}>
        <Button size="small" onClick={(e) => setLangAnchor(e.currentTarget)} startIcon={<LanguageIcon />} sx={{ color: "#999" }}>
          {lang === "en" ? "English" : "中文"}
        </Button>
        <Menu anchorEl={langAnchor} open={Boolean(langAnchor)} onClose={() => setLangAnchor(null)}>
          <MenuItem selected={lang === "en"} onClick={() => { setLang("en"); setLangAnchor(null); }}>English</MenuItem>
          <MenuItem selected={lang === "zh"} onClick={() => { setLang("zh"); setLangAnchor(null); }}>中文</MenuItem>
        </Menu>
      </Box>
    </Box>
  );
}
