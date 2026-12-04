const PLAYER_NAME_KEY = 'dialedgg:player-name';

export const MIN_NAME_LEN = 2;
export const MAX_NAME_LEN = 16;

export function sanitizePlayerName(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, MAX_NAME_LEN);
}

export function validatePlayerName(raw) {
  const withoutTags =
    typeof raw === 'string'
      ? raw.replace(/<[^>]*>/g, '').replace(/[<>]/g, '').trim()
      : '';
  if (withoutTags.length < MIN_NAME_LEN) {
    return {
      valid: false,
      clean: withoutTags,
      error: `Name must be at least ${MIN_NAME_LEN} characters.`,
    };
  }
  if (withoutTags.length > MAX_NAME_LEN) {
    return {
      valid: false,
      clean: withoutTags.slice(0, MAX_NAME_LEN),
      error: `Name must be at most ${MAX_NAME_LEN} characters.`,
    };
  }
  return { valid: true, clean: withoutTags, error: null };
}

export function getStoredPlayerName() {
  try {
    if (typeof localStorage === 'undefined') return '';
    const raw = localStorage.getItem(PLAYER_NAME_KEY);
    if (!raw) return '';
    const res = validatePlayerName(raw);
    return res.valid ? res.clean : '';
  } catch {
    return '';
  }
}

export function saveStoredPlayerName(raw) {
  const res = validatePlayerName(raw);
  if (!res.valid) return res;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PLAYER_NAME_KEY, res.clean);
    }
  } catch {
    // Ignore storage quota errors
  }
  return res;
}
