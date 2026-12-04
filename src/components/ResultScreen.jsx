import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Minus } from 'lucide-react';
import { getVerdict } from '../data/verdicts';
import { useMountTransition } from '../hooks/useMountTransition';
import { useMorphSlot } from '../hooks/useMorphSlot';
import { formatHsb } from '../utils/color';
import { getContrastTokens } from '../utils/contrast';
import { getChannelErrors } from '../utils/scoring';

function ChannelDeltaChip({ label, value, suffix = '' }) {
  const ArrowIcon = value > 0 ? ArrowUp : value < 0 ? ArrowDown : Minus;
  const formatted = value > 0 ? `+${value}${suffix}` : `${value}${suffix}`;

  return (
    <span className="inline-flex items-center gap-1 text-[length:var(--text-xs)] uppercase tracking-wider tabular-nums">
      <ArrowIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
      <span>{label}</span>
      <strong className="font-semibold">{formatted}</strong>
    </span>
  );
}

function VerdictBlock({ verdict, channelErrors }) {
  return (
    <>
      <p className="font-display text-[length:var(--text-base)] font-bold text-[var(--ink)]">
        {verdict}
      </p>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[var(--ink)]">
        <ChannelDeltaChip label="hue" value={channelErrors.hue} suffix="°" />
        <ChannelDeltaChip label="sat" value={channelErrors.sat} />
        <ChannelDeltaChip label="bri" value={channelErrors.bri} />
      </div>
    </>
  );
}

export default function ResultScreen({
  round,
  totalRounds,
  targetColor,
  guessColor,
  score,
  onSlotMeasure,
  isExiting = false,
  isAdvancing = false,
  reducedMotion = false,
  onNextRound,
}) {
  const entered = useMountTransition(true);
  const guessSlotRef = useMorphSlot('resultGuess', onSlotMeasure);
  const targetSlotRef = useMorphSlot('resultTarget', onSlotMeasure);
  const visible = entered && !isExiting;
  const [displayScore, setDisplayScore] = useState(reducedMotion ? score : 0);
  const [lockedAdvance, setLockedAdvance] = useState(false);

  useEffect(() => {
    setLockedAdvance(false);
  }, [round]);

  useEffect(() => {
    if (reducedMotion) {
      setDisplayScore(score);
      return undefined;
    }

    let rafId = 0;
    let delayTimer = 0;
    const duration = 600;
    setDisplayScore(0);

    delayTimer = window.setTimeout(() => {
      const startTime = performance.now();
      const tick = (now) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        setDisplayScore(Math.round(score * eased * 10) / 10);
        if (t < 1) {
          rafId = requestAnimationFrame(tick);
        }
      };
      rafId = requestAnimationFrame(tick);
    }, 150);

    return () => {
      window.clearTimeout(delayTimer);
      cancelAnimationFrame(rafId);
    };
  }, [score, round, reducedMotion]);

  const isFinalRound = round >= totalRounds;
  const actionLabel = isFinalRound ? 'See results' : 'Next round';
  const buttonDisabled = isAdvancing || isExiting || lockedAdvance;

  const triggerAdvance = () => {
    if (buttonDisabled) return;
    setLockedAdvance(true);
    onNextRound?.();
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (buttonDisabled) return;
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const tag = e.target?.tagName;
      if (tag === 'BUTTON' || tag === 'A' || tag === 'INPUT') return;
      e.preventDefault();
      triggerAdvance();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const guessFg = getContrastTokens(guessColor);
  const targetFg = getContrastTokens(targetColor);
  const channelErrors = getChannelErrors(targetColor, guessColor);
  const verdict = getVerdict(targetColor, guessColor, score);

  const fadeStyle = (delayMs, durationMs = 240) => {
    const dur = isExiting || reducedMotion ? 150 : durationMs;
    const delay = isExiting || reducedMotion ? 0 : delayMs;
    return {
      transition: `opacity ${dur}ms cubic-bezier(0.65, 0, 0.35, 1) ${delay}ms`,
    };
  };

  return (
    <main className="relative z-20 flex w-full flex-1 flex-col">
      {/* Stacked full-bleed color fields: Guess on top (~50% desktop / ~38dvh mobile), Original below */}
      <div className="relative flex flex-1 flex-col">
        {/* TOP FIELD: YOUR GUESS */}
        <section
          aria-label="Your guess swatch"
          className="relative h-[38dvh] w-full sm:h-auto sm:flex-1"
        >
          <div
            ref={guessSlotRef}
            data-morph-slot="result-guess"
            className="absolute inset-0"
          />

          {/* Top-left caption */}
          <div
            style={{ color: guessFg.text, ...fadeStyle(200, 240) }}
            className={`relative z-10 flex flex-col gap-0.5 p-4 text-[length:var(--text-xs)] uppercase tracking-wider sm:p-6 ${
              visible ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <span className="font-bold">Your guess</span>
            <span className="tabular-nums">{formatHsb(guessColor)}</span>
          </div>

          {/* Top-right hero score + desktop verdict */}
          <div
            style={{ color: guessFg.text, ...fadeStyle(150, 240) }}
            className={`absolute top-4 right-4 z-10 flex flex-col items-end text-right sm:top-6 sm:right-6 ${
              visible ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div className="font-display flex items-baseline gap-1.5 tabular-nums leading-none">
              <span className="text-5xl font-extrabold tracking-tight sm:text-7xl">
                {displayScore.toFixed(1)}
              </span>
              <span
                style={{ color: guessFg.muted }}
                className="text-base font-bold sm:text-xl"
              >
                / 10
              </span>
            </div>

            {/* Quiet verdict block inside Paper/Ink surface card on desktop */}
            <div
              style={fadeStyle(300, 240)}
              className={`mt-3 hidden max-w-sm rounded-[4px] border border-[var(--line)] bg-[var(--surface)] p-3 text-left text-[var(--ink)] sm:block ${
                visible ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <VerdictBlock verdict={verdict} channelErrors={channelErrors} />
            </div>
          </div>
        </section>

        {/* BOTTOM FIELD: ORIGINAL */}
        <section
          aria-label="Original target swatch"
          className="relative h-[38dvh] w-full border-t border-[var(--line)] sm:h-auto sm:flex-1"
        >
          <div
            ref={targetSlotRef}
            data-morph-slot="result-target"
            className="absolute inset-0"
          />

          <div
            style={{ color: targetFg.text, ...fadeStyle(220, 240) }}
            className={`absolute bottom-4 left-4 z-10 flex flex-col gap-0.5 text-[length:var(--text-xs)] uppercase tracking-wider sm:bottom-6 sm:left-6 ${
              visible ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <span className="font-bold">Original</span>
            <span className="tabular-nums">{formatHsb(targetColor)}</span>
          </div>

          {/* Desktop bottom-right primary CTA framed in high-contrast Paper/Ink keyline so it stays visible over any swatch */}
          <div
            style={fadeStyle(260, 240)}
            className={`hidden sm:block sm:absolute sm:right-6 sm:bottom-6 sm:z-10 ${
              visible ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div className="inline-flex rounded-[6px] border border-[#111110] bg-[#F8F7F4] p-[2px]">
              <button
                type="button"
                disabled={buttonDisabled}
                onClick={triggerAdvance}
                className="min-h-[44px] rounded-[4px] border border-[#111110] bg-[var(--accent)] px-6 py-2.5 text-[length:var(--text-xs)] font-bold text-[var(--accent-ink)] transition-all duration-100 hover:opacity-90 active:translate-y-[1px] disabled:opacity-45 cursor-pointer"
              >
                {actionLabel}
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Mobile bottom control band (390x844 leaves dedicated space for verdict + CTA without clipping swatches) */}
      <div
        style={fadeStyle(240, 240)}
        className={`flex items-center justify-between gap-3 border-t border-[var(--line)] bg-[var(--bg)] px-4 py-3 sm:hidden ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="min-w-0 flex-1">
          <VerdictBlock verdict={verdict} channelErrors={channelErrors} />
        </div>

        <div className="inline-flex shrink-0 rounded-[6px] border border-[#111110] bg-[#F8F7F4] p-[2px]">
          <button
            type="button"
            disabled={buttonDisabled}
            onClick={triggerAdvance}
            className="min-h-[44px] rounded-[4px] border border-[#111110] bg-[var(--accent)] px-5 py-2.5 text-[length:var(--text-xs)] font-bold text-[var(--accent-ink)] transition-all duration-100 hover:opacity-90 active:translate-y-[1px] disabled:opacity-45 cursor-pointer"
          >
            {actionLabel}
          </button>
        </div>
      </div>
    </main>
  );
}
