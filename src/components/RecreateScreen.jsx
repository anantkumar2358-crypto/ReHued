import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { useMountTransition } from '../hooks/useMountTransition';
import { useMorphSlot } from '../hooks/useMorphSlot';
import { formatHsb, hsbToCss } from '../utils/color';
import { getContrastTextColor } from '../utils/contrast';
import VerticalSlider from './VerticalSlider';

const HUE_GRADIENT =
  'linear-gradient(to bottom, #ff0000 0%, #ffff00 16.67%, #00ff00 33.33%, #00ffff 50%, #0000ff 66.67%, #ff00ff 83.33%, #ff0000 100%)';

export default function RecreateScreen({
  guessColor,
  onChangeGuess,
  onSubmit,
  onSlotMeasure,
  isExiting = false,
  isSubmitting = false,
  reducedMotion = false,
}) {
  const entered = useMountTransition(true);
  const guessSlotRef = useMorphSlot('recreateGuess', onSlotMeasure);
  const visible = entered && !isExiting;
  const onSubmitRef = useRef(onSubmit);
  onSubmitRef.current = onSubmit;

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Enter' || isSubmitting || isExiting) return;
      const tag = e.target?.tagName;
      if (tag === 'BUTTON' || tag === 'A' || tag === 'INPUT') return;
      e.preventDefault();
      onSubmitRef.current?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSubmitting, isExiting]);

  const satGradient = `linear-gradient(to bottom, ${hsbToCss({
    h: guessColor.h,
    s: 100,
    b: 100,
  })} 0%, #808080 100%)`;

  const brightGradient = `linear-gradient(to bottom, ${hsbToCss({
    h: guessColor.h,
    s: guessColor.s,
    b: 100,
  })} 0%, #000000 100%)`;

  const updateChannel = (channel, value) => {
    onChangeGuess((prev) => ({
      ...prev,
      [channel]: value,
    }));
  };

  const itemStyle = (delayMs) => {
    const duration = isExiting || reducedMotion ? 150 : 240;
    const delay = isExiting || reducedMotion ? 0 : delayMs;
    return {
      transition: `opacity ${duration}ms cubic-bezier(0.65, 0, 0.35, 1) ${delay}ms`,
    };
  };

  const swatchText = getContrastTextColor(guessColor);

  return (
    <main className="relative z-20 mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 pt-4 pb-5 sm:gap-5 sm:px-6 sm:pt-5 sm:pb-6">
      <div className="flex min-h-[320px] flex-1 items-stretch gap-3 sm:gap-6">
        {/* Left: three 4px vertical channel sliders with labels, live values, 44px+ hit width */}
        <div
          aria-label="Color sliders"
          style={itemStyle(100)}
          className={`flex items-stretch gap-2 sm:gap-3 ${
            visible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <VerticalSlider
            label="Hue"
            shortLabel="H"
            value={guessColor.h}
            displayValue={`${Math.round(guessColor.h)}°`}
            valueText={`hue ${Math.round(guessColor.h)} degrees`}
            min={0}
            max={360}
            invertY={false}
            gradient={HUE_GRADIENT}
            onChange={(val) => updateChannel('h', val)}
          />
          <VerticalSlider
            label="Saturation"
            shortLabel="S"
            value={guessColor.s}
            displayValue={`${Math.round(guessColor.s)}%`}
            valueText={`saturation ${Math.round(guessColor.s)} percent`}
            min={0}
            max={100}
            invertY={true}
            gradient={satGradient}
            onChange={(val) => updateChannel('s', val)}
          />
          <VerticalSlider
            label="Brightness"
            shortLabel="B"
            value={guessColor.b}
            displayValue={`${Math.round(guessColor.b)}%`}
            valueText={`brightness ${Math.round(guessColor.b)} percent`}
            min={0}
            max={100}
            invertY={true}
            gradient={brightGradient}
            onChange={(val) => updateChannel('b', val)}
          />
        </div>

        {/* Right: flat 0px-radius live guess color field */}
        <div
          ref={guessSlotRef}
          data-morph-slot="recreate-guess"
          className="relative flex-1 self-stretch"
        >
          <div
            style={{
              color: swatchText,
              transition: `opacity ${isExiting ? 150 : 200}ms cubic-bezier(0.65, 0, 0.35, 1) ${
                isExiting || reducedMotion ? 0 : 180
              }ms`,
            }}
            className={`pointer-events-none absolute top-3 left-3 flex flex-col gap-0.5 text-[length:var(--text-xs)] uppercase tracking-wider sm:top-4 sm:left-4 ${
              visible ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <span className="font-semibold">Your mix</span>
            <span className="tabular-nums">{formatHsb(guessColor)}</span>
          </div>
        </div>
      </div>

      {/* Bottom action row */}
      <div
        style={itemStyle(160)}
        className={`flex items-center justify-between border-t border-[var(--line)] pt-3 ${
          visible ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <span className="text-[length:var(--text-xs)] text-[var(--muted)]">
          Arrow keys adjust 1 · Shift+Arrow 10 · Enter submits
        </span>
        <button
          type="button"
          disabled={isSubmitting || isExiting}
          onClick={onSubmit}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[4px] border border-[var(--ink)] bg-[var(--accent)] px-6 py-2.5 text-[length:var(--text-xs)] font-bold text-[var(--accent-ink)] transition-all duration-100 hover:opacity-90 active:translate-y-[1px] disabled:opacity-45 cursor-pointer"
        >
          <Check className="h-4 w-4" strokeWidth={1.5} />
          <span>Submit</span>
        </button>
      </div>
    </main>
  );
}
