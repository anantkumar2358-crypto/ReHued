// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LiveSwatchBackground from './LiveSwatchBackground.jsx';

describe('LiveSwatchBackground', () => {
  let container;
  let root;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    if (root) {
      act(() => root.unmount());
      root = null;
    }
    container?.remove();
    vi.restoreAllMocks();
  });

  function mockCanvas2d() {
    const calls = { clearRect: 0, fillRect: 0, fillText: 0, setTransform: [] };
    const ctx = {
      clearRect: () => {
        calls.clearRect += 1;
      },
      fillRect: () => {
        calls.fillRect += 1;
      },
      strokeRect: () => {},
      fillText: () => {
        calls.fillText += 1;
      },
      save: () => {},
      restore: () => {},
      translate: () => {},
      rotate: () => {},
      setTransform: (...args) => calls.setTransform.push(args),
      font: '',
      textBaseline: '',
      globalAlpha: 1,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx);
    return calls;
  }

  it('caps DPR at 2 and renders one static frame without starting rAF when reducedMotion is true', async () => {
    const calls = mockCanvas2d();
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);
    Object.defineProperty(window, 'devicePixelRatio', { value: 3, configurable: true });
    Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });

    await act(async () => {
      root.render(<LiveSwatchBackground theme="paper" motionEnabled reducedMotion paused={false} />);
    });

    const canvas = container.querySelector('[data-live-background="true"]');
    expect(canvas).not.toBeNull();
    expect(canvas.getAttribute('aria-hidden')).toBe('true');
    expect(canvas.width).toBe(2560); // 1280 * capped DPR 2
    expect(calls.fillText).toBe(30); // desktop chip count = 30
    expect(rafSpy).not.toHaveBeenCalled();
  });

  it('uses ~12 chips on mobile widths and stops rAF when paused or motionEnabled is false', async () => {
    const calls = mockCanvas2d();
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 42);
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true });
    Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 844, configurable: true });

    await act(async () => {
      root.render(<LiveSwatchBackground theme="ink" motionEnabled reducedMotion={false} paused={false} />);
    });

    expect(calls.fillText).toBe(12);
    expect(rafSpy).toHaveBeenCalled();

    await act(async () => {
      root.render(<LiveSwatchBackground theme="ink" motionEnabled reducedMotion={false} paused />);
    });
    expect(cancelSpy).toHaveBeenCalled();
  });
});
