import { useCallback, useEffect, useRef, useState } from 'react';
import { store } from './helpers.js';

/** Value persisted to localStorage (debounced). Returns [value, setValue, savedAt, clear]. */
export function useDraft(key, initial) {
  const [value, setValue] = useState(() => store.get(key, initial));
  const [savedAt, setSavedAt] = useState(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    const timer = window.setTimeout(() => { store.set(key, value); setSavedAt(new Date()); }, 500);
    return () => window.clearTimeout(timer);
  }, [key, value]);
  const clear = useCallback(() => { store.remove(key); setSavedAt(null); }, [key]);
  return [value, setValue, savedAt, clear];
}

/** Browser warning when closing or reloading the tab with unsaved work. */
export function useUnsavedWarning(active) {
  useEffect(() => {
    if (!active) return undefined;
    const handler = (event) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [active]);
}

/** Seconds remaining until `endAt` (ms timestamp), or null when there is no deadline. */
export function useCountdown(endAt) {
  const [left, setLeft] = useState(() => endAt ? Math.max(0, Math.round((endAt - Date.now()) / 1000)) : null);
  useEffect(() => {
    if (!endAt) { setLeft(null); return undefined; }
    const tick = () => setLeft(Math.max(0, Math.round((endAt - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [endAt]);
  return left;
}

export const clock = (seconds) => {
  if (seconds == null) return '';
  const m = Math.floor(seconds / 60), s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};
