import { getUtcDateString } from './daily.js';
import { SCORING_VERSION } from './scoring.js';

const UTC_DAY_MS = 86_400_000;
const UTC_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseUtcDateDayIndex(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const match = UTC_DATE_RE.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  if (!Number.isFinite(ms)) return null;
  // Guard against overflowing month/day like 2026-02-30
  const verify = new Date(ms);
  if (
    verify.getUTCFullYear() !== year ||
    verify.getUTCMonth() !== month - 1 ||
    verify.getUTCDate() !== day
  ) {
    return null;
  }
  return Math.floor(ms / UTC_DAY_MS);
}

/**
 * Pure UTC Daily streak calculator.
 * - Consecutive YYYY-MM-DD UTC dates extend streaks.
 * - Missed day (gap > 1 day before todayUtc) resets currentStreak to 0.
 * - If yesterday is completed and today isn't played yet, currentStreak remains active until UTC midnight.
 */
export function computeDailyStreaks(completedDates, todayUtc = getUtcDateString()) {
  const todayIdx = parseUtcDateDayIndex(todayUtc);
  const uniqueDays = new Set();

  if (Array.isArray(completedDates)) {
    for (const raw of completedDates) {
      const idx = parseUtcDateDayIndex(raw);
      if (idx === null) continue;
      if (todayIdx !== null && idx > todayIdx) continue;
      uniqueDays.add(idx);
    }
  }

  if (uniqueDays.size === 0) {
    return { currentStreak: 0, bestStreak: 0 };
  }

  const sorted = [...uniqueDays].sort((a, b) => a - b);
  let bestStreak = 1;
  let run = 1;

  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i] === sorted[i - 1] + 1) {
      run += 1;
      if (run > bestStreak) bestStreak = run;
    } else {
      run = 1;
    }
  }

  let currentStreak = 0;
  if (todayIdx !== null) {
    let cursor = uniqueDays.has(todayIdx)
      ? todayIdx
      : uniqueDays.has(todayIdx - 1)
        ? todayIdx - 1
        : null;

    while (cursor !== null && uniqueDays.has(cursor)) {
      currentStreak += 1;
      cursor -= 1;
    }
  }

  return { currentStreak, bestStreak };
}

export function computePlayerStats(
  { daily = [], solo = [] } = {},
  todayUtc = getUtcDateString(),
  scoringVersion = SCORING_VERSION
) {
  const scoredRuns = [];

  for (const item of daily) {
    if (
      item &&
      typeof item.totalScore === 'number' &&
      Number.isFinite(item.totalScore) &&
      item.scoringVersion === scoringVersion
    ) {
      scoredRuns.push(item.totalScore);
    }
  }

  for (const item of solo) {
    if (
      item &&
      typeof item.totalScore === 'number' &&
      Number.isFinite(item.totalScore) &&
      item.scoringVersion === scoringVersion
    ) {
      scoredRuns.push(item.totalScore);
    }
  }

  const gamesPlayed = scoredRuns.length;
  const bestScore = gamesPlayed > 0 ? Math.max(...scoredRuns) : null;
  const averageScore =
    gamesPlayed > 0
      ? Math.round((scoredRuns.reduce((sum, s) => sum + s, 0) / gamesPlayed) * 10) / 10
      : null;

  const dailyDates = daily
    .map((item) => item?.date)
    .filter((d) => typeof d === 'string');
  const { currentStreak, bestStreak } = computeDailyStreaks(dailyDates, todayUtc);

  return {
    gamesPlayed,
    bestScore,
    averageScore,
    currentStreak,
    bestStreak,
  };
}
