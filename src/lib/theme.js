const KEY = 'futuresort-portal-theme';
const root = document.documentElement;

/** Apply the stored theme and keep multiple tabs in sync. Call once at startup. */
export function initTheme() {
  const stored = localStorage.getItem(KEY);
  if (stored === 'dark' || stored === 'light') root.dataset.theme = stored;

  window.addEventListener('storage', (event) => {
    if (event.key !== KEY) return;
    if (event.newValue === 'dark' || event.newValue === 'light') root.dataset.theme = event.newValue;
    else delete root.dataset.theme;
  });
}

export function toggleTheme() {
  const current = root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const next = current === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  localStorage.setItem(KEY, next);
}

/** 'light' | 'dark' | 'system' (follows the operating system). */
export function getThemeMode() {
  const stored = localStorage.getItem(KEY);
  return stored === 'dark' || stored === 'light' ? stored : 'system';
}

export function setThemeMode(mode) {
  if (mode === 'light' || mode === 'dark') {
    root.dataset.theme = mode;
    localStorage.setItem(KEY, mode);
  } else {
    delete root.dataset.theme;
    localStorage.removeItem(KEY);
  }
}
