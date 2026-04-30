import { useSnackbar, type VariantType } from "notistack";
import { useCallback } from "react";

export function useToast() {
  const { enqueueSnackbar } = useSnackbar();

  const toast = useCallback(
    (msg: string, variant: VariantType = "default") => {
      enqueueSnackbar(msg, { variant, autoHideDuration: 3000, anchorOrigin: { vertical: "top", horizontal: "center" } });
    },
    [enqueueSnackbar],
  );

  const success = useCallback((msg: string) => toast(msg, "success"), [toast]);
  const error = useCallback((msg: string) => toast(msg, "error"), [toast]);
  const warning = useCallback((msg: string) => toast(msg, "warning"), [toast]);
  const info = useCallback((msg: string) => toast(msg, "info"), [toast]);

  return { toast, success, error, warning, info };
}
