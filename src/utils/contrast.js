import { hsbToRgb } from './color.js';

function srgbChannelToLinear(c255) {
  const s = Math.max(0, Math.min(255, c255)) / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function getRelativeLuminance([r, g, b]) {
  return (
    0.2126 * srgbChannelToLinear(r) +
    0.7152 * srgbChannelToLinear(g) +
    0.0722 * srgbChannelToLinear(b)
  );
}

export function getContrastRatio(rgbA, rgbB) {
  const lumA = getRelativeLuminance(rgbA);
  const lumB = getRelativeLuminance(rgbB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Picks #000000 or #FFFFFF by computed WCAG contrast ratio against an HSB swatch
 * so text contrast is always >= 4.5:1 across all colors.
 */
export function getContrastTextColor(hsb) {
  const rgb = hsbToRgb(hsb || { h: 0, s: 0, b: 0 });
  const blackRatio = getContrastRatio(rgb, [0, 0, 0]);
  const whiteRatio = getContrastRatio(rgb, [255, 255, 255]);
  return blackRatio >= whiteRatio ? '#000000' : '#FFFFFF';
}

export function getContrastTokens(hsb) {
  const fg = getContrastTextColor(hsb);
  const isLightText = fg === '#FFFFFF';
  return {
    text: fg,
    isLightText,
    muted: isLightText ? 'rgba(255, 255, 255, 0.84)' : 'rgba(0, 0, 0, 0.74)',
    hairline: isLightText ? 'rgba(255, 255, 255, 0.30)' : 'rgba(0, 0, 0, 0.24)',
    subtleSurface: isLightText ? 'rgba(0, 0, 0, 0.38)' : 'rgba(255, 255, 255, 0.42)',
  };
}
