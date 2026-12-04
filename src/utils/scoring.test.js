import { describe, expect, it } from 'vitest';
import {
  GRADE_THRESHOLDS,
  PERFECT_DELTA_E_MAX,
  SCORE_CURVE,
  SCORING_VERSION,
  buildShareText,
  computeDeltaE,
  computeScoreFromDeltaE,
  getChannelErrors,
  getLetterGrade,
  sanitizeHsb,
  scoreRound,
} from './scoring.js';

function makeRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('scoring core (Phase 7)', () => {
  it('uses SCORING_VERSION = 2 and enforces identical = 10, black vs white = 0, hue 180 flip <= 1', () => {
    expect(SCORING_VERSION).toBe(2);

    const color = { h: 210, s: 75, b: 82 };
    const same = scoreRound(color, { ...color });
    expect(same.deltaE).toBe(0);
    expect(same.score).toBe(10);

    expect(scoreRound({ h: 0, s: 0, b: 0 }, { h: 0, s: 0, b: 100 }).score).toBe(0);

    for (let h = 0; h < 360; h += 30) {
      const target = { h, s: 60, b: 60 };
      const flipped = { h: (h + 180) % 360, s: 60, b: 60 };
      expect(scoreRound(target, flipped).score).toBeLessThanOrEqual(1.0);
    }
  });

  it('is strictly symmetric: score(a, b) === score(b, a)', () => {
    const samples = [
      { h: 12, s: 85, b: 40 },
      { h: 204, s: 100, b: 51 },
      { h: 76, s: 78, b: 46 },
      { h: 358, s: 73, b: 60 },
      { h: 30, s: 30, b: 95 },
    ];
    for (const a of samples) {
      for (const b of samples) {
        expect(computeDeltaE(a, b)).toBe(computeDeltaE(b, a));
        expect(scoreRound(a, b)).toEqual(scoreRound(b, a));
      }
    }
  });

  it('handles hue wraparound smoothly and treats H360 identically to H0', () => {
    const a = { h: 0, s: 80, b: 70 };
    const b = { h: 360, s: 80, b: 70 };
    expect(scoreRound(a, b)).toEqual({ deltaE: 0, score: 10 });
    expect(getChannelErrors(a, b)).toEqual({ hue: 0, sat: 0, bri: 0 });
    expect(sanitizeHsb({ h: 360, s: 50, b: 50 })).toEqual({ h: 0, s: 50, b: 50 });

    const wrap = scoreRound({ h: 359, s: 80, b: 70 }, { h: 1, s: 80, b: 70 });
    const inner = scoreRound({ h: 1, s: 80, b: 70 }, { h: 3, s: 80, b: 70 });
    expect(Math.abs(wrap.score - inner.score)).toBeLessThanOrEqual(0.2);
  });

  it('treats hue differences as nearly inconsequential for near-black (B<5) or gray (S<3)', () => {
    const midFlip = scoreRound({ h: 15, s: 90, b: 60 }, { h: 195, s: 90, b: 60 }).score;
    expect(midFlip).toBeLessThanOrEqual(1.0);

    const nearBlack4 = scoreRound({ h: 15, s: 90, b: 4 }, { h: 195, s: 90, b: 4 }).score;
    const nearBlack2 = scoreRound({ h: 15, s: 90, b: 2 }, { h: 195, s: 90, b: 2 }).score;
    expect(nearBlack4).toBeGreaterThanOrEqual(8.0);
    expect(nearBlack2).toBeGreaterThanOrEqual(9.0);

    const nearGray = scoreRound({ h: 20, s: 2, b: 65 }, { h: 200, s: 2, b: 65 }).score;
    expect(nearGray).toBeGreaterThanOrEqual(9.0);
  });

  it('enforces the display trap (deltaE > 1 never rounds to 10.0)', () => {
    expect(computeScoreFromDeltaE(1.0)).toBe(10);
    expect(computeScoreFromDeltaE(PERFECT_DELTA_E_MAX + 0.01)).toBeLessThanOrEqual(9.9);
  });

  it('guards NaN, undefined, and out-of-range inputs cleanly without throwing', () => {
    expect(scoreRound(null, { h: 10, s: 50, b: 50 })).toEqual({ deltaE: 100, score: 0 });
    expect(scoreRound({ h: NaN, s: 50, b: 50 }, { h: 10, s: 50, b: 50 })).toEqual({
      deltaE: 100,
      score: 0,
    });
    expect(scoreRound(undefined, undefined)).toEqual({ deltaE: 100, score: 0 });
    expect(computeScoreFromDeltaE(NaN)).toBe(0);
    expect(computeScoreFromDeltaE(Infinity)).toBe(0);
    expect(computeScoreFromDeltaE(-10)).toBe(10);

    // Clamps S and B to [0, 100]
    expect(scoreRound({ h: 0, s: 120, b: 150 }, { h: 0, s: 100, b: 100 })).toEqual({
      deltaE: 0,
      score: 10,
    });
  });

  it('is monotonic over Delta E curve and across S, B, and local Hue sweeps', () => {
    let prevCurve = 10;
    for (let d = 0; d <= 60; d += 0.25) {
      const s = computeScoreFromDeltaE(d);
      expect(s).toBeLessThanOrEqual(prevCurve);
      prevCurve = s;
    }

    for (let i = 1; i < SCORE_CURVE.length; i += 1) {
      expect(SCORE_CURVE[i][0]).toBeGreaterThan(SCORE_CURVE[i - 1][0]);
      expect(SCORE_CURVE[i][1]).toBeLessThanOrEqual(SCORE_CURVE[i - 1][1]);
    }

    const targets = [
      { h: 200, s: 60, b: 60 },
      { h: 35, s: 80, b: 80 },
      { h: 310, s: 50, b: 50 },
    ];
    for (const target of targets) {
      for (const dir of [1, -1]) {
        let prevS = 10;
        for (let ds = 0; ds <= 100; ds += 4) {
          const nextS = target.s + dir * ds;
          if (nextS < 0 || nextS > 100) break;
          const sc = scoreRound(target, { ...target, s: nextS }).score;
          expect(sc).toBeLessThanOrEqual(prevS);
          prevS = sc;
        }

        let prevB = 10;
        for (let db = 0; db <= 100; db += 4) {
          const nextB = target.b + dir * db;
          if (nextB < 0 || nextB > 100) break;
          const sc = scoreRound(target, { ...target, b: nextB }).score;
          expect(sc).toBeLessThanOrEqual(prevB);
          prevB = sc;
        }

        // Circular hue step away up to 40 degrees
        let prevH = 10;
        for (let dh = 0; dh <= 40; dh += 2) {
          const sc = scoreRound(target, {
            ...target,
            h: (((target.h + dir * dh) % 360) + 360) % 360,
          }).score;
          expect(sc).toBeLessThanOrEqual(prevH);
          prevH = sc;
        }
      }
    }
  });

  it('passes regression anchors on mid Bri+/-14 and Bri+/-13 vs Hue+4', () => {
    // Brightness +/-14 on mid colors must NOT score above 8.0
    for (let h = 0; h < 360; h += 30) {
      const target = { h, s: 60, b: 60 };
      expect(scoreRound(target, { h, s: 60, b: 74 }).score).toBeLessThanOrEqual(8.0);
      expect(scoreRound(target, { h, s: 60, b: 46 }).score).toBeLessThanOrEqual(8.0);
    }

    // Brightness +/-13 must score below a tiny 4-degree hue miss on the same color
    const base = { h: 251, s: 73, b: 53 };
    const bri13 = scoreRound(base, { h: 251, s: 73, b: 66 }).score;
    const hue4 = scoreRound(base, { h: 255, s: 73, b: 53 }).score;
    expect(bri13).toBeLessThan(hue4);
  });

  it('fuzzes 10,000 random color pairs: always finite, 0..10, and symmetric', () => {
    const rng = makeRng(20261205);
    for (let i = 0; i < 10000; i += 1) {
      const a = { h: rng() * 360, s: rng() * 100, b: rng() * 100 };
      const b = { h: rng() * 360, s: rng() * 100, b: rng() * 100 };
      const r1 = scoreRound(a, b);
      const r2 = scoreRound(b, a);
      expect(Number.isFinite(r1.deltaE)).toBe(true);
      expect(Number.isFinite(r1.score)).toBe(true);
      expect(r1.deltaE).toBeGreaterThanOrEqual(0);
      expect(r1.score).toBeGreaterThanOrEqual(0);
      expect(r1.score).toBeLessThanOrEqual(10);
      expect(r1.score).toBe(r2.score);
    }
  });

  it('matches snapshot of the 5 real player calibration pairs & grade thresholds', () => {
    const realPairs = [
      scoreRound({ h: 348, s: 100, b: 89 }, { h: 360, s: 91, b: 100 }),
      scoreRound({ h: 204, s: 100, b: 51 }, { h: 180, s: 85, b: 50 }),
      scoreRound({ h: 358, s: 73, b: 60 }, { h: 0, s: 70, b: 46 }),
      scoreRound({ h: 251, s: 73, b: 53 }, { h: 258, s: 71, b: 66 }),
      scoreRound({ h: 76, s: 78, b: 46 }, { h: 123, s: 79, b: 52 }),
    ];

    expect(realPairs).toMatchInlineSnapshot(`
      [
        {
          "deltaE": 9.2,
          "score": 7.2,
        },
        {
          "deltaE": 26.5,
          "score": 3,
        },
        {
          "deltaE": 7.3,
          "score": 7.8,
        },
        {
          "deltaE": 6.9,
          "score": 7.9,
        },
        {
          "deltaE": 11.4,
          "score": 6.6,
        },
      ]
    `);

    expect(getLetterGrade(GRADE_THRESHOLDS.S)).toBe('S');
    expect(getLetterGrade(GRADE_THRESHOLDS.A)).toBe('A');
    expect(getLetterGrade(GRADE_THRESHOLDS.B)).toBe('B');
    expect(getLetterGrade(GRADE_THRESHOLDS.C)).toBe('C');
    expect(getLetterGrade(GRADE_THRESHOLDS.C - 0.1)).toBe('D');

    const text = buildShareText(
      [{ score: 9.2 }, { score: 9.0 }, { score: 7.5 }, { score: 9.5 }, { score: 6.1 }],
      41.3,
      'https://rehued.pages.dev'
    );
    expect(text).toBe('Rehued 🎨 41.3/50 (B) — 🟩🟩🟨🟩🟧\nhttps://rehued.pages.dev');
  });
});
