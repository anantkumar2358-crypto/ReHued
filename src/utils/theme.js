export const THEME_STORAGE_KEY = 'dialedgg:theme';

export const THEME_META_COLOR = {
  paper: '#EFEEEA',
  ink: '#111110',
};

export function getInitialTheme() {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'paper' || saved === 'ink') return saved;
    }
  } catch {
    // Ignore storage access failures
  }

  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'ink' : 'paper';
  }

  return 'paper';
}

export function applyTheme(theme) {
  const next = theme === 'ink' ? 'ink' : 'paper';

  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = next;
    document.documentElement.classList.toggle('dark', next === 'ink');

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', THEME_META_COLOR[next]);
    }
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    }
  } catch {
    // Ignore storage write failures
  }

  return next;
}
