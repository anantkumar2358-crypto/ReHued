import { useRef } from 'react';

export default function GradeStamp({
  grade,
  animate = true,
  reducedMotion = false,
  size = 'md',
}) {
  const shouldAnimateRef = useRef(animate && !reducedMotion);
  const sizeClass =
    size === 'lg'
      ? 'px-5 py-2.5 text-4xl sm:text-5xl'
      : 'px-3.5 py-1.5 text-2xl sm:text-3xl';

  return (
    <div
      data-grade-stamp={grade}
      aria-label={`Grade ${grade}`}
      className={`rehued-stamp inline-flex shrink-0 flex-col items-center justify-center rounded-[4px] border-2 border-[var(--ink)] bg-[var(--surface)] select-none ${
        shouldAnimateRef.current ? 'rehued-stamp-in' : ''
      } ${sizeClass}`}
    >
      <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--muted)]">
        Grade
      </span>
      <span className="font-display font-extrabold leading-none tracking-tight text-[var(--ink)]">
        {grade}
      </span>
    </div>
  );
}
