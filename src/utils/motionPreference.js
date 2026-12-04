export const MOTION_STORAGE_KEY = 'rehued:motion';

export function getInitialMotionEnabled(reducedMotion = false) {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(MOTION_STORAGE_KEY);
      if (saved === 'off') return false;
      if (saved === 'on') return true;
    }
  } catch {
    // Ignore storage read errors
  }
  return !reducedMotion;
}

export function saveMotionPreference(enabled) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(MOTION_STORAGE_KEY, enabled ? 'on' : 'off');
    }
  } catch {
    // Ignore storage write errors
  }
}
