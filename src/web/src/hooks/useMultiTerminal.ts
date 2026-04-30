import { useState, useEffect } from "react";

export interface TermTab { key: string; label: string; uuid: string; }

function newUUID(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return "term-" + Math.random().toString(36).slice(2, 10);
}

const MAX_TABS = 5;

export function useMultiTerminal(initialSessionId?: string) {
  const [terms, setTerms] = useState<TermTab[]>(() => [
    { key: "term-1", label: "Terminal 1", uuid: initialSessionId || newUUID() },
  ]);
  const [activeKey, setActiveKey] = useState("term-1");
  const [counter, setCounter] = useState(1);

  // Sync initialSessionId changes (for URL-addressable terminals)
  useEffect(() => {
    if (initialSessionId) {
      setTerms([{ key: "term-1", label: "Terminal 1", uuid: initialSessionId }]);
      setActiveKey("term-1");
      setCounter(1);
    }
  }, [initialSessionId]);

  const atLimit = terms.length >= MAX_TABS;

  function addTerminal() {
    if (atLimit) return;
    const next = counter + 1;
    setCounter(next);
    const key = `term-${next}`;
    setTerms((t) => [...t, { key, label: `Terminal ${next}`, uuid: newUUID() }]);
    setActiveKey(key);
  }

  function removeTerminal(key: string) {
    if (terms.length <= 1) return;
    setTerms((t) => t.filter((x) => x.key !== key));
    if (activeKey === key) {
      setActiveKey(terms[0].key === key ? terms[1]?.key || "term-1" : terms[0].key);
    }
  }

  const activeSession = terms.find((t) => t.key === activeKey)?.uuid;

  return {
    terms,
    activeKey,
    setActiveKey,
    activeSession,
    atLimit,
    addTerminal,
    removeTerminal,
  };
}
