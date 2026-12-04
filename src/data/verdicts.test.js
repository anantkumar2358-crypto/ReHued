import { describe, expect, it } from 'vitest';
import { VERDICT_LINES, getVerdict } from './verdicts.js';

describe('verdicts', () => {
  it('contains at least 14 distinct dry verdict lines with no exclamation marks', () => {
    expect(new Set(VERDICT_LINES).size).toBeGreaterThanOrEqual(14);
    for (const line of VERDICT_LINES) {
      expect(line).not.toContain('!');
      expect(line.trim().length).toBeGreaterThan(4);
    }
  });

  it('covers each score band cleanly', () => {
    const t = { h: 200, s: 70, b: 60 };
    expect(getVerdict(t, t, 10)).toBe('Exact match.');
    expect(getVerdict(t, { h: 201, s: 70, b: 60 }, 9.8)).toBe('Virtually identical.');
    expect(getVerdict(t, { h: 202, s: 71, b: 61 }, 9.4)).toBe('Very close.');
    expect(getVerdict(t, { h: 214, s: 58, b: 48 }, 7.5)).toBe('Right family, slightly off.');
    expect(getVerdict(t, { h: 230, s: 45, b: 42 }, 5.2)).toBe('Off in both hue and value.');
    expect(getVerdict(t, { h: 20, s: 30, b: 95 }, 1.2)).toBe('Different color altogether.');
  });

  it('handles hue wraparound (358 <-> 2) without treating it as a large hue jump', () => {
    const target = { h: 358, s: 75, b: 65 };
    const guess = { h: 2, s: 75, b: 42 }; // hue diff is only +4 deg, bri diff is -23
    expect(getVerdict(target, guess, 6.2)).toBe('Right hue, too dark.');
  });

  it('handles near-gray / near-black targets appropriately regardless of hue angle', () => {
    expect(getVerdict({ h: 10, s: 5, b: 70 }, { h: 190, s: 5, b: 70 }, 9.0)).toBe(
      'Missed the gray balance.'
    );
    expect(getVerdict({ h: 10, s: 5, b: 70 }, { h: 190, s: 35, b: 70 }, 5.0)).toBe(
      'Too colorful for a neutral target.'
    );
    expect(getVerdict({ h: 10, s: 8, b: 50 }, { h: 10, s: 8, b: 70 }, 6.5)).toBe(
      'Off in lightness on a neutral tone.'
    );
  });

  it('distinguishes warm/cool shift, saturation, and brightness issues', () => {
    expect(getVerdict({ h: 210, s: 70, b: 60 }, { h: 20, s: 70, b: 60 }, 3.5)).toBe(
      'Warm where it should be cool.'
    );
    expect(getVerdict({ h: 200, s: 75, b: 60 }, { h: 200, s: 45, b: 60 }, 7.1)).toBe(
      'Too washed out.'
    );
    expect(getVerdict({ h: 200, s: 45, b: 60 }, { h: 200, s: 80, b: 60 }, 7.0)).toBe(
      'Too saturated.'
    );
  });
});
