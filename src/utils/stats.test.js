import { describe, expect, it } from 'vitest';
import { SCORING_VERSION } from './scoring.js';
import { computeDailyStreaks, computePlayerStats, parseUtcDateDayIndex } from './stats.js';

describe('stats & UTC streak calculations', () => {
  it('returns zero streaks when history is empty or dates are invalid', () => {
    expect(computeDailyStreaks([], '2026-12-05')).toEqual({
      currentStreak: 0,
      bestStreak: 0,
    });
    expect(computeDailyStreaks(['not-a-date', '2026-02-30'], '2026-12-05')).toEqual({
      currentStreak: 0,
      bestStreak: 0,
    });
  });

  it('counts consecutive UTC days including today and deduplicates repeats', () => {
    expect(
      computeDailyStreaks(
        ['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-05'],
        '2026-12-05'
      )
    ).toEqual({
      currentStreak: 3,
      bestStreak: 3,
    });
  });

  it('keeps streak active through today if yesterday was played, and resets after a missed UTC day', () => {
    expect(
      computeDailyStreaks(['2026-12-03', '2026-12-04'], '2026-12-05')
    ).toEqual({
      currentStreak: 2,
      bestStreak: 2,
    });

    // 2026-12-06 rolls past without playing 2026-12-05 -> streak resets to 0
    expect(
      computeDailyStreaks(['2026-12-03', '2026-12-04'], '2026-12-06')
    ).toEqual({
      currentStreak: 0,
      bestStreak: 2,
    });
  });

  it('handles UTC midnight edge cleanly across month/year boundaries', () => {
    const dec31 = parseUtcDateDayIndex('2025-12-31');
    const jan01 = parseUtcDateDayIndex('2026-01-01');
    expect(jan01 - dec31).toBe(1);

    expect(
      computeDailyStreaks(['2025-12-30', '2025-12-31', '2026-01-01'], '2026-01-01')
    ).toEqual({
      currentStreak: 3,
      bestStreak: 3,
    });

    // 23:59:59Z -> 00:00:01Z next UTC day counts as consecutive
    const beforeMidnight = new Date('2026-12-05T23:59:59Z').toISOString().slice(0, 10);
    const afterMidnight = new Date('2026-12-06T00:00:01Z').toISOString().slice(0, 10);
    expect(
      computeDailyStreaks([beforeMidnight, afterMidnight], afterMidnight)
    ).toEqual({
      currentStreak: 2,
      bestStreak: 2,
    });
  });

  it('computes gamesPlayed, bestScore, averageScore, and streaks from local history', () => {
    const empty = computePlayerStats({ daily: [], solo: [] }, '2026-12-05');
    expect(empty).toEqual({
      gamesPlayed: 0,
      bestScore: null,
      averageScore: null,
      currentStreak: 0,
      bestStreak: 0,
    });

    const stats = computePlayerStats(
      {
        daily: [
          { date: '2026-12-04', totalScore: 40.0, scoringVersion: SCORING_VERSION },
          { date: '2026-12-05', totalScore: 44.0, scoringVersion: SCORING_VERSION },
          // Old version game counts for Daily streak date but not current version averages
          { date: '2026-12-03', totalScore: 10.0, scoringVersion: SCORING_VERSION - 1 },
        ],
        solo: [{ date: '2026-12-05T10:00:00Z', totalScore: 48.0, scoringVersion: SCORING_VERSION }],
      },
      '2026-12-05'
    );

    expect(stats).toEqual({
      gamesPlayed: 3,
      bestScore: 48.0,
      averageScore: 44.0,
      currentStreak: 3,
      bestStreak: 3,
    });
  });
});
