import fs from 'node:fs';
import path from 'node:path';

export const OUTPUT_DIR = path.resolve(process.cwd(), 'e2e-output');

export function ensureOutputDir() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

export async function mockFirebaseNetwork(page) {
  await page.route('**/*googleapis.com/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({}),
    });
  });
  await page.route('**/*firebaseio.com/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({}),
    });
  });
  await page.route('**/*firebaseapp.com/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({}),
    });
  });
}

export function attachErrorTrackers(page) {
  const consoleErrors = [];
  const pageErrors = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  return { consoleErrors, pageErrors };
}

export async function startMorphRectSampler(page, swatchName = 'target') {
  await page.evaluate((name) => {
    window.__morphSampling = true;
    window.__morphRects = [];
    const step = () => {
      const el = document.querySelector(`[data-morph-swatch="${name}"]`);
      if (el) {
        const r = el.getBoundingClientRect();
        const op = parseFloat(getComputedStyle(el).opacity || '0');
        window.__morphRects.push({
          t: performance.now(),
          x: Math.round(r.left * 10) / 10,
          y: Math.round(r.top * 10) / 10,
          w: Math.round(r.width * 10) / 10,
          h: Math.round(r.height * 10) / 10,
          op: Math.round(op * 100) / 100,
        });
      }
      if (window.__morphSampling) {
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  }, swatchName);
}

export async function stopMorphRectSampler(page) {
  return page.evaluate(() => {
    window.__morphSampling = false;
    const samples = window.__morphRects || [];
    const seenRects = new Set();
    const seenStates = new Set();
    const distinctVisible = [];
    const distinctStates = [];
    for (const s of samples) {
      if (s.op <= 0.02 || s.w <= 0 || s.h <= 0) continue;
      const rectKey = `${s.x},${s.y},${s.w},${s.h}`;
      if (!seenRects.has(rectKey)) {
        seenRects.add(rectKey);
        distinctVisible.push(s);
      }
      const stateKey = `${rectKey}:${s.op}`;
      if (!seenStates.has(stateKey)) {
        seenStates.add(stateKey);
        distinctStates.push(s);
      }
    }
    return { totalFrames: samples.length, distinctVisible, distinctStates };
  });
}

export async function dragSliderPastEnds(page, label, edge) {
  const slider = page.getByRole('slider', { name: label });
  const box = await slider.boundingBox();
  if (!box) throw new Error(`Missing bounding box for slider ${label}`);

  const cx = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  const targetY = edge === 'top' ? box.y - 120 : box.y + box.height + 120;

  await page.mouse.move(cx, startY);
  await page.mouse.down();
  await page.mouse.move(cx, targetY, { steps: 10 });
  await page.mouse.up();
}

export async function dragSliderToMid(page, label, fraction = 0.4) {
  const slider = page.getByRole('slider', { name: label });
  const box = await slider.boundingBox();
  if (!box) throw new Error(`Missing bounding box for slider ${label}`);

  const cx = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  const targetY = box.y + box.height * fraction;

  await page.mouse.move(cx, startY);
  await page.mouse.down();
  await page.mouse.move(cx, targetY, { steps: 6 });
  await page.mouse.up();
}
