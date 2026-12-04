import { generateTargetColor } from './color.js';

/**
 * 32-bit FNV-1a string hash returning an unsigned 32-bit integer.
 */
export function hashString(str) {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Deterministic 32-bit PRNG (Mulberry32) yielding floats in [0, 1).
 */
export function mulberry32(seed) {
  let state = seed >>> 0;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministically generates `count` HSB target colors from a string seed.
 */
export function generateColorSet(seedString, count = 5) {
  const rng = mulberry32(hashString(String(seedString)));
  const colors = [];
  for (let i = 0; i < count; i += 1) {
    colors.push(generateTargetColor(rng));
  }
  return colors;
}
