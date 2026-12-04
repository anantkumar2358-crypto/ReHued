import { useCallback, useLayoutEffect, useRef } from 'react';

export function rectFromElement(el) {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return {
    top: r.top,
    left: r.left,
    width: r.width,
    height: r.height,
  };
}

export function getViewportRect() {
  if (typeof window === 'undefined') {
    return { top: 0, left: 0, width: 390, height: 844 };
  }
  return {
    top: 0,
    left: 0,
    width: window.innerWidth,
    height: window.innerHeight,
  };
}

/**
 * Measures a DOM slot element via getBoundingClientRect on mount and keeps it synced
 * via ResizeObserver and window resize/orientationchange (marking live resize frames).
 */
export function useMorphSlot(slotKey, onMeasure) {
  const ref = useRef(null);
  const onMeasureRef = useRef(onMeasure);
  onMeasureRef.current = onMeasure;
  const didMeasureOnMountRef = useRef(false);

  const measure = useCallback((isResize = false) => {
    const rect = rectFromElement(ref.current);
    if (rect && rect.width > 0 && rect.height > 0) {
      if (!isResize) didMeasureOnMountRef.current = true;
      onMeasureRef.current?.(slotKey, rect, isResize);
    }
  }, [slotKey]);

  useLayoutEffect(() => {
    didMeasureOnMountRef.current = false;
    measure(false);

    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') {
      const onResize = () => measure(true);
      window.addEventListener('resize', onResize);
      window.addEventListener('orientationchange', onResize);
      return () => {
        window.removeEventListener('resize', onResize);
        window.removeEventListener('orientationchange', onResize);
      };
    }

    let firstObservation = true;
    const observer = new ResizeObserver(() => {
      if (firstObservation) {
        firstObservation = false;
        if (!didMeasureOnMountRef.current) {
          measure(false);
        }
        return;
      }
      measure(true);
    });
    observer.observe(el);

    const onResize = () => measure(true);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [measure]);

  return ref;
}
