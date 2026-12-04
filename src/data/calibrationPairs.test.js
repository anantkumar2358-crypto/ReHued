import { describe, expect, it } from 'vitest';
import { ALL_CALIBRATION_PAIRS, REAL_CALIBRATION_PAIRS } from './calibrationPairs.js';

describe('calibrationPairs', () => {
  it('contains 30 unique pairs including all 5 real pairs', () => {
    expect(ALL_CALIBRATION_PAIRS).toHaveLength(30);
    expect(REAL_CALIBRATION_PAIRS).toHaveLength(5);

    const ids = new Set(ALL_CALIBRATION_PAIRS.map((p) => p.id));
    expect(ids.size).toBe(30);

    for (const pair of ALL_CALIBRATION_PAIRS) {
      expect(pair.target.h).toBeGreaterThanOrEqual(0);
      expect(pair.target.h).toBeLessThanOrEqual(360);
      expect(pair.target.s).toBeGreaterThanOrEqual(0);
      expect(pair.target.s).toBeLessThanOrEqual(100);
      expect(pair.target.b).toBeGreaterThanOrEqual(0);
      expect(pair.target.b).toBeLessThanOrEqual(100);
      expect(pair.guess.h).toBeGreaterThanOrEqual(0);
      expect(pair.guess.h).toBeLessThanOrEqual(360);
      expect(pair.guess.s).toBeGreaterThanOrEqual(0);
      expect(pair.guess.s).toBeLessThanOrEqual(100);
      expect(pair.guess.b).toBeGreaterThanOrEqual(0);
      expect(pair.guess.b).toBeLessThanOrEqual(100);
    }
  });
});
