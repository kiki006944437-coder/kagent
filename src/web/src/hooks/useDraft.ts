import { useEffect, useRef, useCallback } from "react";

/**
 * Auto-save form drafts to localStorage. Restores on mount.
 * Uses debounce (1s) to avoid excessive writes.
 */
export function useDraft(key: string, values: Record<string, unknown>) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Note: draft restore is handled by loadDraft() callers, not here
  // This hook handles auto-save only

  // Auto-save on values change (debounced 1s)
  const save = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const json = JSON.stringify(values);
      if (json.length > 200000) return; // 200KB limit
      localStorage.setItem(`draft:${key}`, json);
    }, 1000);
  }, [key, values]);

  useEffect(() => {
    save();
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [save]);
}

/** Load a saved draft from localStorage. Returns null if none. */
export function loadDraft(key: string): Record<string, unknown> | null {
  const saved = localStorage.getItem(`draft:${key}`);
  if (!saved) return null;
  try { return JSON.parse(saved); } catch { return null; }
}

/** Clear a saved draft. */
export function clearDraft(key: string) {
  localStorage.removeItem(`draft:${key}`);
}
