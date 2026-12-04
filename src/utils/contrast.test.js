import { describe, expect, it } from 'vitest';
import { hsbToRgb } from './color.js';
import { getContrastRatio, getContrastTextColor, getContrastTokens } from './contrast.js';

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

describe('contrast helper & design tokens', () => {
  it('picks #000000 or #FFFFFF with WCAG contrast >= 4.5:1 across full HSB grid', () => {
    for (let h = 0; h < 360; h += 30) {
      for (let s = 0; s <= 100; s += 25) {
        for (let b = 0; b <= 100; b += 25) {
          const hsb = { h, s, b };
          const fg = getContrastTextColor(hsb);
          expect(['#000000', '#FFFFFF']).toContain(fg);
          const ratio = getContrastRatio(hsbToRgb(hsb), hexToRgb(fg));
          expect(ratio).toBeGreaterThanOrEqual(4.5);
        }
      }
    }

    expect(getContrastTokens({ h: 60, s: 100, b: 100 }).text).toBe('#000000');
    expect(getContrastTokens({ h: 240, s: 100, b: 30 }).text).toBe('#FFFFFF');
  });

  it('guarantees >= 4.5:1 contrast across all Paper, Ink, and Accent design tokens', () => {
    const paperPairs = [
      ['#151515', '#EFEEEA'],
      ['#151515', '#F8F7F4'],
      ['#6B6A66', '#EFEEEA'],
      ['#6B6A66', '#F8F7F4'],
    ];
    const inkPairs = [
      ['#EDECE8', '#111110'],
      ['#EDECE8', '#1A1A18'],
      ['#8E8C86', '#111110'],
      ['#8E8C86', '#1A1A18'],
    ];
    const accentPair = ['#111110', '#C6F432'];

    for (const [fg, bg] of [...paperPairs, ...inkPairs, accentPair]) {
      expect(getContrastRatio(hexToRgb(fg), hexToRgb(bg))).toBeGreaterThanOrEqual(4.5);
    }
  });
});
