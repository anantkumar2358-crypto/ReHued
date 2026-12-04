import { describe, expect, it } from 'vitest';
import { generateColorSet, hashString, mulberry32 } from './rng.js';

describe('seeded rng and generateColorSet', () => {
  it('produces identical 5-color sets for the same seed', () => {
    const setA = generateColorSet('daily-2026-12-05', 5);
    const setB = generateColorSet('daily-2026-12-05', 5);
    expect(setA).toHaveLength(5);
    expect(setA).toEqual(setB);
  });

  it('produces different color sets for different seeds', () => {
    const setA = generateColorSet('daily-2026-12-05', 5);
    const setB = generateColorSet('daily-2026-12-06', 5);
    const setC = generateColorSet('game-abc123', 5);
    expect(setA).not.toEqual(setB);
    expect(setA).not.toEqual(setC);
    expect(setB).not.toEqual(setC);
  });

  it('keeps all generated colors inside target HSB bounds', () => {
    const seeds = ['daily-2026-01-01', 'daily-2026-12-05', 'room-xyz', 'seed-42'];
    for (const seed of seeds) {
      const colors = generateColorSet(seed, 5);
      expect(colors).toHaveLength(5);
      for (const c of colors) {
        expect(Number.isInteger(c.h)).toBe(true);
        expect(Number.isInteger(c.s)).toBe(true);
        expect(Number.isInteger(c.b)).toBe(true);
        expect(c.h).toBeGreaterThanOrEqual(0);
        expect(c.h).toBeLessThanOrEqual(360);
        expect(c.s).toBeGreaterThanOrEqual(30);
        expect(c.s).toBeLessThanOrEqual(100);
        expect(c.b).toBeGreaterThanOrEqual(30);
        expect(c.b).toBeLessThanOrEqual(100);
      }
    }
  });

  it('produces uniform 32-bit unsigned hashes and [0, 1) floats', () => {
    const h = hashString('test-seed');
    expect(Number.isInteger(h)).toBe(true);
    expect(h).toBeGreaterThanOrEqual(0);
    expect(h).toBeLessThan(4294967296);

    const rng = mulberry32(h);
    for (let i = 0; i < 50; i += 1) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
