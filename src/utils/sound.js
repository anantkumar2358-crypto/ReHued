export const SOUND_STORAGE_KEY = 'rehued:sound';

let audioCtx = null;

export function getInitialSoundEnabled() {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(SOUND_STORAGE_KEY) === 'on';
    }
  } catch {
    // Ignore storage read errors
  }
  return false;
}

export function saveSoundPreference(enabled) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SOUND_STORAGE_KEY, enabled ? 'on' : 'off');
    }
  } catch {
    // Ignore storage write errors
  }
}

function getContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone({ freq, endFreq = freq, duration = 0.06, gainPeak = 0.045, type = 'triangle', delay = 0 }) {
  const ctx = getContext();
  if (!ctx) return;

  try {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(gainPeak, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.01);
  } catch {
    // Ignore audio scheduling errors
  }
}

export function playSubmitSound(enabled) {
  if (!enabled) return;
  playTone({ freq: 392, endFreq: 523.25, duration: 0.045, gainPeak: 0.04, type: 'triangle' });
}

export function playResultSound(enabled, score) {
  if (!enabled) return;
  if (score >= 8.5) {
    playTone({ freq: 523.25, duration: 0.065, gainPeak: 0.04, type: 'sine', delay: 0 });
    playTone({ freq: 659.25, duration: 0.09, gainPeak: 0.04, type: 'sine', delay: 0.055 });
  } else if (score >= 6) {
    playTone({ freq: 440, duration: 0.065, gainPeak: 0.038, type: 'sine', delay: 0 });
    playTone({ freq: 523.25, duration: 0.08, gainPeak: 0.036, type: 'sine', delay: 0.05 });
  } else {
    playTone({ freq: 349.23, endFreq: 293.66, duration: 0.09, gainPeak: 0.035, type: 'sine' });
  }
}

export function playGradeSound(enabled, grade) {
  if (!enabled) return;
  const notes =
    grade === 'S' || grade === 'A'
      ? [523.25, 659.25, 783.99]
      : grade === 'B'
        ? [440, 554.37, 659.25]
        : [392, 440];
  notes.forEach((freq, idx) => {
    playTone({ freq, duration: 0.1, gainPeak: 0.035, type: 'sine', delay: idx * 0.065 });
  });
}
