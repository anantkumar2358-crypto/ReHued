import { BRAND_NAME } from '../config/brand.js';
import { converter, differenceCiede2000 } from 'culori';

// ============================================================================
// SCORING TUNABLES (Phase 7)
// ============================================================================

// Increment whenever calibration changes so old leaderboard/local scores filter cleanly.
export const SCORING_VERSION = 2;

// Standard CIEDE2000 weights (kL = kC = kH = 1.0): validated against JND anchors & Bri +/-14 <= 8.0.
export const CIEDE2000_KL = 1;
export const CIEDE2000_KC = 1;
export const CIEDE2000_KH = 1;

// Maximum Delta E eligible for a 10.0 score; anything above is capped at <= 9.9 (no rounding trap).
export const PERFECT_DELTA_E_MAX = 1.0;

// Smooth monotone PCHIP anchors mapping perceptual Delta E -> [0, 10] round score.
// Grounded in JND (~1.0 imperceptible, ~2.3 one JND, ~5 tight, ~10 medium, ~20 far, ~35/48 zero).
export const SCORE_CURVE = [
  [0.0, 10.0],
  [1.0, 10.0],
  [2.3, 9.5],
  [5.0, 8.5],
  [10.0, 7.0],
  [20.0, 4.5],
  [35.0, 1.3],
  [48.0, 0.0],
];

// Letter grade thresholds over 50.0 max total score (calibrated via 1000-game Monte Carlo sims:
// S ~ top 3% of good play, A ~ top 15%, B ~ top 40%, C separates decent play from random).
export const GRADE_THRESHOLDS = {
  S: 44.5,
  A: 42.5,
  B: 41,
  C: 30,
};

// ============================================================================
// COLOR CONVERSION & INPUT GUARDS
// ============================================================================

const toLab = converter('lab');
const ciede2000 = differenceCiede2000(CIEDE2000_KL, CIEDE2000_KC, CIEDE2000_KH);

/**
 * Validates and normalizes an HSB object ({ h, s, b }).
 * Normalizes H360 -> 0, wraps H circularly, clamps S/B to [0, 100].
 * Returns null if input or any channel is missing/non-finite/NaN.
 */
export function sanitizeHsb(hsb) {
  if (!hsb || typeof hsb !== 'object') return null;
  const { h, s, b } = hsb;
  if (!Number.isFinite(h) || !Number.isFinite(s) || !Number.isFinite(b)) {
    return null;
  }

  let wrappedHue = ((h % 360) + 360) % 360;
  if (wrappedHue >= 360 || Object.is(wrappedHue, -0)) {
    wrappedHue = 0;
  }

  return {
    h: wrappedHue,
    s: Math.max(0, Math.min(100, s)),
    b: Math.max(0, Math.min(100, b)),
  };
}

function hsbToContinuousRgb01(hsb) {
  const hue = hsb.h;
  const sat = hsb.s / 100;
  const val = hsb.b / 100;

  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;

  let rPrime = 0;
  let gPrime = 0;
  let bPrime = 0;

  if (hue < 60) {
    rPrime = c;
    gPrime = x;
  } else if (hue < 120) {
    rPrime = x;
    gPrime = c;
  } else if (hue < 180) {
    gPrime = c;
    bPrime = x;
  } else if (hue < 240) {
    gPrime = x;
    bPrime = c;
  } else if (hue < 300) {
    rPrime = x;
    bPrime = c;
  } else {
    rPrime = c;
    bPrime = x;
  }

  return {
    mode: 'rgb',
    r: rPrime + m,
    g: gPrime + m,
    b: bPrime + m,
  };
}

/**
 * Converts an HSB color ({ h: 0-360, s: 0-100, b: 0-100 }) to CIELAB (D65).
 */
export function hsbToLab(hsb) {
  const clean = sanitizeHsb(hsb);
  if (!clean) {
    return { mode: 'lab', l: 0, a: 0, b: 0 };
  }
  return toLab(hsbToContinuousRgb01(clean));
}

/**
 * Computes symmetric standard CIEDE2000 Delta E via HSB -> sRGB -> CIELAB (D65).
 * Returns 100 for invalid/NaN inputs without throwing.
 */
export function computeDeltaE(targetHsb, guessHsb) {
  const cleanTarget = sanitizeHsb(targetHsb);
  const cleanGuess = sanitizeHsb(guessHsb);
  if (!cleanTarget || !cleanGuess) return 100;

  if (cleanTarget.b === 0 && cleanGuess.b === 0) return 0;
  if (cleanTarget.s === 0 && cleanGuess.s === 0 && cleanTarget.b === cleanGuess.b) return 0;
  if (
    cleanTarget.h === cleanGuess.h &&
    cleanTarget.s === cleanGuess.s &&
    cleanTarget.b === cleanGuess.b
  ) {
    return 0;
  }

  const targetLab = toLab(hsbToContinuousRgb01(cleanTarget));
  const guessLab = toLab(hsbToContinuousRgb01(cleanGuess));

  const forward = ciede2000(targetLab, guessLab);
  const reverse = ciede2000(guessLab, targetLab);
  const symmetric = (forward + reverse) * 0.5;
  return Number.isFinite(symmetric) ? Math.max(0, symmetric) : 100;
}

// ============================================================================
// MONOTONE PCHIP SCORE CURVE
// ============================================================================

function computePchipSlopes(points) {
  const n = points.length;
  const slopes = new Array(n).fill(0);
  if (n < 2) return slopes;

  const h = new Array(n - 1);
  const d = new Array(n - 1);
  for (let i = 0; i < n - 1; i += 1) {
    h[i] = Math.max(1e-9, points[i + 1][0] - points[i][0]);
    d[i] = (points[i + 1][1] - points[i][1]) / h[i];
  }

  for (let i = 1; i < n - 1; i += 1) {
    if (d[i - 1] * d[i] > 0) {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      slopes[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    } else {
      slopes[i] = 0;
    }
  }

  slopes[0] = d[0];
  slopes[n - 1] = d[n - 2];
  return slopes;
}

const DEFAULT_CURVE_SLOPES = computePchipSlopes(SCORE_CURVE);

/**
 * Evaluates the smooth monotone PCHIP SCORE_CURVE for a given Delta E,
 * clamped to [0, 10], rounded once to 1 decimal place, and enforcing the
 * display trap (deltaE > 1.0 never rounds to 10.0).
 */
export function computeScoreFromDeltaE(deltaE, curve = SCORE_CURVE) {
  if (!Number.isFinite(deltaE)) return 0;
  if (!Array.isArray(curve) || curve.length === 0) return 0;

  if (deltaE <= curve[0][0]) return curve[0][1];
  const lastIdx = curve.length - 1;
  if (deltaE >= curve[lastIdx][0]) return curve[lastIdx][1];

  const slopes = curve === SCORE_CURVE ? DEFAULT_CURVE_SLOPES : computePchipSlopes(curve);

  for (let i = 0; i < lastIdx; i += 1) {
    const [x0, y0] = curve[i];
    const [x1, y1] = curve[i + 1];
    if (deltaE <= x1) {
      const dx = Math.max(1e-9, x1 - x0);
      const t = (deltaE - x0) / dx;
      const t2 = t * t;
      const t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1;
      const h10 = t3 - 2 * t2 + t;
      const h01 = -2 * t3 + 3 * t2;
      const h11 = t3 - t2;

      const rawScore = h00 * y0 + h10 * dx * slopes[i] + h01 * y1 + h11 * dx * slopes[i + 1];
      const clamped = Math.max(0, Math.min(10, rawScore));
      let rounded = Math.round(clamped * 10) / 10;

      if (deltaE > PERFECT_DELTA_E_MAX && rounded >= 10) {
        rounded = 9.9;
      }
      return rounded;
    }
  }

  return curve[lastIdx][1];
}

/**
 * Computes rounded CIEDE2000 Delta E (1 decimal) and round score (1 decimal)
 * for a target/guess pair. Never throws and never returns NaN.
 */
export function scoreRound(targetHsb, guessHsb) {
  const cleanTarget = sanitizeHsb(targetHsb);
  const cleanGuess = sanitizeHsb(guessHsb);
  if (!cleanTarget || !cleanGuess) {
    return { deltaE: 100, score: 0 };
  }

  const rawDeltaE = computeDeltaE(cleanTarget, cleanGuess);
  const roundedDeltaE = Math.round(rawDeltaE * 10) / 10;
  return {
    deltaE: Number.isFinite(roundedDeltaE) ? roundedDeltaE : 100,
    score: computeScoreFromDeltaE(rawDeltaE),
  };
}

// ============================================================================
// CHANNEL FEEDBACK, GRADING & SHARING
// ============================================================================

/**
 * Computes signed per-channel errors (guess - target) with circular shortest-arc hue error.
 */
export function getChannelErrors(target, guess) {
  const cleanTarget = sanitizeHsb(target);
  const cleanGuess = sanitizeHsb(guess);
  if (!cleanTarget || !cleanGuess) {
    return { hue: 0, sat: 0, bri: 0 };
  }

  let hue = ((Math.round(cleanGuess.h) - Math.round(cleanTarget.h) + 540) % 360) - 180;
  if (hue === -180) hue = 180;
  if (Object.is(hue, -0)) hue = 0;
  const sat = Math.round(cleanGuess.s) - Math.round(cleanTarget.s);
  const bri = Math.round(cleanGuess.b) - Math.round(cleanTarget.b);
  return {
    hue,
    sat: Object.is(sat, -0) ? 0 : sat,
    bri: Object.is(bri, -0) ? 0 : bri,
  };
}

function formatSigned(value, suffix = '') {
  if (value > 0) return `+${value}${suffix}`;
  return `${value}${suffix}`;
}

export function formatChannelErrors(target, guess) {
  const { hue, sat, bri } = getChannelErrors(target, guess);
  return `Hue ${formatSigned(hue, '°')}, Sat ${formatSigned(sat)}, Bri ${formatSigned(bri)}`;
}

export function getLetterGrade(totalScore) {
  if (!Number.isFinite(totalScore)) return 'D';
  if (totalScore >= GRADE_THRESHOLDS.S) return 'S';
  if (totalScore >= GRADE_THRESHOLDS.A) return 'A';
  if (totalScore >= GRADE_THRESHOLDS.B) return 'B';
  if (totalScore >= GRADE_THRESHOLDS.C) return 'C';
  return 'D';
}

export function getScoreEmoji(score) {
  if (!Number.isFinite(score)) return '🟥';
  if (score >= 9) return '🟩';
  if (score >= 7) return '🟨';
  if (score >= 5) return '🟧';
  return '🟥';
}

export function buildShareText(results, totalScore, url) {
  const safeResults = Array.isArray(results) ? results : [];
  const safeTotal = Number.isFinite(totalScore) ? totalScore : 0;
  const grade = getLetterGrade(safeTotal);
  const emojis = safeResults.map((r) => getScoreEmoji(r?.score)).join('');
  return `${BRAND_NAME} 🎨 ${safeTotal.toFixed(1)}/50 (${grade}) — ${emojis}\n${url}`;
}
