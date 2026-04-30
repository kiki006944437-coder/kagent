import api from "./client";

export async function login(username: string, password: string) {
  const { data } = await api.post("/auth/login", { username, password });
  const tokens = data.data;
  localStorage.setItem("access_token", tokens.access_token);
  localStorage.setItem("refresh_token", tokens.refresh_token);
  return tokens;
}

export function logout() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
  window.location.href = "/login";
}

export function getToken() {
  return localStorage.getItem("access_token");
}

export async function register(username: string, password: string) {
  const { data } = await api.post("/auth/register", { username, password });
  const tokens = data.data;
  localStorage.setItem("access_token", tokens.access_token);
  localStorage.setItem("refresh_token", tokens.refresh_token);
  return tokens;
}

export function isAuthenticated() {
  return !!getToken();
}

// Also export as a namespace for consumers that prefer destructuring
const auth = { login, logout, getToken, register, isAuthenticated };
export default auth;
