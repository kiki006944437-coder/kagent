import { create } from "zustand";
import api from "../api/client";

interface User {
  id: string;
  username: string;
  is_admin: boolean;
  is_active: boolean;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  fetchUser: () => Promise<void>;
  clear: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: true,
  fetchUser: async () => {
    try {
      const { data } = await api.get("/users/me");
      set({ user: data.data, loading: false });
    } catch {
      set({ user: null, loading: false });
    }
  },
  clear: () => set({ user: null, loading: false }),
}));
