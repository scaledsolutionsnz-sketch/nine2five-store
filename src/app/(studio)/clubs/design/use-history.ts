import { useCallback, useState } from "react";

const LIMIT = 80;
const TOGETHER = 500; // ms. A slider drag is one step, not hundreds

/** State you can step back and forward through. */
export function useHistory<T>(first: T) {
  const [h, setH] = useState({ past: [] as T[], now: first, next: [] as T[], at: 0 });
  const set = useCallback((change: (now: T) => T) => {
    const at = Date.now();
    setH((h) => {
      const now = change(h.now);
      if (now === h.now) return h;
      return { past: at - h.at < TOGETHER ? h.past : [...h.past.slice(-LIMIT), h.now], now, next: [], at };
    });
  }, []);
  const undo = useCallback(() => setH((h) => (h.past.length ? { past: h.past.slice(0, -1), now: h.past[h.past.length - 1], next: [h.now, ...h.next], at: 0 } : h)), []);
  const redo = useCallback(() => setH((h) => (h.next.length ? { past: [...h.past, h.now], now: h.next[0], next: h.next.slice(1), at: 0 } : h)), []);
  /** Puts something in place with nothing to step back to. */
  const reset = useCallback((now: T) => setH({ past: [], now, next: [], at: 0 }), []);
  return { now: h.now, set, undo, redo, reset, canUndo: h.past.length > 0, canRedo: h.next.length > 0 };
}
