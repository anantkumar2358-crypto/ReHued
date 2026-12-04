import fs from 'node:fs';
import path from 'node:path';
import { converter, differenceCiede2000, differenceEuclidean } from 'culori';
import { ALL_CALIBRATION_PAIRS } from '../src/data/calibrationPairs.js';
import { formatHsb } from '../src/utils/color.js';
import {
  GRADE_THRESHOLDS,
  SCORING_VERSION,
  computeDeltaE,
  computeScoreFromDeltaE,
  getLetterGrade,
  scoreRound,
} from '../src/utils/scoring.js';

const HUES = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

const PROFILES = [
  { name: 'dark', s: 80, b: 30 },
  { name: 'mid', s: 60, b: 60 },
  { name: 'bright-sat', s: 100, b: 100 },
  { name: 'pastel', s: 30, b: 95 },
  { name: 'muted', s: 40, b: 50 },
];

const SIGN_COMBOS_3 = [
  [1, 1, 1],
  [1, 1, -1],
  [1, -1, 1],
  [1, -1, -1],
  [-1, 1, 1],
  [-1, 1, -1],
  [-1, -1, 1],
  [-1, -1, -1],
];

const MISS_TYPES = [
  {
    name: 'small (H4 S8 B8)',
    deltas: SIGN_COMBOS_3.map(([sh, ss, sb]) => [sh * 4, ss * 8, sb * 8]),
  },
  {
    name: 'medium (H8 S15 B15)',
    deltas: SIGN_COMBOS_3.map(([sh, ss, sb]) => [sh * 8, ss * 15, sb * 15]),
  },
  {
    name: 'large (H15 S30 B30)',
    deltas: SIGN_COMBOS_3.map(([sh, ss, sb]) => [sh * 15, ss * 30, sb * 30]),
  },
  {
    name: 'hue +/-8',
    deltas: [
      [8, 0, 0],
      [-8, 0, 0],
    ],
  },
  {
    name: 'sat +/-15',
    deltas: [
      [0, 15, 0],
      [0, -15, 0],
    ],
  },
  {
    name: 'bri +/-15',
    deltas: [
      [0, 0, 15],
      [0, 0, -15],
    ],
  },
  {
    name: 'hue 180 flip',
    deltas: [[180, 0, 0]],
  },
];

const REAL_PAIRS = [
  { id: 'P1', target: { h: 348, s: 100, b: 89 }, guess: { h: 360, s: 91, b: 100 } },
  { id: 'P2', target: { h: 204, s: 100, b: 51 }, guess: { h: 180, s: 85, b: 50 } },
  { id: 'P3', target: { h: 358, s: 73, b: 60 }, guess: { h: 0, s: 70, b: 46 } },
  { id: 'P4', target: { h: 251, s: 73, b: 53 }, guess: { h: 258, s: 71, b: 66 } },
  { id: 'P5', target: { h: 76, s: 78, b: 46 }, guess: { h: 123, s: 79, b: 52 } },
];

/**
 * Applies miss deltas WITHOUT silent clamping:
 * if target + delta exits [0, 100] on S or B, flip sign inward so the miss stays exact.
 */
function applyInwardDelta(target, [dh, ds, db]) {
  const stepChannel = (val, delta) => {
    if (delta === 0) return val;
    const candidate = val + delta;
    if (candidate >= 0 && candidate <= 100) return candidate;
    const flipped = val - delta;
    if (flipped >= 0 && flipped <= 100) return flipped;
    throw new Error(`Channel delta ${delta} from ${val} cannot fit inside [0, 100]`);
  };

  const guess = {
    h: (((target.h + dh) % 360) + 360) % 360,
    s: stepChannel(target.s, ds),
    b: stepChannel(target.b, db),
  };

  const nonZero = dh !== 0 || ds !== 0 || db !== 0;
  if (nonZero && guess.h === target.h && guess.s === target.s && guess.b === target.b) {
    throw new Error('Inward delta unexpectedly produced guess === target');
  }
  return guess;
}

function median(sorted) {
  const n = sorted.length;
  if (n === 0) return 0;
  const mid = Math.floor(n / 2);
  return n % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function hsbToRgb01({ h, s, b }) {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const val = Math.max(0, Math.min(100, b)) / 100;
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hue < 60) { rp = c; gp = x; }
  else if (hue < 120) { rp = x; gp = c; }
  else if (hue < 180) { gp = c; bp = x; }
  else if (hue < 240) { gp = x; bp = c; }
  else if (hue < 300) { rp = x; bp = c; }
  else { rp = c; bp = x; }
  return { mode: 'rgb', r: rp + m, g: gp + m, b: bp + m };
}

function buildCandidates() {
  const toLab = converter('lab');
  const toOklab = converter('oklab');
  const d1 = differenceCiede2000(1, 1, 1);
  const d125 = differenceCiede2000(1.25, 1, 1);
  const d15 = differenceCiede2000(1.5, 1, 1);
  const dOk = differenceEuclidean('oklab');

  return {
    'CIEDE2000 (kL=1.0)': (a, b) => d1(toLab(hsbToRgb01(a)), toLab(hsbToRgb01(b))),
    'CIEDE2000 (kL=1.25)': (a, b) => d125(toLab(hsbToRgb01(a)), toLab(hsbToRgb01(b))),
    'CIEDE2000 (kL=1.5)': (a, b) => d15(toLab(hsbToRgb01(a)), toLab(hsbToRgb01(b))),
    'Oklab Euclidean x100': (a, b) => dOk(toOklab(hsbToRgb01(a)), toOklab(hsbToRgb01(b))) * 100,
  };
}

function spearman(xs, ys) {
  const rank = (arr) => {
    const sorted = arr
      .map((v, idx) => ({ v, idx }))
      .sort((a, b) => a.v - b.v);
    const out = new Array(arr.length);
    for (let i = 0; i < sorted.length; ) {
      let j = i;
      while (j + 1 < sorted.length && sorted[j + 1].v === sorted[i].v) j += 1;
      const r = (i + j) / 2 + 1;
      for (let k = i; k <= j; k += 1) out[sorted[k].idx] = r;
      i = j + 1;
    }
    return out;
  };
  const rx = rank(xs);
  const ry = rank(ys);
  const mx = rx.reduce((s, v) => s + v, 0) / rx.length;
  const my = ry.reduce((s, v) => s + v, 0) / ry.length;
  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < rx.length; i += 1) {
    const a = rx[i] - mx;
    const b = ry[i] - my;
    num += a * b;
    dx2 += a * a;
    dy2 += b * b;
  }
  return dx2 === 0 || dy2 === 0 ? 0 : num / Math.sqrt(dx2 * dy2);
}

/**
 * Pool Adjacent Violators Algorithm (decreasing y with increasing x),
 * returning fitted values in the original input order.
 */
function isotonicDecreasing(xs, ys) {
  const paired = xs
    .map((x, i) => ({ x, y: ys[i], origIdx: i }))
    .sort((a, b) => a.x - b.x || a.origIdx - b.origIdx);
  const blocks = [];
  for (let i = 0; i < paired.length; i += 1) {
    blocks.push({ sum: paired[i].y, count: 1, start: i, end: i });
    while (blocks.length >= 2) {
      const b = blocks[blocks.length - 1];
      const a = blocks[blocks.length - 2];
      if (a.sum / a.count < b.sum / b.count) {
        a.sum += b.sum;
        a.count += b.count;
        a.end = b.end;
        blocks.pop();
      } else {
        break;
      }
    }
  }
  const out = new Array(xs.length);
  for (const blk of blocks) {
    const val = blk.sum / blk.count;
    for (let i = blk.start; i <= blk.end; i += 1) {
      out[paired[i].origIdx] = val;
    }
  }
  return out;
}

function runGridCalibration() {
  const targets = [];
  for (const profile of PROFILES) {
    for (const h of HUES) {
      targets.push({ profile: profile.name, h, color: { h, s: profile.s, b: profile.b } });
    }
  }

  const allCases = [];
  const summaryRows = [];

  for (const miss of MISS_TYPES) {
    const entries = [];
    for (const { profile, h, color } of targets) {
      for (const delta of miss.deltas) {
        const guess = applyInwardDelta(color, delta);
        const rawDeltaE = computeDeltaE(color, guess);
        const { deltaE, score } = scoreRound(color, guess);
        entries.push({
          missType: miss.name,
          profile,
          h,
          target: color,
          guess,
          deltaE,
          rawDeltaE,
          score,
        });
      }
    }

    const sortedScores = entries.map((e) => e.score).sort((a, b) => a - b);
    const min = sortedScores[0];
    const med = Math.round(median(sortedScores) * 100) / 100;
    const max = sortedScores[sortedScores.length - 1];
    const spread = Math.round((max - min) * 100) / 100;

    summaryRows.push({
      missType: miss.name,
      count: entries.length,
      min,
      median: med,
      max,
      spread,
    });

    for (const entry of entries) {
      allCases.push({
        ...entry,
        groupMedian: med,
        deviation: Math.abs(entry.score - med),
      });
    }
  }

  console.log(`\n=== SCORING CALIBRATION SUMMARY (v${SCORING_VERSION}, inward deltas, NO silent clamping) ===`);
  console.log(
    ['Miss Type'.padEnd(22), 'N'.padStart(5), 'Min'.padStart(6), 'Median'.padStart(8), 'Max'.padStart(6), 'Spread'.padStart(8)].join(' | ')
  );
  console.log('-'.repeat(69));
  for (const row of summaryRows) {
    console.log(
      [
        row.missType.padEnd(22),
        String(row.count).padStart(5),
        row.min.toFixed(1).padStart(6),
        row.median.toFixed(2).padStart(8),
        row.max.toFixed(1).padStart(6),
        row.spread.toFixed(2).padStart(8),
      ].join(' | ')
    );
  }

  console.log('\n=== MEDIAN BY TARGET HUE (across all non-180 misses) ===');
  const nonFlip = allCases.filter((c) => c.missType !== 'hue 180 flip');
  const hueMedians = HUES.map((h) => {
    const scores = nonFlip.filter((c) => c.h === h).map((c) => c.score).sort((a, b) => a - b);
    return `H${String(h).padStart(3)}:${median(scores).toFixed(2)}`;
  });
  console.log(hueMedians.join(' | '));

  console.log('\n=== MEDIAN BY PROFILE (across all non-180 misses) ===');
  const profMedians = PROFILES.map((p) => {
    const scores = nonFlip.filter((c) => c.profile === p.name).map((c) => c.score).sort((a, b) => a - b);
    return `${p.name}:${median(scores).toFixed(2)}`;
  });
  console.log(profMedians.join(' | '));

  const outliers = [...allCases]
    .sort((a, b) => b.deviation - a.deviation || a.score - b.score)
    .slice(0, 10);

  console.log('\n=== TOP 10 WORST OUTLIERS (by deviation from miss median) ===');
  for (let i = 0; i < outliers.length; i += 1) {
    const o = outliers[i];
    console.log(
      `${String(i + 1).padStart(2)}. [${o.missType} | ${o.profile}] Target ${formatHsb(
        o.target
      )} -> Guess ${formatHsb(o.guess)} | dE ${o.deltaE.toFixed(1)} | Score ${o.score.toFixed(1)} (med ${o.groupMedian.toFixed(2)})`
    );
  }
}

function runCandidateComparison() {
  const candidates = buildCandidates();
  console.log('\n=== CANDIDATE METRIC COMPARISON (JND PCHIP curve) ===');
  for (const [name, distFn] of Object.entries(candidates)) {
    const realScores = REAL_PAIRS.map((p) => `${p.id}:${computeScoreFromDeltaE(distFn(p.target, p.guess)).toFixed(1)}`);
    const midBri14 = [];
    for (const h of HUES) {
      midBri14.push(computeScoreFromDeltaE(distFn({ h, s: 60, b: 60 }, { h, s: 60, b: 74 })));
      midBri14.push(computeScoreFromDeltaE(distFn({ h, s: 60, b: 60 }, { h, s: 60, b: 46 })));
    }
    const maxMidBri14 = Math.max(...midBri14);
    const bri13 = computeScoreFromDeltaE(distFn({ h: 251, s: 73, b: 53 }, { h: 251, s: 73, b: 66 }));
    const hue4 = computeScoreFromDeltaE(distFn({ h: 251, s: 73, b: 53 }, { h: 255, s: 73, b: 53 }));

    console.log(
      `${name.padEnd(21)} | maxMidBri14=${maxMidBri14.toFixed(1)} | bri13<hue4=${bri13 < hue4} (${bri13}/${hue4}) | ${realScores.join(' ')}`
    );
  }
}

function normalizeRatingsPayload(raw) {
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.items)
      ? raw.items
      : raw?.ratings && typeof raw.ratings === 'object'
        ? ALL_CALIBRATION_PAIRS.map((pair) => ({
            ...pair,
            rating: raw.ratings[pair.id],
          }))
        : [];

  return list.filter(
    (r) =>
      r &&
      r.target &&
      r.guess &&
      typeof r.rating === 'number' &&
      Number.isFinite(r.rating)
  );
}

function runRatingsEvaluation() {
  const ratingsPath = path.resolve(process.cwd(), 'data/ratings.json');
  if (!fs.existsSync(ratingsPath)) {
    console.log('\n=== HUMAN RATINGS (data/ratings.json) ===');
    console.log('data/ratings.json not found — keeping JND-based PCHIP curve.');
    return;
  }

  const raw = JSON.parse(fs.readFileSync(ratingsPath, 'utf8'));
  const rated = normalizeRatingsPayload(raw);
  if (rated.length === 0) {
    console.log('\ndata/ratings.json has 0 valid rated items — keeping JND-based PCHIP curve.');
    return;
  }

  const candidates = buildCandidates();
  console.log(`\n=== HUMAN RATINGS FIT (${rated.length} pairs in data/ratings.json) ===`);
  let best = null;
  for (const [name, distFn] of Object.entries(candidates)) {
    const des = rated.map((r) => distFn(r.target, r.guess));
    const human = rated.map((r) => Number(r.rating));
    const preds = des.map((d) => computeScoreFromDeltaE(d));
    const iso = isotonicDecreasing(des, human);
    const rho = spearman(des.map((d) => -d), human);
    const maeCurve = preds.reduce((s, p, i) => s + Math.abs(p - human[i]), 0) / rated.length;
    const maeIso = iso.reduce((s, p, i) => s + Math.abs(p - human[i]), 0) / rated.length;
    console.log(
      `${name.padEnd(21)} | Spearman=${rho.toFixed(3)} | Curve MAE=${maeCurve.toFixed(3)} | Isotonic MAE=${maeIso.toFixed(3)}`
    );
    if (!best || rho > best.rho) best = { name, rho, distFn, des, human, iso, maeCurve, maeIso };
  }
  console.log(`Best candidate by Spearman correlation: ${best.name} (rho=${best.rho.toFixed(3)})`);

  // Show top 10 worst errors between current curve and human ratings for best metric
  const paired = best.des
    .map((de, i) => ({
      id: rated[i].id || `pair-${i + 1}`,
      target: rated[i].target,
      guess: rated[i].guess,
      de,
      human: best.human[i],
      pred: computeScoreFromDeltaE(de),
      isoPred: best.iso[i],
      absErr: Math.abs(computeScoreFromDeltaE(de) - best.human[i]),
    }))
    .sort((a, b) => b.absErr - a.absErr)
    .slice(0, 10);

  console.log('\n=== TOP 10 MOST WRONG VS HUMAN RATINGS (best metric) ===');
  paired.forEach((p, idx) => {
    console.log(
      `${String(idx + 1).padStart(2)}. ${p.id.padEnd(18)} | ${formatHsb(p.target)} -> ${formatHsb(
        p.guess
      )} | dE=${p.de.toFixed(1)} | human=${p.human.toFixed(1)} | current=${p.pred.toFixed(
        1
      )} | iso=${p.isoPred.toFixed(1)} | err=${p.absErr.toFixed(1)}`
    );
  });

  console.log('\n=== 5 REAL PAIRS VS HUMAN RATINGS ===');
  for (const rp of REAL_PAIRS) {
    const idx = rated.findIndex((r) => formatHsb(r.target) === formatHsb(rp.target) && formatHsb(r.guess) === formatHsb(rp.guess));
    const human = idx >= 0 ? rated[idx].rating : null;
    const deCur = computeDeltaE(rp.target, rp.guess);
    const curScore = computeScoreFromDeltaE(deCur);
    const isoVal = idx >= 0 ? best.iso[idx] : null;
    console.log(
      `${rp.id} ${formatHsb(rp.target)} -> ${formatHsb(rp.guess)} | dE=${deCur.toFixed(1)} | current=${curScore.toFixed(1)} | iso=${isoVal !== null ? isoVal.toFixed(1) : 'n/a'} | human=${human !== null ? human.toFixed(1) : 'n/a'}`
    );
  }
}

function runGradeSimulation() {
  let seed = 20261205;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const randNorm = () =>
    Math.sqrt(-2 * Math.log(Math.max(1e-9, rand()))) * Math.cos(2 * Math.PI * rand());

  const sim = (n, makeGuess) => {
    const totals = [];
    for (let g = 0; g < n; g += 1) {
      let total = 0;
      for (let r = 0; r < 5; r += 1) {
        const target = {
          h: Math.floor(rand() * 360),
          s: 30 + Math.floor(rand() * 71),
          b: 30 + Math.floor(rand() * 71),
        };
        total += scoreRound(target, makeGuess(target)).score;
      }
      totals.push(Math.round(total * 10) / 10);
    }
    totals.sort((a, b) => a - b);
    const pct = (p) => totals[Math.min(n - 1, Math.floor(n * p))];
    const counts = { S: 0, A: 0, B: 0, C: 0, D: 0 };
    for (const t of totals) counts[getLetterGrade(t)] += 1;
    return {
      mean: Math.round((totals.reduce((s, v) => s + v, 0) / n) * 10) / 10,
      p50: pct(0.5),
      p60: pct(0.6),
      p85: pct(0.85),
      p97: pct(0.97),
      counts,
    };
  };

  console.log(`\n=== 1000-GAME GRADE SIMULATION (S>=${GRADE_THRESHOLDS.S}, A>=${GRADE_THRESHOLDS.A}, B>=${GRADE_THRESHOLDS.B}, C>=${GRADE_THRESHOLDS.C}) ===`);
  for (const [label, fn] of [
    ['Random', () => ({ h: rand() * 360, s: rand() * 100, b: rand() * 100 })],
    [
      'Decent (σH=18,σS=16,σB=14)',
      (t) => ({
        h: t.h + randNorm() * 18,
        s: Math.max(0, Math.min(100, t.s + randNorm() * 16)),
        b: Math.max(0, Math.min(100, t.b + randNorm() * 14)),
      }),
    ],
    [
      'Good   (σH=9, σS=9, σB=8)',
      (t) => ({
        h: t.h + randNorm() * 9,
        s: Math.max(0, Math.min(100, t.s + randNorm() * 9)),
        b: Math.max(0, Math.min(100, t.b + randNorm() * 8)),
      }),
    ],
  ]) {
    const s = sim(1000, fn);
    console.log(
      `${label.padEnd(28)} | mean=${s.mean.toFixed(1)} med=${s.p50.toFixed(1)} p60=${s.p60.toFixed(1)} p85=${s.p85.toFixed(1)} p97=${s.p97.toFixed(1)} | S=${s.counts.S} A=${s.counts.A} B=${s.counts.B} C=${s.counts.C} D=${s.counts.D}`
    );
  }
}

runGridCalibration();
runCandidateComparison();
runRatingsEvaluation();
runGradeSimulation();
