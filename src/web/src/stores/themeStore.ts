import { create } from "zustand";

type ThemeMode = "light" | "dark";

interface ThemeState {
  mode: ThemeMode;
  toggle: () => void;
  setMode: (m: ThemeMode) => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  mode: (localStorage.getItem("theme") as ThemeMode) || "light",
  toggle: () =>
    set((s) => {
      const next = s.mode === "light" ? "dark" : "light";
      localStorage.setItem("theme", next);
      return { mode: next };
    }),
  setMode: (m: ThemeMode) => {
    localStorage.setItem("theme", m);
    set({ mode: m });
  },
}));
