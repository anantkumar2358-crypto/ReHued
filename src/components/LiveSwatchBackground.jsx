import { useEffect, useMemo, useRef } from 'react';
import { formatHsb, hsbToCss } from '../utils/color';
import { getDailySeed, getUtcDateString } from '../utils/daily';
import { generateColorSet } from '../utils/rng';

const DESKTOP_CHIP_COUNT = 30;
const DEGRADED_CHIP_COUNT = 14;
const PHONE_CHIP_COUNT = 12;
const TARGET_FPS = 30;
const FRAME_INTERVAL_MS = 1000 / TARGET_FPS;
const MAX_DPR = 2;
const POINTER_RADIUS_PX = 200;

function seededUnit(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function buildPaletteFromSeed(dailyChips) {
  const palette = [];
  for (let i = 0; i < dailyChips.length; i += 1) {
    const base = dailyChips[i];
    palette.push(base);
    palette.push({
      h: (base.h + 16) % 360,
      s: Math.max(18, Math.min(92, base.s - 8)),
      b: Math.max(25, Math.min(92, base.b + 6)),
    });
    palette.push({
      h: (base.h + 342) % 360,
      s: Math.max(18, Math.min(92, base.s + 6)),
      b: Math.max(25, Math.min(92, base.b - 6)),
    });
  }
  return palette;
}

function createChips(count, width, height, palette) {
  const chips = [];
  const wSafe = Math.max(width, 320);
  const hSafe = Math.max(height, 320);

  for (let i = 0; i < count; i += 1) {
    const depth = 0.35 + seededUnit(i * 7 + 1) * 0.65;
    const chipW = Math.round(62 + depth * 52 + seededUnit(i * 11 + 2) * 14);
    const chipH = Math.round(chipW * 1.28);
    const color = palette[i % palette.length];
    const angle = (seededUnit(i * 13 + 3) - 0.5) * 0.34;
    const dir = seededUnit(i * 17 + 4) * Math.PI * 2;
    const baseSpeed = 6 + depth * 12;

    chips.push({
      x: seededUnit(i * 19 + 5) * wSafe,
      y: seededUnit(i * 23 + 6) * hSafe,
      vx: Math.cos(dir) * baseSpeed,
      vy: Math.sin(dir) * baseSpeed * 0.72 - 3,
      w: chipW,
      h: chipH,
      depth,
      angle,
      vr: (seededUnit(i * 29 + 7) - 0.5) * 0.035,
      color,
      css: hsbToCss(color),
      label: formatHsb(color),
      liftY: 0,
      hoverTilt: 0,
    });
  }
  chips.sort((a, b) => a.depth - b.depth);
  return chips;
}

export default function LiveSwatchBackground({
  theme = 'paper',
  motionEnabled = true,
  reducedMotion = false,
  paused = false,
}) {
  const canvasRef = useRef(null);
  const pointerRef = useRef({ x: -9999, y: -9999, active: false });
  const redrawStaticRef = useRef(null);
  const prevThemeRef = useRef(theme);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  const todayUtc = getUtcDateString();
  const palette = useMemo(() => {
    const daily = generateColorSet(getDailySeed(todayUtc), 5);
    return buildPaletteFromSeed(daily);
  }, [todayUtc]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    let ctx = null;
    try {
      ctx = canvas.getContext('2d', { alpha: true });
    } catch {
      ctx = null;
    }
    if (!ctx) return undefined;

    let width = window.innerWidth || 1280;
    let height = window.innerHeight || 800;
    let dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    let isPhone = width < 768;
    let targetCount = isPhone ? PHONE_CHIP_COUNT : DESKTOP_CHIP_COUNT;
    let degradedStage = 0; // 0 = normal, 1 = fewer chips, 2 = static
    let chips = createChips(targetCount, width, height, palette);

    const syncCanvasSize = () => {
      width = window.innerWidth || 1280;
      height = window.innerHeight || 800;
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      isPhone = width < 768;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const desiredCount = isPhone
        ? PHONE_CHIP_COUNT
        : degradedStage >= 1
          ? DEGRADED_CHIP_COUNT
          : DESKTOP_CHIP_COUNT;
      if (desiredCount !== targetCount || chips.length !== desiredCount) {
        targetCount = desiredCount;
        chips = createChips(targetCount, width, height, palette);
      }
    };

    const drawFrame = (dtSec) => {
      const isInk = themeRef.current === 'ink';
      const fieldAlphaBase = isInk ? 0.13 : 0.10;
      const stripFill = isInk ? 'rgba(26, 26, 24, 0.42)' : 'rgba(248, 247, 244, 0.56)';
      const borderStroke = isInk ? 'rgba(237, 236, 232, 0.12)' : 'rgba(21, 21, 21, 0.10)';
      const labelColor = isInk ? 'rgba(237, 236, 232, 0.34)' : 'rgba(21, 21, 21, 0.28)';

      ctx.clearRect(0, 0, width, height);
      ctx.font = '500 9px "IBM Plex Mono", monospace';
      ctx.textBaseline = 'middle';

      const ptr = pointerRef.current;
      const allowPointer = !isPhone && ptr.active && motionEnabled && !reducedMotion && !paused;

      for (let i = 0; i < chips.length; i += 1) {
        const c = chips[i];

        if (dtSec > 0) {
          c.x += c.vx * dtSec;
          c.y += c.vy * dtSec;
          c.angle += c.vr * dtSec;

          const pad = c.h + 24;
          if (c.x < -pad) c.x = width + pad;
          else if (c.x > width + pad) c.x = -pad;
          if (c.y < -pad) c.y = height + pad;
          else if (c.y > height + pad) c.y = -pad;
        }

        let targetLift = 0;
        let targetTilt = 0;
        if (allowPointer) {
          const dx = c.x - ptr.x;
          const dy = c.y - ptr.y;
          const dist = Math.hypot(dx, dy);
          if (dist < POINTER_RADIUS_PX) {
            const influence = 1 - dist / POINTER_RADIUS_PX;
            targetLift = -10 * influence * c.depth;
            targetTilt = (dx >= 0 ? 1 : -1) * 0.08 * influence;
          }
        }
        c.liftY += (targetLift - c.liftY) * 0.16;
        c.hoverTilt += (targetTilt - c.hoverTilt) * 0.16;

        const fieldH = Math.round(c.h * 0.76);
        const stripH = c.h - fieldH;
        const halfW = c.w / 2;
        const halfH = c.h / 2;

        ctx.save();
        ctx.translate(c.x, c.y + c.liftY);
        ctx.rotate(c.angle + c.hoverTilt);

        // Color field (flat, sharp 0px paint-chip corners)
        ctx.globalAlpha = fieldAlphaBase + c.depth * (isInk ? 0.08 : 0.05);
        ctx.fillStyle = c.css;
        ctx.fillRect(-halfW, -halfH, c.w, fieldH);

        // Bottom caption strip + HSB chip code
        ctx.globalAlpha = 1;
        ctx.fillStyle = stripFill;
        ctx.fillRect(-halfW, -halfH + fieldH, c.w, stripH);

        ctx.strokeStyle = borderStroke;
        ctx.lineWidth = 1;
        ctx.strokeRect(-halfW + 0.5, -halfH + 0.5, c.w - 1, c.h - 1);

        ctx.fillStyle = labelColor;
        ctx.fillText(c.label, -halfW + 6, -halfH + fieldH + stripH / 2);

        ctx.restore();
      }
    };

    syncCanvasSize();
    drawFrame(0);
    redrawStaticRef.current = () => drawFrame(0);

    const onPointerMove = (e) => {
      if (isPhone || (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen')) {
        pointerRef.current.active = false;
        return;
      }
      pointerRef.current.x = e.clientX;
      pointerRef.current.y = e.clientY;
      pointerRef.current.active = true;
    };

    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('mouseleave', onPointerLeave);

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        syncCanvasSize();
        drawFrame(0);
      }, 180);
    };
    window.addEventListener('resize', onResize, { passive: true });

    const shouldAnimate = motionEnabled && !reducedMotion && !paused && !document.hidden;
    let rafId = 0;
    let lastDrawnTime = performance.now();
    let windowStart = lastDrawnTime;
    let workAccumMs = 0;
    let drawnFrames = 0;

    const tick = (now) => {
      if (document.hidden || degradedStage >= 2) {
        rafId = 0;
        return;
      }

      const elapsed = now - lastDrawnTime;
      if (elapsed >= FRAME_INTERVAL_MS) {
        const dtSec = Math.min(0.1, elapsed / 1000);
        lastDrawnTime = now;

        const workStart = performance.now();
        drawFrame(dtSec);
        const workMs = performance.now() - workStart;

        workAccumMs += workMs;
        drawnFrames += 1;

        if (now - windowStart >= 1000 && drawnFrames > 0) {
          const avgWork = workAccumMs / drawnFrames;
          windowStart = now;
          workAccumMs = 0;
          drawnFrames = 0;

          if (avgWork > 20) {
            if (degradedStage === 0) {
              degradedStage = 1;
              if (!isPhone) {
                targetCount = DEGRADED_CHIP_COUNT;
                chips = createChips(targetCount, width, height, palette);
              }
            } else if (degradedStage === 1) {
              degradedStage = 2;
              drawFrame(0);
              rafId = 0;
              return;
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId || !motionEnabled || reducedMotion || paused || document.hidden || degradedStage >= 2) {
        return;
      }
      lastDrawnTime = performance.now();
      windowStart = lastDrawnTime;
      workAccumMs = 0;
      drawnFrames = 0;
      rafId = requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    if (shouldAnimate) {
      startLoop();
    }

    return () => {
      redrawStaticRef.current = null;
      stopLoop();
      window.clearTimeout(resizeTimer);
      window.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [palette, motionEnabled, reducedMotion, paused]);

  useEffect(() => {
    if (prevThemeRef.current === theme) return;
    prevThemeRef.current = theme;
    if (!motionEnabled || reducedMotion || paused) {
      redrawStaticRef.current?.();
    }
  }, [theme, motionEnabled, reducedMotion, paused]);

  return (
    <canvas
      ref={canvasRef}
      data-live-background="true"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
