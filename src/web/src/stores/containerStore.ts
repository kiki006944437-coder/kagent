import { create } from "zustand";
import api from "../api/client";

interface ContainerStatus {
  status: string;
  container_id: string | null;
  port: number | null;
  created_at: string | null;
}

interface ContainerState {
  status: ContainerStatus | null;
  loading: boolean;
  fetchStatus: () => Promise<void>;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  restart: () => Promise<void>;
}

export const useContainerStore = create<ContainerState>((set) => ({
  status: null,
  loading: false,
  fetchStatus: async () => {
    set({ loading: true });
    const { data } = await api.get("/containers/status");
    set({ status: data.data, loading: false });
  },
  start: async () => {
    set({ loading: true });
    const { data } = await api.post("/containers/start");
    set({ status: data.data, loading: false });
  },
  stop: async () => {
    set({ loading: true });
    const { data } = await api.post("/containers/stop");
    set({ status: data.data, loading: false });
  },
  restart: async () => {
    set({ loading: true });
    const { data } = await api.post("/containers/restart");
    set({ status: data.data, loading: false });
  },
}));
