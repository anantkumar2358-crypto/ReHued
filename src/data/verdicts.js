import { getChannelErrors } from '../utils/scoring.js';

export const VERDICT_LINES = [
  'Exact match.',
  'Virtually identical.',
  'Very close.',
  'Barely off.',
  'Missed the gray balance.',
  'Off in lightness on a neutral tone.',
  'Too colorful for a neutral target.',
  'Hue is the problem, not the shade.',
  'Warm where it should be cool.',
  'Cool where it should be warm.',
  'Drifted along the hue wheel.',
  'Right hue, too bright.',
  'Too light overall.',
  'Right hue, too dark.',
  'Too dark overall.',
  'Too washed out.',
  'Too saturated.',
  'Right family, slightly off.',
  'Close hue, missed the tone.',
  'Off in both hue and value.',
  'Noticeable drift across channels.',
  'Different color altogether.',
];

function isWarmHue(h) {
  const hue = ((h % 360) + 360) % 360;
  return hue <= 70 || hue >= 320;
}

function isCoolHue(h) {
  const hue = ((h % 360) + 360) % 360;
  return hue >= 140 && hue <= 275;
}

/**
 * Returns a quiet, factual single-line verdict derived purely from target/guess
 * channel errors (circular hue) and score band.
 */
export function getVerdict(target, guess, score) {
  if (!target || !guess || !Number.isFinite(score)) {
    return 'Unable to score color.';
  }

  if (score >= 9.95) return 'Exact match.';
  if (score >= 9.7) return 'Virtually identical.';
  if (score >= 9.2) return 'Very close.';

  const { hue, sat, bri } = getChannelErrors(target, guess);
  const absH = Math.abs(hue);
  const absS = Math.abs(sat);
  const absB = Math.abs(bri);

  // Near-neutral targets where hue angle is perceptually secondary
  if (target.s < 12 || target.b < 15) {
    if (guess.s - target.s >= 14) return 'Too colorful for a neutral target.';
    if (absB >= 10) return 'Off in lightness on a neutral tone.';
    return 'Missed the gray balance.';
  }

  if (score >= 8.7) {
    if (absH <= 5 && absS <= 8 && absB <= 8) return 'Barely off.';
    if (absB >= 8 && absB >= absS && absH <= 8) {
      return bri > 0 ? 'Right hue, too bright.' : 'Right hue, too dark.';
    }
    if (absS >= 10 && absH <= 8) {
      return sat < 0 ? 'Too washed out.' : 'Too saturated.';
    }
    return 'Right family, slightly off.';
  }

  // Clear hue drift while shade/value stays close
  if (absH >= 18 && absS < 14 && absB < 14) {
    if (isCoolHue(target.h) && isWarmHue(guess.h)) return 'Warm where it should be cool.';
    if (isWarmHue(target.h) && isCoolHue(guess.h)) return 'Cool where it should be warm.';
    if (absS < 10 && absB < 10) return 'Hue is the problem, not the shade.';
    return 'Drifted along the hue wheel.';
  }

  // Clear brightness error
  if (absB >= 12 && absB > absS && absH < 15) {
    if (absH <= 8) return bri > 0 ? 'Right hue, too bright.' : 'Right hue, too dark.';
    return bri > 0 ? 'Too light overall.' : 'Too dark overall.';
  }

  // Clear saturation error
  if (absS >= 14 && absS >= absB && absH < 15) {
    return sat < 0 ? 'Too washed out.' : 'Too saturated.';
  }

  if (score >= 7.0) {
    if (absH <= 10) return 'Close hue, missed the tone.';
    return 'Right family, slightly off.';
  }

  if (score >= 4.5) {
    if (absH >= 20 && (absS >= 14 || absB >= 14)) {
      return 'Off in both hue and value.';
    }
    return 'Noticeable drift across channels.';
  }

  return 'Different color altogether.';
}
