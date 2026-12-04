import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';

const LERP_FACTOR = 0.18;

const MODE_DIMENSIONS = {
  default: { width: 36, height: 36, radius: '9999px', bg: 'transparent' },
  interactive: { width: 56, height: 56, radius: '9999px', bg: 'transparent' },
  slider: { width: 16, height: 44, radius: '999px', bg: 'transparent' },
  'dragging-slider': { width: 14, height: 48, radius: '999px', bg: 'transparent' },
  pressed: { width: 28, height: 28, radius: '9999px', bg: 'transparent' },
};

export default function CustomCursor({ modalOpen = false }) {
  const reducedMotion = useReducedMotion();
  const [enabled, setEnabled] = useState(false);

  const dotRef = useRef(null);
  const dotInnerRef = useRef(null);
  const ringRef = useRef(null);
  const ringInnerRef = useRef(null);

  const targetPosRef = useRef({ x: -100, y: -100 });
  const ringPosRef = useRef({ x: -100, y: -100 });
  const hasActivatedRef = useRef(false);
  const visibleRef = useRef(false);
  const modeRef = useRef('default');
  const modalOpenRef = useRef(modalOpen);
  const isPressedRef = useRef(false);
  const isDraggingSliderRef = useRef(false);
  const latestEventTargetRef = useRef(null);
  const lastCheckedTargetRef = useRef(null);
  const pendingHitTestRef = useRef(false);
  const pendingElementFromPointRef = useRef(false);
  const lastUpCoordsRef = useRef({ x: -100, y: -100 });

  useEffect(() => {
    modalOpenRef.current = modalOpen;
    if (dotRef.current) {
      dotRef.current.style.mixBlendMode = 'normal';
    }
    if (ringRef.current) {
      ringRef.current.style.mixBlendMode = 'normal';
    }
  }, [modalOpen, enabled]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const syncMedia = () => {
      const ok = mq.matches;
      setEnabled(ok);
      if (!ok) {
        hasActivatedRef.current = false;
        visibleRef.current = false;
        document.documentElement.classList.remove('has-custom-cursor');
      }
    };

    syncMedia();
    mq.addEventListener('change', syncMedia);
    return () => {
      mq.removeEventListener('change', syncMedia);
      document.documentElement.classList.remove('has-custom-cursor');
    };
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;

    const applyVisibility = (nextVisible, nextMode = modeRef.current) => {
      const isDragging = nextMode === 'dragging-slider';
      if (dotRef.current) {
        dotRef.current.style.opacity = nextVisible && !isDragging ? '1' : '0';
      }
      if (ringRef.current) {
        ringRef.current.style.opacity = nextVisible ? '1' : '0';
      }
      visibleRef.current = nextVisible;
    };

    const applyMode = (nextMode) => {
      if (nextMode === modeRef.current) return;
      modeRef.current = nextMode;

      const dims = MODE_DIMENSIONS[nextMode] || MODE_DIMENSIONS.default;
      if (ringInnerRef.current) {
        ringInnerRef.current.style.width = `${dims.width}px`;
        ringInnerRef.current.style.height = `${dims.height}px`;
        ringInnerRef.current.style.borderRadius = dims.radius;
        ringInnerRef.current.style.backgroundColor = dims.bg;
      }
      if (dotRef.current) {
        const hideDot = nextMode === 'dragging-slider' || !visibleRef.current;
        dotRef.current.style.opacity = hideDot ? '0' : '1';
      }
    };

    const resolveMode = (target) => {
      if (isDraggingSliderRef.current) return 'dragging-slider';
      const el = target instanceof Element ? target : null;
      if (el?.closest('[data-slider="true"], [role="slider"]')) {
        return 'slider';
      }
      if (isPressedRef.current) return 'pressed';
      if (el?.closest('button, a, [role="button"], input[type="range"]')) {
        return 'interactive';
      }
      return 'default';
    };

    const onPointerMove = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
        return;
      }

      if (!hasActivatedRef.current) {
        hasActivatedRef.current = true;
        document.documentElement.classList.add('has-custom-cursor');
        ringPosRef.current = { x: e.clientX, y: e.clientY };
      }

      targetPosRef.current.x = e.clientX;
      targetPosRef.current.y = e.clientY;
      latestEventTargetRef.current = e.target;
      pendingHitTestRef.current = true;

      if (!visibleRef.current) {
        applyVisibility(true);
      }
    };

    const onPointerDown = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
        return;
      }
      isPressedRef.current = true;
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest('[data-slider="true"], [role="slider"]')) {
        isDraggingSliderRef.current = true;
      }
      targetPosRef.current.x = e.clientX;
      targetPosRef.current.y = e.clientY;
      latestEventTargetRef.current = e.target;
      lastCheckedTargetRef.current = null;
      pendingHitTestRef.current = true;
    };

    const onPointerUp = (e) => {
      isPressedRef.current = false;
      isDraggingSliderRef.current = false;
      lastUpCoordsRef.current = { x: e.clientX, y: e.clientY };
      lastCheckedTargetRef.current = null;
      pendingElementFromPointRef.current = true;
      pendingHitTestRef.current = true;
    };

    const onMouseLeave = () => {
      applyVisibility(false);
    };

    const onWindowBlur = () => {
      isPressedRef.current = false;
      isDraggingSliderRef.current = false;
      applyVisibility(false);
    };

    document.addEventListener('pointermove', onPointerMove, { capture: true, passive: true });
    document.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
    document.addEventListener('pointerup', onPointerUp, { capture: true, passive: true });
    document.addEventListener('pointercancel', onPointerUp, { capture: true, passive: true });
    document.documentElement.addEventListener('mouseleave', onMouseLeave);
    window.addEventListener('blur', onWindowBlur);

    let rafId = 0;
    const renderLoop = () => {
      if (pendingHitTestRef.current) {
        pendingHitTestRef.current = false;
        let hitTarget = latestEventTargetRef.current;
        if (pendingElementFromPointRef.current) {
          pendingElementFromPointRef.current = false;
          if (typeof document.elementFromPoint === 'function') {
            hitTarget = document.elementFromPoint(
              lastUpCoordsRef.current.x,
              lastUpCoordsRef.current.y
            );
            latestEventTargetRef.current = hitTarget;
          }
        }
        if (hitTarget !== lastCheckedTargetRef.current || isDraggingSliderRef.current || isPressedRef.current) {
          lastCheckedTargetRef.current = hitTarget;
          applyMode(resolveMode(hitTarget));
        }
      }

      const tx = targetPosRef.current.x;
      const ty = targetPosRef.current.y;

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      }

      if (reducedMotion) {
        ringPosRef.current.x = tx;
        ringPosRef.current.y = ty;
      } else {
        ringPosRef.current.x += (tx - ringPosRef.current.x) * LERP_FACTOR;
        ringPosRef.current.y += (ty - ringPosRef.current.y) * LERP_FACTOR;
      }

      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringPosRef.current.x}px, ${ringPosRef.current.y}px, 0)`;
      }

      rafId = requestAnimationFrame(renderLoop);
    };

    rafId = requestAnimationFrame(renderLoop);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('pointermove', onPointerMove, { capture: true });
      document.removeEventListener('pointerdown', onPointerDown, { capture: true });
      document.removeEventListener('pointerup', onPointerUp, { capture: true });
      document.removeEventListener('pointercancel', onPointerUp, { capture: true });
      document.documentElement.removeEventListener('mouseleave', onMouseLeave);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [enabled, reducedMotion]);

  if (!enabled) return null;

  return (
    <>
      {/* 8px ink dot centered inside isolated 24x24 compositor layer (no blend-mode lag) */}
      <div
        ref={dotRef}
        data-custom-cursor="dot"
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: '-12px',
          left: '-12px',
          width: '24px',
          height: '24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          pointerEvents: 'none',
          willChange: 'transform',
          contain: 'layout paint',
          mixBlendMode: 'normal',
          opacity: 0,
          transform: 'translate3d(-100px, -100px, 0)',
          transition: reducedMotion ? 'none' : 'opacity 120ms ease',
        }}
      >
        <div
          ref={dotInnerRef}
          data-custom-cursor-inner="dot"
          style={{
            width: '8px',
            height: '8px',
            borderRadius: '9999px',
            boxSizing: 'border-box',
            flexShrink: 0,
            transform: 'none',
            backgroundColor: 'var(--ink)',
            boxShadow: '0 0 0 1px var(--surface)',
          }}
        />
      </div>

      {/* Lerp-smoothed ring / slider pill centered inside isolated 72x72 compositor layer */}
      <div
        ref={ringRef}
        data-custom-cursor="ring"
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: '-36px',
          left: '-36px',
          width: '72px',
          height: '72px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          pointerEvents: 'none',
          willChange: 'transform',
          contain: 'layout paint',
          mixBlendMode: 'normal',
          opacity: 0,
          transform: 'translate3d(-100px, -100px, 0)',
          transition: reducedMotion ? 'none' : 'opacity 150ms ease',
        }}
      >
        <div
          ref={ringInnerRef}
          data-custom-cursor-inner="ring"
          style={{
            width: '36px',
            height: '36px',
            borderRadius: '9999px',
            boxSizing: 'border-box',
            flexShrink: 0,
            transform: 'none',
            border: '1.5px solid var(--ink)',
            boxShadow: '0 0 0 1px var(--surface), inset 0 0 0 1px var(--surface)',
            backgroundColor: 'transparent',
            transition: reducedMotion
              ? 'none'
              : 'width 150ms cubic-bezier(0.65, 0, 0.35, 1), height 150ms cubic-bezier(0.65, 0, 0.35, 1)',
          }}
        />
      </div>
    </>
  );
}
