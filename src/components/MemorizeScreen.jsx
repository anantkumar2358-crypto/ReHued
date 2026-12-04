import { useEffect, useRef, useState } from 'react';
import { useMountTransition } from '../hooks/useMountTransition';
import { getContrastTokens } from '../utils/contrast';

export default function MemorizeScreen({
  targetColor,
  seconds,
  round,
  colorFadeInMs = 350,
  reducedMotion = false,
  onComplete,
}) {
  const [remainingMs, setRemainingMs] = useState(seconds * 1000);
  const [countdownStarted, setCountdownStarted] = useState(false);
  const entered = useMountTransition(true);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const durationMs = seconds * 1000;
    let delayTimer = 0;
    let rafId = 0;
    let completed = false;

    setRemainingMs(durationMs);
    setCountdownStarted(false);

    const startCountdown = () => {
      setCountdownStarted(true);
      const startTime = performance.now();
      let lastBucket = Math.ceil(durationMs / 10);

      const tick = (now) => {
        const elapsed = now - startTime;
        const nextRemaining = Math.max(0, durationMs - elapsed);
        const nextBucket = Math.floor(nextRemaining / 10);

        if (nextBucket !== lastBucket || nextRemaining === 0) {
          lastBucket = nextBucket;
          setRemainingMs(nextRemaining);
        }

        if (nextRemaining <= 0) {
          if (!completed) {
            completed = true;
            onCompleteRef.current?.();
          }
          return;
        }

        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);
    };

    delayTimer = window.setTimeout(startCountdown, colorFadeInMs);

    return () => {
      window.clearTimeout(delayTimer);
      cancelAnimationFrame(rafId);
    };
  }, [seconds, round, targetColor, colorFadeInMs]);

  const formatted = (remainingMs / 1000).toFixed(2);
  const [whole, hundredths] = formatted.split('.');
  const fg = getContrastTokens(targetColor);
  const isEnding = countdownStarted && remainingMs <= 150;
  const isVisible = entered && !isEnding;

  return (
    <main className="relative z-20 flex flex-1 flex-col items-center justify-center px-4 pb-12 text-center select-none">
      <div
        style={{
          transition: `opacity ${isEnding ? 150 : reducedMotion ? 150 : 220}ms cubic-bezier(0.65, 0, 0.35, 1)`,
        }}
        className={`flex flex-col items-center ${
          isVisible ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="font-display flex items-baseline justify-center tabular-nums leading-none">
          <span
            style={{ color: fg.text }}
            className="text-[length:var(--text-3xl)] font-extrabold tracking-tight"
          >
            {whole}
          </span>
          <span
            style={{ color: fg.muted }}
            className="text-4xl font-bold tracking-tight sm:text-6xl"
          >
            .{hundredths}
          </span>
        </div>
        <p
          style={{ color: fg.text }}
          className="mt-3 text-[length:var(--text-xs)] font-medium uppercase tracking-widest"
        >
          Seconds to remember
        </p>
      </div>
    </main>
  );
}
