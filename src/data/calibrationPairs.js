export const REAL_CALIBRATION_PAIRS = [
  {
    id: 'real-1',
    category: 'real',
    target: { h: 348, s: 100, b: 89 },
    guess: { h: 360, s: 91, b: 100 },
  },
  {
    id: 'real-2',
    category: 'real',
    target: { h: 204, s: 100, b: 51 },
    guess: { h: 180, s: 85, b: 50 },
  },
  {
    id: 'real-3',
    category: 'real',
    target: { h: 358, s: 73, b: 60 },
    guess: { h: 0, s: 70, b: 46 },
  },
  {
    id: 'real-4',
    category: 'real',
    target: { h: 251, s: 73, b: 53 },
    guess: { h: 258, s: 71, b: 66 },
  },
  {
    id: 'real-5',
    category: 'real',
    target: { h: 76, s: 78, b: 46 },
    guess: { h: 123, s: 79, b: 52 },
  },
];

// 25 structured pairs covering hue-only, sat-only, bri-only, and combined misses
// across small/medium/large sizes and dark, mid, bright, pastel, muted targets.
export const SYNTHETIC_CALIBRATION_PAIRS = [
  // Hue-only (6)
  { id: 'hue-sm-dark', category: 'hue-small-dark', target: { h: 210, s: 80, b: 32 }, guess: { h: 215, s: 80, b: 32 } },
  { id: 'hue-md-mid', category: 'hue-medium-mid', target: { h: 30, s: 60, b: 60 }, guess: { h: 40, s: 60, b: 60 } },
  { id: 'hue-lg-bright', category: 'hue-large-bright', target: { h: 120, s: 95, b: 95 }, guess: { h: 145, s: 95, b: 95 } },
  { id: 'hue-sm-pastel', category: 'hue-small-pastel', target: { h: 300, s: 30, b: 95 }, guess: { h: 294, s: 30, b: 95 } },
  { id: 'hue-md-muted', category: 'hue-medium-muted', target: { h: 170, s: 40, b: 50 }, guess: { h: 184, s: 40, b: 50 } },
  { id: 'hue-lg-dark', category: 'hue-large-dark', target: { h: 260, s: 80, b: 34 }, guess: { h: 290, s: 80, b: 34 } },

  // Sat-only (6)
  { id: 'sat-sm-mid', category: 'sat-small-mid', target: { h: 195, s: 60, b: 60 }, guess: { h: 195, s: 68, b: 60 } },
  { id: 'sat-md-bright', category: 'sat-medium-bright', target: { h: 55, s: 90, b: 95 }, guess: { h: 55, s: 72, b: 95 } },
  { id: 'sat-lg-muted', category: 'sat-large-muted', target: { h: 15, s: 45, b: 52 }, guess: { h: 15, s: 78, b: 52 } },
  { id: 'sat-sm-pastel', category: 'sat-small-pastel', target: { h: 330, s: 30, b: 95 }, guess: { h: 330, s: 38, b: 95 } },
  { id: 'sat-md-dark', category: 'sat-medium-dark', target: { h: 140, s: 80, b: 32 }, guess: { h: 140, s: 60, b: 32 } },
  { id: 'sat-lg-mid', category: 'sat-large-mid', target: { h: 280, s: 65, b: 62 }, guess: { h: 280, s: 32, b: 62 } },

  // Bri-only (6)
  { id: 'bri-sm-dark', category: 'bri-small-dark', target: { h: 15, s: 80, b: 32 }, guess: { h: 15, s: 80, b: 40 } },
  { id: 'bri-md-mid', category: 'bri-medium-mid', target: { h: 220, s: 60, b: 60 }, guess: { h: 220, s: 60, b: 45 } },
  { id: 'bri-lg-bright', category: 'bri-large-bright', target: { h: 320, s: 95, b: 96 }, guess: { h: 320, s: 95, b: 64 } },
  { id: 'bri-sm-pastel', category: 'bri-small-pastel', target: { h: 90, s: 30, b: 95 }, guess: { h: 90, s: 30, b: 87 } },
  { id: 'bri-md-muted', category: 'bri-medium-muted', target: { h: 250, s: 40, b: 52 }, guess: { h: 250, s: 40, b: 68 } },
  { id: 'bri-lg-muted', category: 'bri-large-muted', target: { h: 45, s: 42, b: 50 }, guess: { h: 45, s: 42, b: 82 } },

  // Combined misses (7)
  { id: 'comb-sm-mid', category: 'combined-small-mid', target: { h: 150, s: 60, b: 60 }, guess: { h: 154, s: 68, b: 52 } },
  { id: 'comb-sm-bright', category: 'combined-small-bright', target: { h: 40, s: 96, b: 98 }, guess: { h: 36, s: 88, b: 90 } },
  { id: 'comb-md-dark', category: 'combined-medium-dark', target: { h: 240, s: 80, b: 32 }, guess: { h: 249, s: 65, b: 47 } },
  { id: 'comb-md-pastel', category: 'combined-medium-pastel', target: { h: 185, s: 32, b: 94 }, guess: { h: 194, s: 46, b: 80 } },
  { id: 'comb-md-muted', category: 'combined-medium-muted', target: { h: 350, s: 42, b: 52 }, guess: { h: 341, s: 56, b: 38 } },
  { id: 'comb-lg-mid', category: 'combined-large-mid', target: { h: 80, s: 60, b: 60 }, guess: { h: 98, s: 32, b: 85 } },
  { id: 'comb-lg-bright', category: 'combined-large-bright', target: { h: 295, s: 95, b: 96 }, guess: { h: 316, s: 65, b: 68 } },
];

export const ALL_CALIBRATION_PAIRS = [
  ...REAL_CALIBRATION_PAIRS,
  ...SYNTHETIC_CALIBRATION_PAIRS,
];

export function shufflePairs(pairs) {
  const copy = [...pairs];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
