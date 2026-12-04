// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CustomCursor from './CustomCursor.jsx';

describe('CustomCursor', () => {
  let container;
  let root;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    document.documentElement.classList.remove('has-custom-cursor');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root.unmount();
      });
      root = null;
    }
    container?.remove();
    vi.restoreAllMocks();
  });

  it('does not mount or hide native cursor on touch / coarse pointer devices', async () => {
    window.matchMedia = () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    });

    await act(async () => {
      root.render(<CustomCursor modalOpen={false} />);
    });

    expect(container.querySelector('[aria-hidden="true"]')).toBeNull();
    expect(document.documentElement.classList.contains('has-custom-cursor')).toBe(false);
  });

  it('updates compositor layers via refs and drops mix-blend-mode when modalOpen is true', async () => {
    window.matchMedia = (q) => ({
      matches: q.includes('(hover: hover)'),
      addEventListener() {},
      removeEventListener() {},
    });

    const rafCallbacks = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

    await act(async () => {
      root.render(<CustomCursor modalOpen={false} />);
    });

    const layers = container.querySelectorAll('[aria-hidden="true"]');
    expect(layers).toHaveLength(2);
    expect(layers[0].style.mixBlendMode).toBe('normal');
    expect(layers[0].style.willChange).toBe('transform');
    expect(layers[0].style.contain).toBe('layout paint');

    // Move pointer (zero React setState needed)
    document.dispatchEvent(
      new MouseEvent('pointermove', { clientX: 120, clientY: 240, bubbles: true })
    );
    expect(document.documentElement.classList.contains('has-custom-cursor')).toBe(true);
    expect(layers[0].style.opacity).toBe('1');

    // Run rAF tick
    const latestRaf = rafCallbacks[rafCallbacks.length - 1];
    latestRaf(16);
    expect(layers[0].style.transform).toBe('translate3d(120px, 240px, 0)');

    // Open modal -> mix-blend-mode stays normal + zIndex 9999
    await act(async () => {
      root.render(<CustomCursor modalOpen />);
    });
    expect(layers[0].style.mixBlendMode).toBe('normal');
    expect(layers[1].style.mixBlendMode).toBe('normal');
    expect(layers[0].style.zIndex).toBe('9999');

    // Unmount -> restores native cursor
    await act(async () => {
      root.unmount();
      root = null;
    });
    expect(document.documentElement.classList.contains('has-custom-cursor')).toBe(false);
  });

  it('keeps isolated circle/pill border-radius and 1:1 aspect ratio across default, hover, pressed, and slider states', async () => {
    window.matchMedia = (q) => ({
      matches: q.includes('(hover: hover)'),
      addEventListener() {},
      removeEventListener() {},
    });

    const rafCallbacks = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

    const host = document.createElement('div');
    const btn = document.createElement('button');
    const slider = document.createElement('div');
    slider.setAttribute('role', 'slider');
    host.append(btn, slider);
    document.body.appendChild(host);

    await act(async () => {
      root.render(<CustomCursor modalOpen={false} />);
    });

    const dotInner = container.querySelector('[data-custom-cursor-inner="dot"]');
    const ringInner = container.querySelector('[data-custom-cursor-inner="ring"]');
    const tickRaf = () => {
      const latest = rafCallbacks[rafCallbacks.length - 1];
      if (latest) latest(16);
    };

    // Dot isolated circle
    expect(dotInner.style.width).toBe('8px');
    expect(dotInner.style.height).toBe('8px');
    expect(dotInner.style.borderRadius).toBe('9999px');

    // Default circle (36x36)
    expect(ringInner.style.width).toBe('36px');
    expect(ringInner.style.height).toBe('36px');
    expect(ringInner.style.borderRadius).toBe('9999px');

    // Hover interactive -> circle (56x56)
    btn.dispatchEvent(new MouseEvent('pointermove', { clientX: 50, clientY: 50, bubbles: true }));
    tickRaf();
    expect(ringInner.style.width).toBe('56px');
    expect(ringInner.style.height).toBe('56px');
    expect(ringInner.style.borderRadius).toBe('9999px');

    // Pressed -> circle (28x28)
    btn.dispatchEvent(new MouseEvent('pointerdown', { clientX: 50, clientY: 50, bubbles: true }));
    tickRaf();
    expect(ringInner.style.width).toBe('28px');
    expect(ringInner.style.height).toBe('28px');
    expect(ringInner.style.borderRadius).toBe('9999px');
    document.dispatchEvent(new MouseEvent('pointerup', { clientX: 50, clientY: 50, bubbles: true }));
    tickRaf();

    // Slider -> vertical pill (radius 999px, width < height)
    slider.dispatchEvent(new MouseEvent('pointermove', { clientX: 80, clientY: 80, bubbles: true }));
    tickRaf();
    expect(ringInner.style.width).toBe('16px');
    expect(ringInner.style.height).toBe('44px');
    expect(ringInner.style.borderRadius).toBe('999px');

    host.remove();
  });
});
