import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Calendar, Clock, User, Users } from 'lucide-react';
import { FOOTER_LINKS } from '../data/homeData';
import { getAllLocalHistory, getDailyResult } from '../services/scores';
import { formatHsb, hsbToCss } from '../utils/color';
import { getContrastTextColor, getContrastTokens } from '../utils/contrast';
import {
  formatUtcMidnightCountdown,
  getDailyNumber,
  getDailySeed,
  getUtcDateString,
} from '../utils/daily';
import { generateColorSet } from '../utils/rng';
import { getLetterGrade } from '../utils/scoring';
import { computePlayerStats } from '../utils/stats';
import GradeStamp from './GradeStamp';

export default function HomeScreen({
  isExiting = false,
  reducedMotion = false,
  offline = false,
  onSelectMode,
  onPrefetchMode,
  onFooterLinkClick,
  onPrefetchFooter,
}) {
  const visible = !isExiting;

  const todayUtc = getUtcDateString();
  const dailyNumber = getDailyNumber(todayUtc);
  const dailyChips = useMemo(
    () => generateColorSet(getDailySeed(todayUtc), 5),
    [todayUtc]
  );
  const savedDaily = useMemo(() => getDailyResult(todayUtc), [todayUtc]);
  const stats = useMemo(
    () => computePlayerStats(getAllLocalHistory(), todayUtc),
    [todayUtc]
  );

  const [countdown, setCountdown] = useState(() => formatUtcMidnightCountdown());
  useEffect(() => {
    setCountdown(formatUtcMidnightCountdown());
    const id = window.setInterval(() => {
      setCountdown(formatUtcMidnightCountdown());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const isDailyFinished = Boolean(
    savedDaily?.completedAt || (savedDaily?.results?.length ?? 0) >= 5
  );
  const dailyGrade = isDailyFinished
    ? getLetterGrade(savedDaily.totalScore)
    : null;

  const dailyStatusText = isDailyFinished
    ? `Completed · ${savedDaily.totalScore.toFixed(1)} / 50`
    : savedDaily && savedDaily.results.length > 0
      ? `In progress · ${savedDaily.results.length} / 5 rounds`
      : 'Not played today · 5 rounds';

  const heroChip = dailyChips[0] || { h: 12, s: 72, b: 84 };
  const heroChipFg = getContrastTextColor(heroChip);
  const hasHistory = stats.gamesPlayed > 0 || stats.bestStreak > 0;

  return (
    <main
      style={{
        transition: `opacity ${isExiting || reducedMotion ? 150 : 150}ms cubic-bezier(0.65, 0, 0.35, 1)`,
      }}
      className={`relative z-20 mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pt-6 pb-8 sm:px-6 sm:pt-9 sm:pb-10 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Hero section: large tight Bricolage headline + color-filled block built from today's palette */}
      <section aria-label="Rehued overview" className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8">
          <div className="inline-flex items-center gap-2 rounded-[4px] border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-[var(--ink)] tabular-nums">
            <span>{todayUtc} UTC</span>
            <span className="text-[var(--muted)]">·</span>
            <span>Daily #{dailyNumber}</span>
          </div>

          <h1 className="font-display mt-3 text-4xl font-extrabold tracking-[-0.03em] leading-[1.02] text-[var(--ink)] sm:text-5xl lg:text-6xl">
            Memorize the{' '}
            <span
              style={{ backgroundColor: hsbToCss(heroChip), color: heroChipFg }}
              className="inline-block px-2 py-0.5 border border-[var(--ink)]"
            >
              hue
            </span>
            .
            <br />
            Mix it back by eye.
          </h1>

          {/* 5-chip specimen underline rule from today's seeded colors (flat, no gradient) */}
          <div
            aria-hidden="true"
            className="mt-4 flex h-1.5 w-48 border border-[var(--ink)] sm:w-64"
          >
            {dailyChips.map((c, idx) => (
              <span
                key={idx}
                style={{ backgroundColor: hsbToCss(c) }}
                className="flex-1"
              />
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 rounded-[4px] border border-[var(--line)] bg-[var(--surface)] p-4">
          <p className="text-[length:var(--text-xs)] leading-relaxed text-[var(--ink)]">
            Study a flat color field for a few seconds, then dial Hue, Saturation,
            and Brightness from memory. Scored across 5 rounds by weighted CIEDE2000 closeness.
          </p>
        </div>
      </section>

      {/* Player Stats Strip computed from real local history */}
      <section
        aria-label="Player statistics"
        className="mt-6 rounded-[4px] border border-[var(--line)] bg-[var(--surface)]"
      >
        <div className="grid grid-cols-2 sm:grid-cols-5">
          {[
            {
              label: 'Games played',
              value: hasHistory ? String(stats.gamesPlayed) : '—',
            },
            {
              label: 'Best score',
              value: stats.bestScore !== null ? `${stats.bestScore.toFixed(1)}` : '—',
            },
            {
              label: 'Average score',
              value: stats.averageScore !== null ? `${stats.averageScore.toFixed(1)}` : '—',
            },
            {
              label: 'Daily streak',
              value: hasHistory ? `${stats.currentStreak}d` : '—',
            },
            {
              label: 'Best streak',
              value: hasHistory ? `${stats.bestStreak}d` : '—',
            },
          ].map((item, idx) => (
            <div
              key={item.label}
              className={`flex flex-col justify-between px-4 py-3 ${
                idx > 0 ? 'border-t border-[var(--line)] sm:border-t-0 sm:border-l' : ''
              } ${idx === 4 ? 'col-span-2 sm:col-span-1' : ''}`}
            >
              <span className="text-[11px] uppercase tracking-wider text-[var(--muted)]">
                {item.label}
              </span>
              <span className="font-display mt-1 text-xl font-bold text-[var(--ink)] tabular-nums sm:text-2xl">
                {item.value}
              </span>
            </div>
          ))}
        </div>
        {!hasHistory && (
          <div className="border-t border-[var(--line)] px-4 py-2 text-[length:var(--text-xs)] text-[var(--muted)]">
            No completed runs recorded on this browser yet.
          </div>
        )}
      </section>

      {/* Featured Daily Card */}
      <section aria-label="Featured Daily challenge" className="mt-6">
        <button
          type="button"
          onClick={() => onSelectMode?.('daily')}
          className="mode-card group relative flex w-full flex-col gap-4 overflow-hidden rounded-[4px] border border-[var(--ink)] bg-[var(--surface)] p-5 text-left transition-all duration-150 hover:-translate-y-0.5 active:translate-y-[1px] sm:p-6 cursor-pointer"
        >
          {/* Tilted paint-chip corner tab (transform-only on hover) */}
          <span
            aria-hidden="true"
            style={{ backgroundColor: hsbToCss(dailyChips[1] || heroChip) }}
            className="chip-corner pointer-events-none absolute top-0 right-0 h-5 w-5 border-b border-l border-[var(--ink)]"
          />

          <div className="flex flex-wrap items-start justify-between gap-4 pr-4">
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2 text-[length:var(--text-xs)] uppercase tracking-wider text-[var(--muted)]">
                <Calendar className="h-3.5 w-3.5 text-[var(--ink)]" strokeWidth={1.5} />
                <span className="font-semibold text-[var(--ink)]">Featured mode</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 tabular-nums text-[var(--ink)]">
                  <Clock className="h-3 w-3" strokeWidth={1.5} />
                  Next daily in {countdown}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline gap-3">
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
                  Daily #{dailyNumber}
                </h2>
                <span className="text-[length:var(--text-xs)] font-medium text-[var(--muted)] tabular-nums">
                  {dailyStatusText}
                </span>
              </div>

              <p className="text-[length:var(--text-xs)] text-[var(--muted)]">
                {isDailyFinished
                  ? 'Today’s palette is locked in. Open summary and share your card.'
                  : 'Same five seeded swatches worldwide each UTC day. Five seconds each.'}
              </p>
            </div>

            <div className="flex items-center gap-4">
              {dailyGrade && (
                <GradeStamp
                  grade={dailyGrade}
                  animate={true}
                  reducedMotion={reducedMotion}
                  size="md"
                />
              )}
              <span className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] border border-[var(--ink)] bg-[var(--accent)] px-4 py-2 text-[length:var(--text-xs)] font-bold text-[var(--accent-ink)]">
                <span>{isDailyFinished ? 'View result' : savedDaily?.results?.length ? 'Resume daily' : 'Play daily'}</span>
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
              </span>
            </div>
          </div>

          {/* Five seeded daily paint chips embedded in featured card */}
          <div className="grid grid-cols-5 border border-[var(--line)] bg-[var(--bg)]">
            {dailyChips.map((chip, idx) => {
              const fg = getContrastTokens(chip);
              return (
                <div
                  key={idx}
                  className={`flex flex-col ${idx > 0 ? 'border-l border-[var(--line)]' : ''}`}
                >
                  <div
                    style={{ backgroundColor: hsbToCss(chip), borderRadius: 0 }}
                    className="relative h-16 w-full sm:h-24"
                  >
                    <span
                      style={{ color: fg.text }}
                      className="absolute top-1.5 left-1.5 text-[10px] font-semibold tracking-wider tabular-nums sm:top-2 sm:left-2 sm:text-[11px]"
                    >
                      0{idx + 1}
                    </span>
                  </div>
                  <div className="border-t border-[var(--line)] bg-[var(--surface)] px-1.5 py-1.5 sm:px-2.5 sm:py-2">
                    <p className="truncate text-[10px] font-medium tracking-tight text-[var(--ink)] tabular-nums sm:text-[length:var(--text-xs)]">
                      {formatHsb(chip)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </button>
      </section>

      {/* Secondary Modes: Solo & Multiplayer below Featured Daily */}
      <section
        aria-label="Additional game modes"
        className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4"
      >
        <button
          type="button"
          onClick={() => onSelectMode?.('solo')}
          className="mode-card relative flex min-h-[112px] flex-col justify-between overflow-hidden rounded-[4px] border border-[var(--line)] bg-[var(--surface)] p-5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--ink)] active:translate-y-[1px] cursor-pointer"
        >
          <span
            aria-hidden="true"
            style={{ backgroundColor: hsbToCss(dailyChips[2] || heroChip) }}
            className="chip-corner pointer-events-none absolute top-0 right-0 h-4 w-4 border-b border-l border-[var(--line)]"
          />
          <div className="flex items-center justify-between pr-4">
            <h2 className="font-display text-[length:var(--text-lg)] font-bold text-[var(--ink)]">
              Solo
            </h2>
            <User className="h-4 w-4 text-[var(--muted)]" strokeWidth={1.5} />
          </div>
          <p className="mt-2 text-[length:var(--text-xs)] text-[var(--muted)]">
            Five random swatches. Easy (5s) or Hard (2s) study timer.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSelectMode?.('multiplayer')}
          onPointerEnter={() => onPrefetchMode?.('multiplayer')}
          onFocus={() => onPrefetchMode?.('multiplayer')}
          className="mode-card relative flex min-h-[112px] flex-col justify-between overflow-hidden rounded-[4px] border border-[var(--line)] bg-[var(--surface)] p-5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--ink)] active:translate-y-[1px] cursor-pointer"
        >
          <span
            aria-hidden="true"
            style={{ backgroundColor: hsbToCss(dailyChips[3] || heroChip) }}
            className="chip-corner pointer-events-none absolute top-0 right-0 h-4 w-4 border-b border-l border-[var(--line)]"
          />
          <div className="flex items-center justify-between pr-4">
            <h2 className="font-display text-[length:var(--text-lg)] font-bold text-[var(--ink)]">
              Multiplayer
            </h2>
            <Users className="h-4 w-4 text-[var(--muted)]" strokeWidth={1.5} />
          </div>
          <p className="mt-2 text-[length:var(--text-xs)] text-[var(--muted)]">
            Host or join a 6-character seeded room and compare totals.
          </p>
        </button>
      </section>

      {/* Compact Footer right below cards (no dead void) */}
      <footer className="mt-6 rounded-[4px] border border-[var(--line)] bg-[var(--surface)] px-4 py-2">
        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center justify-between gap-3 text-[length:var(--text-xs)] text-[var(--muted)]"
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {FOOTER_LINKS.map((link) => (
              <a
                key={link}
                href={`#${link.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                onPointerEnter={() => onPrefetchFooter?.(link)}
                onFocus={() => onPrefetchFooter?.(link)}
                onClick={(event) => {
                  event.preventDefault();
                  onFooterLinkClick?.(link);
                }}
                className="inline-flex min-h-[44px] items-center rounded-[4px] px-1 text-[var(--muted)] transition-colors duration-150 hover:text-[var(--ink)]"
              >
                {link}
              </a>
            ))}
          </div>
          <span className="tabular-nums text-[var(--muted)]">
            {offline ? 'Offline · local mode active' : '5 rounds · 50 max'}
          </span>
        </nav>
      </footer>
    </main>
  );
}
