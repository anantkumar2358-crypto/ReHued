const SAMPLE_TARGETS_MS = [0, 100, 250, 400, 600, 800];

function snapshotEl(el) {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const cs = window.getComputedStyle(el);
  return {
    top: Math.round(r.top * 10) / 10,
    left: Math.round(r.left * 10) / 10,
    width: Math.round(r.width * 10) / 10,
    height: Math.round(r.height * 10) / 10,
    borderRadius: cs.borderRadius,
    backgroundColor: cs.backgroundColor,
    opacity: cs.opacity,
    transform: cs.transform,
  };
}

/**
 * Dev-only helper: logs both persistent swatches' getBoundingClientRect,
 * border-radius, and computed background-color on every rAF for 900ms.
 */
export function startMorphFrameLog(label, getTargetEl, getGuessEl) {
  if (!import.meta.env.DEV || typeof window === 'undefined') {
    return () => {};
  }

  const frames = [];
  const start = performance.now();
  let rafId = 0;
  let cancelled = false;

  const record = (now) => {
    if (cancelled) return;
    const tMs = Math.round(now - start);
    frames.push({
      tMs,
      target: snapshotEl(getTargetEl()),
      guess: snapshotEl(getGuessEl()),
    });

    if (tMs < 900) {
      rafId = requestAnimationFrame(record);
    } else {
      const samples = SAMPLE_TARGETS_MS.map((targetT) => {
        let best = frames[0];
        let bestDiff = Infinity;
        for (const f of frames) {
          const diff = Math.abs(f.tMs - targetT);
          if (diff < bestDiff) {
            bestDiff = diff;
            best = f;
          }
        }
        return { requestedMs: targetT, ...best };
      });

      window.__DIALED_MORPH_LOGS__ = window.__DIALED_MORPH_LOGS__ || [];
      window.__DIALED_MORPH_LOGS__.push({
        label,
        frameCount: frames.length,
        samples,
        frames,
      });

      console.groupCollapsed(`[MorphDebug] ${label} (${frames.length} frames / 900ms)`);
      console.table(
        samples.map((s) => ({
          tMs: s.tMs,
          targetRect: s.target
            ? `${s.target.left},${s.target.top} ${s.target.width}x${s.target.height}`
            : 'none',
          targetRadius: s.target?.borderRadius,
          targetBg: s.target?.backgroundColor,
          targetOp: s.target?.opacity,
          guessRect: s.guess
            ? `${s.guess.left},${s.guess.top} ${s.guess.width}x${s.guess.height}`
            : 'none',
          guessRadius: s.guess?.borderRadius,
          guessBg: s.guess?.backgroundColor,
          guessOp: s.guess?.opacity,
        }))
      );
      console.groupEnd();
    }
  };

  rafId = requestAnimationFrame(record);
  return () => {
    cancelled = true;
    cancelAnimationFrame(rafId);
  };
}
