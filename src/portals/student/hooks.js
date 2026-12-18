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

/** Countdown against a server deadline. `serverNow` corrects the browser clock. Announces 5 minutes, 1 minute, and expiry once. */
export function useServerCountdown(deadline, serverNow) {
  const offset = useRef(0);
  const band = useRef('');
  const [left, setLeft] = useState(null);
  const [announce, setAnnounce] = useState('');
  useEffect(() => {
    if (typeof serverNow === 'number') offset.current = serverNow - Date.now();
  }, [serverNow]);
  useEffect(() => {
    band.current = '';
    if (!deadline) { setLeft(null); setAnnounce(''); return undefined; }
    const tick = () => {
      const seconds = Math.max(0, Math.round((deadline - (Date.now() + offset.current)) / 1000));
      setLeft(seconds);
      const next = seconds === 0 ? 'done' : seconds <= 60 ? 'minute' : seconds <= 300 ? 'five' : 'ok';
      if (next === band.current) return;
      band.current = next;
      if (next === 'done') setAnnounce('Time is up. Your quiz is being submitted.');
      else if (next === 'minute') setAnnounce('1 minute remaining.');
      else if (next === 'five') setAnnounce('5 minutes remaining.');
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [deadline]);
  return [left, announce];
}

export const clock = (seconds) => {
  if (seconds == null) return '';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remain = seconds % 60;
  const body = `${String(minutes).padStart(2, '0')}:${String(remain).padStart(2, '0')}`;
  return hours > 0 ? `${hours}:${body}` : body;
};
