import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import { Alert, Stack } from "@mui/material";

interface ToastMsg { id: number; text: string; severity: "success" | "error" | "warning" | "info"; }

const ToastCtx = createContext<{ show: (text: string, severity: ToastMsg["severity"]) => void }>({
  show: () => {},
});

let _id = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMsg[]>([]);

  const show = useCallback((text: string, severity: ToastMsg["severity"]) => {
    const id = ++_id;
    setToasts((prev) => [...prev.slice(-4), { id, text, severity }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3000);
  }, []);

  return (
    <ToastCtx.Provider value={{ show }}>
      {children}
      <Stack spacing={1} sx={{ position: "fixed", top: 60, left: "50%", transform: "translateX(-50%)", zIndex: 9999 }}>
        {toasts.map((t) => (
          <Alert key={t.id} severity={t.severity} variant="filled" sx={{ minWidth: 200, boxShadow: 3 }}>
            {t.text}
          </Alert>
        ))}
      </Stack>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const { show } = useContext(ToastCtx);
  return {
    success: useCallback((msg: string) => show(msg, "success"), [show]),
    error: useCallback((msg: string) => show(msg, "error"), [show]),
    warning: useCallback((msg: string) => show(msg, "warning"), [show]),
    info: useCallback((msg: string) => show(msg, "info"), [show]),
  };
}
