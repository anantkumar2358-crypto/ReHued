export const NEUTRAL_GUESS = { h: 180, s: 50, b: 50 };

export function normalizeHue(h) {
  const wrapped = ((Math.round(h) % 360) + 360) % 360;
  return wrapped === 360 ? 0 : wrapped;
}

export function normalizeHsb({ h, s, b }) {
  return {
    h: normalizeHue(h),
    s: Math.max(0, Math.min(100, Math.round(s))),
    b: Math.max(0, Math.min(100, Math.round(b))),
  };
}

/**
 * Generates a random HSB color avoiding near-black or gray targets.
 * hue: 0-360, sat: 30-100, bright: 30-100
 */
export function generateTargetColor(rng = Math.random) {
  return {
    h: Math.floor(rng() * 361),
    s: 30 + Math.floor(rng() * 71),
    b: 30 + Math.floor(rng() * 71),
  };
}

/**
 * Converts HSB (h: 0-360, s: 0-100, b: 0-100) to RGB [0-255, 0-255, 0-255].
 */
export function hsbToRgb({ h, s, b }) {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const val = Math.max(0, Math.min(100, b)) / 100;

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

  return [
    Math.round((rPrime + m) * 255),
    Math.round((gPrime + m) * 255),
    Math.round((bPrime + m) * 255),
  ];
}

export function hsbToCss(hsb) {
  const [r, g, b] = hsbToRgb(hsb);
  return `rgb(${r}, ${g}, ${b})`;
}

export function formatHsb({ h, s, b }) {
  return `H${Math.round(h)} S${Math.round(s)} B${Math.round(b)}`;
}

/**
 * Computes a darker shade of the same HSB color for the hundredths display.
 */
export function getDarkerShadeCss({ h, s, b }) {
  return hsbToCss({
    h,
    s: Math.min(100, Math.max(20, s)),
    b: Math.max(8, Math.round(b * 0.38)),
  });
}
