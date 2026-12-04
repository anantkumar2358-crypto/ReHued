import { forwardRef } from 'react';

const MorphSwatch = forwardRef(function MorphSwatch({ name, state, disableTransitions }, ref) {
  const {
    rect,
    borderRadius = 0,
    backgroundColor,
    opacity,
    scale = 1,
    zIndex = 1,
    transition = 'none',
    showBorder = false,
  } = state;

  return (
    <div
      ref={ref}
      data-morph-swatch={name}
      aria-hidden="true"
      style={{
        position: 'absolute',
        top: `${rect.top}px`,
        left: `${rect.left}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        borderRadius: `${borderRadius}px`,
        backgroundColor,
        opacity,
        transform: `scale(${scale})`,
        transformOrigin: 'center center',
        zIndex,
        border: showBorder ? '1px solid var(--line)' : '0px solid transparent',
        transition: disableTransitions ? 'none' : transition,
        willChange: 'top, left, width, height, border-radius, background-color, opacity, transform',
      }}
    />
  );
});

export default function MorphStage({
  targetSwatch,
  guessSwatch,
  targetRef,
  guessRef,
  disableTransitions = false,
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
    >
      <MorphSwatch
        ref={targetRef}
        name="target"
        state={targetSwatch}
        disableTransitions={disableTransitions}
      />
      <MorphSwatch
        ref={guessRef}
        name="guess"
        state={guessSwatch}
        disableTransitions={disableTransitions}
      />
    </div>
  );
}
