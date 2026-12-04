import { useRef, useState } from 'react';
import { mapPointerToSliderValue } from '../utils/slider';

export default function VerticalSlider({
  label,
  shortLabel,
  valueText,
  displayValue,
  value,
  min = 0,
  max = 100,
  invertY = true,
  gradient,
  onChange,
}) {
  const trackRef = useRef(null);
  const draggingRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  const updateFromClientY = (clientY) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.height <= 0) return;

    const nextValue = mapPointerToSliderValue({
      clientY,
      rectTop: rect.top,
      rectHeight: rect.height,
      min,
      max,
      invertY,
    });
    onChange(nextValue);
  };

  const handlePointerDown = (e) => {
    e.preventDefault();
    draggingRef.current = true;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientY(e.clientY);
  };

  const handlePointerMove = (e) => {
    if (!draggingRef.current && !e.currentTarget.hasPointerCapture(e.pointerId)) {
      return;
    }
    updateFromClientY(e.clientY);
  };

  const handlePointerEnd = (e) => {
    draggingRef.current = false;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleKeyDown = (e) => {
    const step = e.shiftKey ? 10 : 1;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      onChange(Math.min(max, value + step));
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      onChange(Math.max(min, value - step));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onChange(min);
    } else if (e.key === 'End') {
      e.preventDefault();
      onChange(max);
    }
  };

  const rawPercent = ((value - min) / (max - min)) * 100;
  const topPercent = Math.max(
    0,
    Math.min(100, invertY ? 100 - rawPercent : rawPercent)
  );

  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="text-[length:var(--text-xs)] font-bold uppercase tracking-wider text-[var(--muted)]">
        {shortLabel || label}
      </span>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        data-slider="true"
        data-dragging={isDragging ? 'true' : 'false'}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={valueText}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={handleKeyDown}
        style={{
          background: gradient,
          touchAction: 'none',
        }}
        className="relative h-full min-h-[220px] w-11 sm:w-14 shrink-0 overflow-hidden cursor-ns-resize select-none rounded-[4px] border border-[var(--line)]"
      >
        <div
          aria-hidden="true"
          style={{
            top: `calc(4px + ${topPercent / 100} * (100% - 8px))`,
          }}
          className="pointer-events-none absolute left-1 right-1 h-[3px] -translate-y-1/2 rounded-[1px] border border-[#151515]/80 bg-[#F8F7F4]"
        />
      </div>

      <span className="text-[length:var(--text-xs)] font-medium text-[var(--ink)] tabular-nums">
        {displayValue ?? value}
      </span>
    </div>
  );
}
