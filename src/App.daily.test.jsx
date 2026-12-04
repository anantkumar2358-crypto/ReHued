// @vitest-environment jsdom
import { StrictMode, act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';
import { getUtcDateString } from './utils/daily.js';
import { generateColorSet } from './utils/rng.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    get length() {
      return store.size;
    },
    key(index) {
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

describe('Daily card reproduction across 3 states', () => {
  let container;
  let root;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    const mem = createMemoryStorage();
    Object.defineProperty(window, 'localStorage', {
      value: mem,
      configurable: true,
      writable: true,
    });
    if (!window.matchMedia) {
      window.matchMedia = () => ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
      });
    }
    window.ResizeObserver = class {
      observe() {}
      disconnect() {}
    };
    window.location.hash = '';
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
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('(a) fresh storage: clicking Daily card starts Daily #N in Memorize (5s)', async () => {
    const errors = [];
    vi.spyOn(console, 'error').mockImplementation((...args) => errors.push(args));

    await act(async () => {
      root.render(
        <StrictMode>
          <App />
        </StrictMode>
      );
    });

    expect(container.querySelector('[data-live-background="true"]')).not.toBeNull();

    const dailyBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Daily #')
    );
    expect(dailyBtn).toBeTruthy();

    await act(async () => {
      dailyBtn.click();
      vi.advanceTimersByTime(200);
    });

    expect(container.textContent).toContain('Seconds to remember');
    expect(container.textContent).toContain('Daily #');
    expect(container.querySelector('[data-live-background="true"]')).toBeNull();
    expect(errors).toHaveLength(0);
  });

  it('(b) dialedgg:daily-active present on mount and when clicking Daily', async () => {
    const today = getUtcDateString();
    const colors = generateColorSet(`daily-${today}`, 5);
    localStorage.setItem(
      `dialedgg:daily:${today}`,
      JSON.stringify({
        results: [
          {
            round: 1,
            target: colors[0],
            guess: colors[0],
            deltaE: 0,
            score: 10,
          },
        ],
        totalScore: 10,
        completedAt: null,
        activeRound: 2,
      })
    );
    localStorage.setItem('dialedgg:daily-active', JSON.stringify({ date: today }));

    await act(async () => {
      root.render(
        <StrictMode>
          <App />
        </StrictMode>
      );
      vi.advanceTimersByTime(500);
    });

    // StrictMode check: should resume at round 3 (round 2 penalized with 0), NOT stay stuck or skip to round 4!
    expect(container.textContent).toContain('Seconds to remember');
    expect(container.textContent).toContain('3 / 5');
  });

  it('(c) completed dialedgg:daily:<today> opens read-only FinalScreen with countdown', async () => {
    const today = getUtcDateString();
    const colors = generateColorSet(`daily-${today}`, 5);
    const results = colors.map((target, idx) => ({
      round: idx + 1,
      target,
      guess: target,
      deltaE: 0,
      score: 9.0,
    }));

    localStorage.setItem(
      `dialedgg:daily:${today}`,
      JSON.stringify({
        results,
        totalScore: 45.0,
        completedAt: new Date().toISOString(),
        activeRound: null,
      })
    );

    await act(async () => {
      root.render(
        <StrictMode>
          <App />
        </StrictMode>
      );
    });

    const dailyBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Daily #')
    );
    expect(dailyBtn).toBeTruthy();

    await act(async () => {
      dailyBtn.click();
      vi.advanceTimersByTime(200);
    });

    expect(container.textContent).toContain('45.0');
    expect(container.textContent).toContain('Next daily in');
    expect(container.querySelector('[data-live-background="true"]')).not.toBeNull();
  });

  it('recovers cleanly from stale daily-active and corrupted daily storage without a dead button', async () => {
    const today = getUtcDateString();
    localStorage.setItem('dialedgg:daily-active', JSON.stringify({ date: '2020-01-01' }));
    localStorage.setItem(
      `dialedgg:daily:${today}`,
      JSON.stringify({
        results: [null, { round: 2 }],
        totalScore: 0,
        completedAt: '2026-01-01T00:00:00Z',
      })
    );

    const errors = [];
    vi.spyOn(console, 'error').mockImplementation((...args) => errors.push(args));

    await act(async () => {
      root.render(
        <StrictMode>
          <App />
        </StrictMode>
      );
    });

    // Stale 2020-01-01 session must be cleared and NOT auto-resume on Home
    expect(localStorage.getItem('dialedgg:daily-active')).toBeNull();
    const dailyBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Daily #')
    );
    expect(dailyBtn).toBeTruthy();

    await act(async () => {
      dailyBtn.click();
      vi.advanceTimersByTime(250);
    });

    // Corrupted completed record falls back cleanly to starting a fresh Daily Round 1
    expect(container.textContent).toContain('Seconds to remember');
    expect(container.textContent).toContain('1 / 5');
    expect(errors).toHaveLength(0);
  });

  it('clicking Daily when active session is in progress resumes cleanly from Home', async () => {
    const today = getUtcDateString();
    const colors = generateColorSet(`daily-${today}`, 5);

    await act(async () => {
      root.render(
        <StrictMode>
          <App />
        </StrictMode>
      );
    });

    // Simulate returning to Home after round 1 was saved with activeRound = 2
    localStorage.setItem(
      `dialedgg:daily:${today}`,
      JSON.stringify({
        results: [{ round: 1, target: colors[0], guess: colors[0], deltaE: 0, score: 10 }],
        totalScore: 10,
        completedAt: null,
        activeRound: 2,
      })
    );
    localStorage.setItem('dialedgg:daily-active', JSON.stringify({ date: today }));

    const dailyBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Daily #')
    );
    expect(dailyBtn).toBeTruthy();

    await act(async () => {
      dailyBtn.click();
      vi.advanceTimersByTime(250);
    });

    expect(container.textContent).toContain('Seconds to remember');
    expect(container.textContent).toContain('Daily #');
    expect(container.textContent).toContain('3 / 5');
  });
});
