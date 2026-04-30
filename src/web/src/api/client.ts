import axios from "axios";

const api = axios.create({ baseURL: "/api", timeout: 30000 });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let _refreshPromise: Promise<void> | null = null;

async function doRefresh(): Promise<void> {
  const refresh = localStorage.getItem("refresh_token");
  if (!refresh) throw new Error("No refresh token");

  const { data } = await axios.post("/api/auth/refresh", { refresh_token: refresh });
  const tokens = data.data;
  localStorage.setItem("access_token", tokens.access_token);
  localStorage.setItem("refresh_token", tokens.refresh_token);
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const orig = error.config;
    if (error.response?.status === 401 && !orig._retry) {
      orig._retry = true;

      try {
        // Deduplicate concurrent refresh calls
        if (!_refreshPromise) {
          _refreshPromise = doRefresh()
            .finally(() => { _refreshPromise = null; });
        }
        await _refreshPromise;

        orig.headers.Authorization = `Bearer ${localStorage.getItem("access_token")}`;
        return api(orig);
      } catch {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        _refreshPromise = null;
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  },
);

export default api;
