// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  SOUND_STORAGE_KEY,
  getInitialSoundEnabled,
  playGradeSound,
  playResultSound,
  playSubmitSound,
  saveSoundPreference,
} from './sound.js';

describe('sound preference & safe WebAudio helpers', () => {
  afterEach(() => {
    localStorage.removeItem(SOUND_STORAGE_KEY);
  });

  it('defaults to OFF and persists explicit toggles', () => {
    expect(getInitialSoundEnabled()).toBe(false);
    saveSoundPreference(true);
    expect(getInitialSoundEnabled()).toBe(true);
    saveSoundPreference(false);
    expect(getInitialSoundEnabled()).toBe(false);
  });

  it('safely no-ops when disabled or when WebAudio is unavailable', () => {
    expect(() => playSubmitSound(false)).not.toThrow();
    expect(() => playResultSound(false, 9.2)).not.toThrow();
    expect(() => playGradeSound(false, 'S')).not.toThrow();
    expect(() => playSubmitSound(true)).not.toThrow();
  });
});
