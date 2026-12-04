import { BRAND_NAME } from '../config/brand.js';
import { getLetterGrade, getScoreEmoji } from './scoring.js';

const DAILY_EPOCH_UTC = Date.UTC(2026, 0, 1);
const MS_PER_DAY = 86400000;

export function getUtcDateString(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function getDailySeed(utcDate) {
  return `daily-${utcDate}`;
}

/**
 * #N = days since 2026-01-01 UTC, plus 1.
 */
export function getDailyNumber(utcDate) {
  const parts = String(utcDate).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return 1;
  }
  const [y, m, d] = parts;
  const targetUtc = Date.UTC(y, m - 1, d);
  return Math.max(1, Math.floor((targetUtc - DAILY_EPOCH_UTC) / MS_PER_DAY) + 1);
}

export function formatUtcMidnightCountdown(now = new Date()) {
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1
  );
  const remainingSeconds = Math.max(
    0,
    Math.floor((nextMidnight - now.getTime()) / 1000)
  );

  const hh = String(Math.floor(remainingSeconds / 3600)).padStart(2, '0');
  const mm = String(Math.floor((remainingSeconds % 3600) / 60)).padStart(2, '0');
  const ss = String(remainingSeconds % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function buildDailyShareText(dailyNumber, results, totalScore, url) {
  const grade = getLetterGrade(totalScore);
  const emojis = results.map((r) => getScoreEmoji(r.score)).join('');
  return `${BRAND_NAME} Daily #${dailyNumber} 🎨 ${totalScore.toFixed(1)}/50 (${grade}) — ${emojis}\n${url}`;
}

export function isValidUtcDateString(str) {
  return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
}

/**
 * Resolves the state when starting or resuming a Daily game from localStorage.
 * If the player reloaded or exited during Memorize/Recreate (activeRound > results.length),
 * that interrupted round is recorded with score 0 to prevent refresh-to-retry.
 */
export function resolveDailyResumeState(saved, colorSet, totalRounds = 5, nowIso = new Date().toISOString()) {
  const freshState = {
    status: 'started',
    round: 1,
    results: [],
    totalScore: 0,
    completedAt: null,
    activeRound: 1,
  };

  if (!saved || typeof saved !== 'object' || !Array.isArray(saved.results)) {
    return freshState;
  }

  const validResults = saved.results
    .filter(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.score === 'number' &&
        Number.isFinite(item.score)
    )
    .map((item, idx) => ({
      ...item,
      round: typeof item.round === 'number' ? item.round : idx + 1,
      target:
        item.target && typeof item.target === 'object'
          ? item.target
          : colorSet?.[idx] || { h: 0, s: 0, b: 50 },
      guess:
        item.guess && typeof item.guess === 'object'
          ? item.guess
          : { h: 0, s: 0, b: 0 },
    }));

  if (validResults.length !== saved.results.length) {
    return freshState;
  }

  if (saved.completedAt || validResults.length >= totalRounds) {
    if (validResults.length === 0) {
      return freshState;
    }
    const sliced = validResults.slice(0, totalRounds);
    const computedTotal =
      typeof saved.totalScore === 'number' && Number.isFinite(saved.totalScore)
        ? saved.totalScore
        : Math.round(sliced.reduce((acc, item) => acc + item.score, 0) * 10) / 10;
    return {
      status: 'completed',
      round: totalRounds,
      results: sliced,
      totalScore: computedTotal,
      completedAt: typeof saved.completedAt === 'string' ? saved.completedAt : nowIso,
      activeRound: null,
    };
  }

  const nextResults = [...validResults];
  if (
    typeof saved.activeRound === 'number' &&
    saved.activeRound >= 1 &&
    saved.activeRound <= totalRounds &&
    nextResults.length < saved.activeRound
  ) {
    const forfeitedRound = saved.activeRound;
    nextResults.push({
      round: forfeitedRound,
      target: colorSet?.[forfeitedRound - 1] || { h: 0, s: 0, b: 50 },
      guess: { h: 0, s: 0, b: 0 },
      deltaE: 100,
      score: 0,
      forfeited: true,
    });
  }

  const sum = nextResults.reduce((acc, item) => acc + item.score, 0);
  const totalScore = Math.round(sum * 10) / 10;

  if (nextResults.length >= totalRounds) {
    return {
      status: 'completed',
      round: totalRounds,
      results: nextResults,
      totalScore,
      completedAt: nowIso,
      activeRound: null,
    };
  }

  const nextRound = nextResults.length + 1;
  return {
    status: 'resumed',
    round: nextRound,
    results: nextResults,
    totalScore,
    completedAt: null,
    activeRound: nextRound,
  };
}
