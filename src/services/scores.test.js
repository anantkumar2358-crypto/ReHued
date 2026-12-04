import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildDailyShareText,
  formatUtcMidnightCountdown,
  getDailyNumber,
  getUtcDateString,
  resolveDailyResumeState,
} from '../utils/daily.js';
import { generateColorSet } from '../utils/rng.js';
import {
  getDailyResult,
  getTopScores,
  saveDailyResult,
  saveSoloScore,
} from './scores.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    get length() {
      return store.size;
    },
    key(index) {
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

describe('daily utils & scores service', () => {
  beforeEach(() => {
    globalThis.localStorage = createMemoryStorage();
  });

  it('computes Daily #N from 2026-01-01 UTC + 1, UTC date string, and share text', () => {
    expect(getDailyNumber('2026-01-01')).toBe(1);
    expect(getDailyNumber('2026-01-02')).toBe(2);
    expect(getDailyNumber('2026-12-05')).toBe(339);
    expect(getUtcDateString(new Date('2026-12-05T23:59:59Z'))).toBe('2026-12-05');
    expect(formatUtcMidnightCountdown(new Date('2026-12-05T23:00:00Z'))).toBe('01:00:00');
    expect(
      buildDailyShareText(
        339,
        [{ score: 9.2 }, { score: 9.0 }, { score: 7.5 }, { score: 9.5 }, { score: 6.1 }],
        41.3,
        'https://rehued.pages.dev'
      )
    ).toBe('Rehued Daily #339 🎨 41.3/50 (B) — 🟩🟩🟨🟩🟧\nhttps://rehued.pages.dev');
  });

  it('saves and reads daily results safely and rejects corrupted JSON', () => {
    const payload = {
      results: [{ round: 1, score: 8.5 }],
      totalScore: 8.5,
      completedAt: '2026-12-05T10:00:00.000Z',
      activeRound: null,
    };
    expect(saveDailyResult('2026-12-05', payload)).toBe(true);
    expect(getDailyResult('2026-12-05')).toEqual({
      ...payload,
      scoringVersion: 2,
      remoteSubmitted: false,
    });

    globalThis.localStorage.setItem('dialedgg:daily:2026-12-06', '{corrupt-json');
    expect(getDailyResult('2026-12-06')).toBeNull();

    globalThis.localStorage.setItem('dialedgg:daily:2026-12-07', '{"results":"bad"}');
    expect(getDailyResult('2026-12-07')).toBeNull();
  });

  it('hides older scoringVersion entries without deleting them from localStorage', () => {
    globalThis.localStorage.setItem(
      'dialedgg:daily:2026-11-01',
      JSON.stringify({
        results: [{ round: 1, score: 9 }],
        totalScore: 45,
        completedAt: '2026-11-01T12:00:00.000Z',
        scoringVersion: 1,
      })
    );
    globalThis.localStorage.setItem(
      'dialedgg:solo-scores',
      JSON.stringify([
        {
          id: 'old-v1',
          date: '2026-11-01T12:00:00.000Z',
          difficulty: 'easy',
          totalScore: 49,
          grade: 'S',
          scoringVersion: 1,
        },
      ])
    );

    saveSoloScore({
      date: '2026-12-05T12:00:00.000Z',
      difficulty: 'easy',
      totalScore: 43.2,
    });

    const top = getTopScores();
    expect(top.daily).toHaveLength(0);
    expect(top.solo).toHaveLength(1);
    expect(top.solo[0].scoringVersion).toBe(2);
    // Old runs are hidden, NOT deleted
    expect(globalThis.localStorage.getItem('dialedgg:daily:2026-11-01')).toBeTruthy();
    expect(JSON.parse(globalThis.localStorage.getItem('dialedgg:solo-scores'))).toHaveLength(2);
  });

  it('caps solo scores at 100 entries and returns top 10 solo + last 14 daily', () => {
    for (let i = 1; i <= 115; i += 1) {
      saveSoloScore({
        date: `2026-12-05T00:${String(i % 60).padStart(2, '0')}:00.000Z`,
        difficulty: i % 2 === 0 ? 'hard' : 'easy',
        totalScore: (i % 50) + 0.1,
      });
    }

    const rawSolo = JSON.parse(globalThis.localStorage.getItem('dialedgg:solo-scores'));
    expect(rawSolo).toHaveLength(100);

    for (let d = 1; d <= 18; d += 1) {
      const dateStr = `2026-12-${String(d).padStart(2, '0')}`;
      saveDailyResult(dateStr, {
        results: [{ round: 1, score: 8 }],
        totalScore: 40,
        completedAt: `${dateStr}T12:00:00.000Z`,
      });
    }

    // Add an incomplete daily that must NOT appear in completed Daily High Scores
    saveDailyResult('2026-12-20', {
      results: [{ round: 1, score: 7 }],
      totalScore: 7,
      completedAt: null,
      activeRound: 2,
    });

    const top = getTopScores();
    expect(top.solo).toHaveLength(10);
    expect(top.solo[0].totalScore).toBeGreaterThanOrEqual(top.solo[9].totalScore);
    expect(top.daily).toHaveLength(14);
    expect(top.daily[0].date).toBe('2026-12-18');
    expect(top.daily[13].date).toBe('2026-12-05');
  });

  it('penalizes interrupted Memorize/Recreate rounds with 0 on reload and resumes cleanly', () => {
    const colorSet = generateColorSet('daily-2026-12-05', 5);

    // Interrupted during Round 2 (Round 1 scored 8.5, activeRound = 2)
    const resumed = resolveDailyResumeState(
      {
        results: [{ round: 1, target: colorSet[0], guess: colorSet[0], deltaE: 5, score: 8.5 }],
        totalScore: 8.5,
        completedAt: null,
        activeRound: 2,
      },
      colorSet
    );

    expect(resumed.status).toBe('resumed');
    expect(resumed.round).toBe(3);
    expect(resumed.results).toHaveLength(2);
    expect(resumed.results[1].round).toBe(2);
    expect(resumed.results[1].score).toBe(0);
    expect(resumed.totalScore).toBe(8.5);
    expect(resumed.activeRound).toBe(3);

    // Reloaded on Result screen after Round 2 (activeRound = null) -> no penalty
    const noPenalty = resolveDailyResumeState(
      {
        results: [
          { round: 1, score: 8.5 },
          { round: 2, score: 7.5 },
        ],
        totalScore: 16.0,
        completedAt: null,
        activeRound: null,
      },
      colorSet
    );
    expect(noPenalty.status).toBe('resumed');
    expect(noPenalty.round).toBe(3);
    expect(noPenalty.results).toHaveLength(2);
    expect(noPenalty.totalScore).toBe(16.0);

    // Interrupted during Round 5 -> completes with 0 on Round 5
    const finalForfeit = resolveDailyResumeState(
      {
        results: [
          { round: 1, score: 8 },
          { round: 2, score: 8 },
          { round: 3, score: 8 },
          { round: 4, score: 8 },
        ],
        totalScore: 32,
        completedAt: null,
        activeRound: 5,
      },
      colorSet
    );
    expect(finalForfeit.status).toBe('completed');
    expect(finalForfeit.results).toHaveLength(5);
    expect(finalForfeit.results[4].score).toBe(0);
    expect(finalForfeit.totalScore).toBe(32);
    expect(finalForfeit.completedAt).toBeTruthy();
  });
});
