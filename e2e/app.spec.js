import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  OUTPUT_DIR,
  attachErrorTrackers,
  dragSliderPastEnds,
  dragSliderToMid,
  ensureOutputDir,
  mockFirebaseNetwork,
  startMorphRectSampler,
  stopMorphRectSampler,
} from './helpers.js';

test.beforeAll(() => {
  ensureOutputDir();
});

test.describe('Rehued Phase 8 E2E', () => {
  test('Home loads in Paper & Ink themes, theme toggles cleanly, and every modal opens/closes', async ({
    page,
  }, testInfo) => {
    const tag = testInfo.project.name;
    await mockFirebaseNetwork(page);
    const { consoleErrors, pageErrors } = attachErrorTrackers(page);

    // Force Paper first
    await page.addInitScript(() => {
      localStorage.setItem('dialedgg:theme', 'paper');
    });
    await page.goto('/');
    await expect(page.getByRole('button', { name: /Rehued Home/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Solo/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Multiplayer/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Daily #/i })).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${tag}-paper-home.png`) });

    // Toggle to Ink theme & verify dark tokens + screenshot
    await page.getByRole('button', { name: /Switch to Ink dark theme/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'ink');
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${tag}-ink-home.png`) });

    if (tag === 'desktop-1280x800') {
      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.waitForTimeout(260);
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'desktop-1920x1080-ink-home.png') });
      await page.getByRole('button', { name: /Switch to Paper light theme/i }).click();
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'desktop-1920x1080-paper-home.png') });
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.waitForTimeout(260);
    } else {
      await page.getByRole('button', { name: /Switch to Paper light theme/i }).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'paper');
    }

    // 1. DifficultyModal
    await page.getByRole('button', { name: /Solo/i }).click();
    const diffDialog = page.getByRole('dialog');
    await expect(diffDialog.locator('#solo-difficulty-title')).toHaveText('Solo difficulty');
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${tag}-modal-difficulty.png`) });
    await page.getByRole('button', { name: 'Close difficulty picker' }).click();
    await expect(diffDialog).toHaveCount(0);

    // 2. HighScoresModal
    await page.getByRole('button', { name: /High Scores/i }).click();
    const scoresDialog = page.getByRole('dialog');
    await expect(scoresDialog.locator('#high-scores-title')).toHaveText('High Scores');
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${tag}-modal-highscores.png`) });
    await page.getByRole('button', { name: 'Close High Scores' }).click();
    await expect(scoresDialog).toHaveCount(0);

    // 3. NameModal (via Multiplayer when no player name stored)
    await page.evaluate(() => localStorage.removeItem('dialedgg:player-name'));
    await page.getByRole('button', { name: /Multiplayer/i }).click();
    const nameDialog = page.getByRole('dialog');
    await expect(nameDialog.locator('#pick-name-title')).toHaveText('Pick a name');
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${tag}-modal-name.png`) });
    await page.getByRole('button', { name: 'Close name prompt' }).click();
    await expect(nameDialog).toHaveCount(0);

    // 4. MultiplayerModal (with name stored)
    await page.evaluate(() => localStorage.setItem('dialedgg:player-name', 'E2ETester'));
    await page.getByRole('button', { name: /Multiplayer/i }).click();
    const mpDialog = page.getByRole('dialog');
    await expect(mpDialog.locator('#multiplayer-modal-title')).toHaveText('Multiplayer');
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${tag}-modal-multiplayer.png`) });
    await page.getByRole('button', { name: 'Close multiplayer modal' }).click();
    await expect(mpDialog).toHaveCount(0);

    // 5. InfoModal (footer Scoring link)
    await page.getByRole('link', { name: 'Scoring', exact: true }).click();
    const infoDialog = page.getByRole('dialog');
    await expect(infoDialog.locator('#info-modal-title')).toHaveText('Scoring');
    await expect(infoDialog.getByText(/perceptual color difference \(CIEDE2000\)/i)).toBeVisible();
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${tag}-modal-info.png`) });
    await page.getByRole('button', { name: 'Close information dialog' }).click();
    await expect(infoDialog).toHaveCount(0);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Solo 5 rounds, slider extremes, morph multi-frame transitions, stacked Result, and Paper/Ink screenshots', async ({
    page,
  }, testInfo) => {
    const tag = testInfo.project.name;
    await mockFirebaseNetwork(page);
    const { consoleErrors, pageErrors } = attachErrorTrackers(page);

    await page.addInitScript(() => {
      localStorage.setItem('dialedgg:theme', 'paper');
    });
    await page.goto('/');
    await expect(page.locator('[data-live-background="true"]')).toHaveCount(1);
    await page.getByRole('button', { name: /Solo/i }).click();

    // Home -> Memorize transition
    await startMorphRectSampler(page, 'target');
    await page.getByRole('dialog').getByRole('button', { name: /Hard/i }).click();
    await expect(page.getByText('Seconds to remember')).toBeVisible();
    await expect(page.locator('[data-live-background="true"]')).toHaveCount(0);
    await page.waitForTimeout(450);
    const homeToMem = await stopMorphRectSampler(page);
    expect(homeToMem.distinctStates.length).toBeGreaterThanOrEqual(2);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${tag}-memorize.png`) });

    // Memorize -> Recreate morph (Live background must stay unmounted)
    await startMorphRectSampler(page, 'target');
    await expect(page.getByRole('button', { name: 'Submit' })).toBeVisible({ timeout: 8000 });
    await expect(page.locator('[data-live-background="true"]')).toHaveCount(0);
    await page.waitForTimeout(700);
    const memToRec = await stopMorphRectSampler(page);
    expect(memToRec.distinctVisible.length).toBeGreaterThanOrEqual(2);

    // Drag each slider far past ends & assert exact H/S/B extremes + aria-valuetext
    const hueSlider = page.getByRole('slider', { name: 'Hue' });
    const satSlider = page.getByRole('slider', { name: 'Saturation' });
    const briSlider = page.getByRole('slider', { name: 'Brightness' });

    await dragSliderPastEnds(page, 'Hue', 'top');
    await expect(hueSlider).toHaveAttribute('aria-valuenow', '0');
    await expect(hueSlider).toHaveAttribute('aria-valuetext', 'hue 0 degrees');
    await dragSliderPastEnds(page, 'Hue', 'bottom');
    await expect(hueSlider).toHaveAttribute('aria-valuenow', '360');

    await dragSliderPastEnds(page, 'Saturation', 'top');
    await expect(satSlider).toHaveAttribute('aria-valuenow', '100');
    await dragSliderPastEnds(page, 'Brightness', 'top');
    await expect(briSlider).toHaveAttribute('aria-valuenow', '100');
    await dragSliderPastEnds(page, 'Hue', 'top');
    await expect(page.getByText('H0 S100 B100')).toBeVisible();

    await dragSliderPastEnds(page, 'Saturation', 'bottom');
    await expect(satSlider).toHaveAttribute('aria-valuenow', '0');
    await dragSliderPastEnds(page, 'Brightness', 'bottom');
    await expect(briSlider).toHaveAttribute('aria-valuenow', '0');
    await expect(page.getByText('H360 S0 B0').or(page.getByText('H0 S0 B0'))).toBeVisible();

    await dragSliderToMid(page, 'Hue', 0.35);
    await dragSliderToMid(page, 'Saturation', 0.35);
    await dragSliderToMid(page, 'Brightness', 0.35);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${tag}-recreate.png`) });

    // Round 1 Recreate -> Result morph + stacked fields verification
    await startMorphRectSampler(page, 'guess');
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByText('Your guess')).toBeVisible();
    await expect(page.getByText('Original')).toBeVisible();
    await expect(page.getByText('hue', { exact: true }).locator('visible=true')).toBeVisible();
    await expect(page.getByText(/perceptual difference/)).toHaveCount(0);
    await expect(page.locator('[data-live-background="true"]')).toHaveCount(0);
    await page.waitForTimeout(800);
    const recToRes = await stopMorphRectSampler(page);
    expect(recToRes.distinctVisible.length).toBeGreaterThanOrEqual(2);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${tag}-paper-result.png`) });

    // Toggle Ink theme on Result and capture Ink Result screenshot
    await page.getByRole('button', { name: /Switch to Ink dark theme/i }).click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${tag}-ink-result.png`) });

    // Rounds 2..5
    for (let r = 2; r <= 5; r += 1) {
      const nextBtn = page.getByRole('button', { name: 'Next round' }).locator('visible=true');
      if (r === 2) {
        await startMorphRectSampler(page, 'target');
        await nextBtn.click();
        await expect(page.getByText('Seconds to remember')).toBeVisible();
        await page.waitForTimeout(800);
        const resToMem = await stopMorphRectSampler(page);
        expect(resToMem.distinctVisible.length).toBeGreaterThanOrEqual(2);
      } else {
        await nextBtn.click();
      }

      await expect(page.getByRole('button', { name: 'Submit' })).toBeVisible({ timeout: 8000 });
      await page.waitForTimeout(680);
      await page.getByRole('button', { name: 'Submit' }).click();
      await expect(page.getByText(`Round ${r}/5`)).toBeVisible();
    }

    await page.getByRole('button', { name: 'See results' }).locator('visible=true').click();
    await expect(page.locator('[data-grade-stamp]')).toBeVisible();
    await expect(page.locator('[data-live-background="true"]')).toHaveCount(1);
    await expect(page.getByText('/ 50')).toBeVisible();
    await page.waitForTimeout(320);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${tag}-ink-final.png`) });

    if (tag === 'desktop-1280x800') {
      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.waitForTimeout(240);
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'desktop-1920x1080-ink-final.png') });
      await page.getByRole('button', { name: /Switch to Paper light theme/i }).click();
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(OUTPUT_DIR, 'desktop-1920x1080-paper-final.png') });
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.waitForTimeout(240);
    } else {
      await page.getByRole('button', { name: /Switch to Paper light theme/i }).click();
      await page.waitForTimeout(150);
    }
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${tag}-paper-final.png`) });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Daily card: fresh start, mid-game reload forfeits round (0), and finished read-only final', async ({
    page,
  }, testInfo) => {
    const tag = testInfo.project.name;
    await mockFirebaseNetwork(page);
    const { consoleErrors, pageErrors } = attachErrorTrackers(page);

    await page.goto('/');
    await page.evaluate(() => localStorage.clear());

    await page.getByRole('button', { name: /Daily #/i }).click();
    await expect(page.getByText('Seconds to remember')).toBeVisible();
    await expect(page.getByText(/Daily #\d+ • 1 \/ 5/)).toBeVisible();

    await page.reload();
    await expect(page.getByText('Seconds to remember')).toBeVisible();
    await expect(page.getByText(/Daily #\d+ • 2 \/ 5/)).toBeVisible();

    const todayRecord = await page.evaluate(() => {
      const today = new Date().toISOString().slice(0, 10);
      return JSON.parse(localStorage.getItem(`dialedgg:daily:${today}`));
    });
    expect(todayRecord.results).toHaveLength(1);
    expect(todayRecord.results[0].score).toBe(0);

    await expect(page.getByRole('button', { name: 'Submit' })).toBeVisible({ timeout: 9000 });
    await page.waitForTimeout(680);
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByText(/Round 2\/5/)).toBeVisible();

    await page.evaluate(() => {
      const today = new Date().toISOString().slice(0, 10);
      const fake = {
        results: [1, 2, 3, 4, 5].map((round) => ({
          round,
          target: { h: 120, s: 70, b: 70 },
          guess: { h: 120, s: 70, b: 70 },
          deltaE: 0,
          score: 10,
        })),
        totalScore: 50,
        completedAt: new Date().toISOString(),
        activeRound: null,
        scoringVersion: 2,
      };
      localStorage.removeItem('dialedgg:daily-active');
      localStorage.setItem(`dialedgg:daily:${today}`, JSON.stringify(fake));
    });

    await page.goto('/');
    await page.getByRole('button', { name: /Daily #/i }).click();
    await expect(page.getByRole('button', { name: 'Home' })).toBeVisible();
    await expect(page.getByText(/Next daily in \d{2}:\d{2}:\d{2}/)).toBeVisible();
    await expect(page.locator('[data-grade-stamp="S"]')).toBeVisible();
    await expect(page.getByText('50.0', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play again' })).toBeHidden();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUTPUT_DIR, `${tag}-daily-final.png`) });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('CustomCursor follows dot, lags ring, hides on touch, and holds 60fps across modals', async ({
    page,
  }, testInfo) => {
    await mockFirebaseNetwork(page);
    await page.goto('/');

    if (testInfo.project.name === 'mobile-390x844') {
      await page.touchscreen.tap(195, 300);
      await expect(page.locator('[data-custom-cursor]')).toHaveCount(0);
      const hasClass = await page.evaluate(() =>
        document.documentElement.classList.contains('has-custom-cursor')
      );
      expect(hasClass).toBe(false);
      return;
    }

    await page.locator('[data-custom-cursor="ring"]').waitFor({ state: 'attached' });
    await page.mouse.move(300, 300);
    await expect(page.locator('html')).toHaveClass(/has-custom-cursor/);
    await page.waitForTimeout(250);

    await page.mouse.move(900, 500);
    await page.waitForTimeout(24);
    const afterJump = await page.evaluate(() => {
      const dot = document.querySelector('[data-custom-cursor-inner="dot"]').getBoundingClientRect();
      const ring = document.querySelector('[data-custom-cursor-inner="ring"]').getBoundingClientRect();
      return {
        dotX: dot.left + dot.width / 2,
        dotY: dot.top + dot.height / 2,
        ringX: ring.left + ring.width / 2,
        ringY: ring.top + ring.height / 2,
      };
    });
    expect(Math.hypot(afterJump.dotX - 900, afterJump.dotY - 500)).toBeLessThan(8);
    expect(Math.hypot(afterJump.ringX - 900, afterJump.ringY - 500)).toBeGreaterThan(20);

    const timings = [];
    const sampleWithModal = async (label, openAction, closeAction) => {
      if (openAction) await openAction();
      await page.waitForTimeout(180);
      await page.evaluate(() => {
        window.__frames = [];
        window.__last = performance.now();
        window.__run = true;
        const loop = (now) => {
          window.__frames.push(now - window.__last);
          window.__last = now;
          if (window.__run) requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
      });

      for (let i = 0; i < 36; i += 1) {
        await page.mouse.move(
          400 + Math.round(Math.sin(i * 0.3) * 200),
          300 + Math.round(Math.cos(i * 0.2) * 140)
        );
        await page.waitForTimeout(14);
      }

      const stat = await page.evaluate(() => {
        window.__run = false;
        const arr = (window.__frames || []).slice(1).sort((a, b) => a - b);
        const n = arr.length || 1;
        return {
          frames: arr.length,
          median: Number((arr[Math.floor(n * 0.5)] || 0).toFixed(2)),
          p95: Number((arr[Math.min(n - 1, Math.floor(n * 0.95))] || 0).toFixed(2)),
          max: Number((arr[n - 1] || 0).toFixed(2)),
        };
      });
      timings.push({ label, ...stat });
      expect(stat.median).toBeLessThanOrEqual(18.0);
      if (closeAction) await closeAction();
    };

    await sampleWithModal('live-bg-on');
    await page.getByRole('button', { name: /Motion: on/i }).click();
    await expect(page.getByRole('button', { name: /Motion: off/i })).toBeVisible();
    await sampleWithModal('live-bg-off');
    await page.getByRole('button', { name: /Motion: off/i }).click();
    await sampleWithModal(
      'DifficultyModal',
      () => page.getByRole('button', { name: /Solo/i }).click(),
      () => page.getByRole('button', { name: 'Close difficulty picker' }).click()
    );
    await sampleWithModal(
      'HighScoresModal',
      () => page.getByRole('button', { name: /High Scores/i }).click(),
      () => page.getByRole('button', { name: 'Close High Scores' }).click()
    );

    fs.writeFileSync(
      path.join(OUTPUT_DIR, 'cursor-frame-times.json'),
      JSON.stringify(timings, null, 2)
    );
  });

  test('Cursor shape integrity across all interactive/pressed/slider states & pixel text contrast over live canvas', async ({
    page,
  }, testInfo) => {
    await mockFirebaseNetwork(page);
    await page.goto('/');

    // 1. Contrast check over live canvas in both Paper and Ink themes
    const checkContrastForTheme = async (themeName) => {
      const report = await page.evaluate(() => {
        const parseRgba = (str) => {
          const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
          if (!m) return null;
          return {
            r: Number(m[1]),
            g: Number(m[2]),
            b: Number(m[3]),
            a: m[4] === undefined ? 1 : Number(m[4]),
          };
        };
        const compositeOver = (fg, bg) => {
          const a = fg.a;
          return {
            r: Math.round(fg.r * a + bg.r * (1 - a)),
            g: Math.round(fg.g * a + bg.g * (1 - a)),
            b: Math.round(fg.b * a + bg.b * (1 - a)),
            a: 1,
          };
        };
        const lum = ({ r, g, b }) => {
          const toLin = (c) => {
            const s = c / 255;
            return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
          };
          return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
        };
        const ratio = (c1, c2) => {
          const l1 = lum(c1);
          const l2 = lum(c2);
          return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        };

        const bodyBg = parseRgba(getComputedStyle(document.body).backgroundColor) || {
          r: 239,
          g: 238,
          b: 234,
          a: 1,
        };
        const canvas = document.querySelector('[data-live-background="true"]');
        const ctx = canvas ? canvas.getContext('2d') : null;
        const dpr = canvas ? canvas.width / Math.max(1, window.innerWidth) : 1;

        const nodes = Array.from(
          document.querySelectorAll('h1, h2, p, a, button, span')
        ).filter((el) => {
          const text = (el.textContent || '').trim();
          if (!text || el.children.length > 0) return false;
          const r = el.getBoundingClientRect();
          return r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < window.innerHeight;
        });

        let minRatio = 99;
        let worstSample = null;

        for (const el of nodes) {
          const rect = el.getBoundingClientRect();
          const cx = Math.min(window.innerWidth - 2, Math.max(1, Math.round(rect.left + rect.width / 2)));
          const cy = Math.min(window.innerHeight - 2, Math.max(1, Math.round(rect.top + rect.height / 2)));

          let base = { ...bodyBg, a: 1 };
          if (ctx) {
            const px = ctx.getImageData(Math.round(cx * dpr), Math.round(cy * dpr), 1, 1).data;
            base = compositeOver({ r: px[0], g: px[1], b: px[2], a: px[3] / 255 }, bodyBg);
          }

          // Gather opaque/translucent element ancestors from root down to el
          const chain = [];
          let cur = el;
          while (cur && cur !== document.documentElement) {
            chain.unshift(cur);
            cur = cur.parentElement;
          }
          let effectiveBg = base;
          for (const node of chain) {
            const bg = parseRgba(getComputedStyle(node).backgroundColor);
            if (bg && bg.a > 0) {
              effectiveBg = compositeOver(bg, effectiveBg);
            }
          }

          const fg = parseRgba(getComputedStyle(el).color);
          if (!fg) continue;
          const c = ratio(fg, effectiveBg);
          if (c < minRatio) {
            minRatio = c;
            worstSample = { text: el.textContent.trim().slice(0, 40), ratio: Number(c.toFixed(2)) };
          }
        }
        return { theme: document.documentElement.dataset.theme, checked: nodes.length, minRatio: Number(minRatio.toFixed(2)), worstSample };
      });
      expect(report.minRatio).toBeGreaterThanOrEqual(4.5);
      return report;
    };

    const paperContrast = await checkContrastForTheme('paper');
    await page.getByRole('button', { name: /Switch to Ink dark theme/i }).click();
    await page.waitForTimeout(160);
    const inkContrast = await checkContrastForTheme('ink');
    fs.writeFileSync(
      path.join(OUTPUT_DIR, `${testInfo.project.name}-contrast-report.json`),
      JSON.stringify({ paperContrast, inkContrast }, null, 2)
    );

    if (testInfo.project.name !== 'desktop-1280x800') return;

    await page.getByRole('button', { name: /Switch to Paper light theme/i }).click();
    const readShapes = async () => {
      await page.waitForTimeout(210);
      return page.evaluate(() => {
        const dot = document.querySelector('[data-custom-cursor-inner="dot"]').getBoundingClientRect();
        const ringEl = document.querySelector('[data-custom-cursor-inner="ring"]');
        const ring = ringEl.getBoundingClientRect();
        const ds = getComputedStyle(document.querySelector('[data-custom-cursor-inner="dot"]'));
        const rs = getComputedStyle(ringEl);
        return {
          dotW: Math.round(dot.width),
          dotH: Math.round(dot.height),
          dotRadius: ds.borderRadius,
          ringW: Math.round(ring.width),
          ringH: Math.round(ring.height),
          ringRadius: rs.borderRadius,
        };
      });
    };

    const assertCircle = (s, expectedSize) => {
      expect(s.dotW).toBe(8);
      expect(s.dotH).toBe(8);
      expect(s.dotRadius).toBe('9999px');
      expect(s.ringW).toBe(expectedSize);
      expect(s.ringH).toBe(expectedSize);
      expect(s.ringW).toBe(s.ringH);
      expect(s.ringRadius).toBe('9999px');
    };

    const hoverLoc = async (loc) => {
      const b = await loc.boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 3 });
    };

    // Neutral default (36x36 circle)
    await page.mouse.move(24, 240);
    assertCircle(await readShapes(), 36);

    // Logo, button, card, link (56x56 circle)
    await hoverLoc(page.getByRole('button', { name: /Rehued Home/i }));
    assertCircle(await readShapes(), 56);
    await hoverLoc(page.getByRole('button', { name: /High Scores/i }));
    assertCircle(await readShapes(), 56);
    await hoverLoc(page.getByRole('button', { name: /Daily #/i }));
    assertCircle(await readShapes(), 56);
    await hoverLoc(page.getByRole('link', { name: 'How to Play' }));
    assertCircle(await readShapes(), 56);

    // Pressed on neutral (28x28 circle)
    await page.mouse.move(24, 240);
    await page.mouse.down();
    assertCircle(await readShapes(), 28);
    await page.mouse.up();

    // Slider pill (radius 999px, width < height)
    await page.getByRole('button', { name: /Solo/i }).click();
    await page.getByRole('dialog').getByRole('button', { name: /Hard/i }).click();
    await expect(page.getByRole('slider', { name: 'Hue' })).toBeVisible({ timeout: 8000 });
    await hoverLoc(page.getByRole('slider', { name: 'Hue' }));
    const sliderShape = await readShapes();
    expect(sliderShape.ringW).toBeLessThan(sliderShape.ringH);
    expect(sliderShape.ringRadius).toBe('999px');
  });

  test('Responsive widths (360, 390, 768, 1280, 1920, landscape) have zero horizontal overflow & offline plays cleanly', async ({
    page,
    context,
  }, testInfo) => {
    const tag = testInfo.project.name;
    await mockFirebaseNetwork(page);
    const { consoleErrors, pageErrors } = attachErrorTrackers(page);

    for (const [w, h] of [
      [360, 740],
      [390, 844],
      [844, 390],
      [768, 1024],
      [1280, 800],
      [1920, 1080],
    ]) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow).toBe(false);
    }

    await page.setViewportSize(
      tag === 'mobile-390x844' ? { width: 390, height: 844 } : { width: 1280, height: 800 }
    );
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await context.setOffline(true);

    await page.getByRole('button', { name: /Solo/i }).click();
    await page.getByRole('dialog').getByRole('button', { name: /Hard/i }).click();
    await expect(page.getByText('Seconds to remember')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Submit' })).toBeVisible({ timeout: 8000 });
    await page.waitForTimeout(680);
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByText('Your guess')).toBeVisible();

    const unexpectedConsoleErrors = consoleErrors.filter(
      (msg) => !msg.includes('ERR_INTERNET_DISCONNECTED')
    );
    expect(unexpectedConsoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
