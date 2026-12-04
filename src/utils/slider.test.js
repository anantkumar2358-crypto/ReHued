import { describe, expect, it } from 'vitest';
import { mapPointerToSliderValue } from './slider.js';

describe('mapPointerToSliderValue', () => {
  const rect = { rectTop: 100, rectHeight: 400 }; // spans y = 100..500, mid = 300

  it('snaps to exact extremes at both ends and within the 16px end snap zone (inverted S/B)', () => {
    expect(mapPointerToSliderValue({ ...rect, clientY: 100, min: 0, max: 100, invertY: true })).toBe(100);
    expect(mapPointerToSliderValue({ ...rect, clientY: 115, min: 0, max: 100, invertY: true })).toBe(100);
    expect(mapPointerToSliderValue({ ...rect, clientY: 116, min: 0, max: 100, invertY: true })).toBe(100);

    expect(mapPointerToSliderValue({ ...rect, clientY: 484, min: 0, max: 100, invertY: true })).toBe(0);
    expect(mapPointerToSliderValue({ ...rect, clientY: 495, min: 0, max: 100, invertY: true })).toBe(0);
    expect(mapPointerToSliderValue({ ...rect, clientY: 500, min: 0, max: 100, invertY: true })).toBe(0);
  });

  it('snaps to exact extremes beyond both ends (pointer capture outside track)', () => {
    expect(mapPointerToSliderValue({ ...rect, clientY: -200, min: 0, max: 100, invertY: true })).toBe(100);
    expect(mapPointerToSliderValue({ ...rect, clientY: 850, min: 0, max: 100, invertY: true })).toBe(0);

    // Non-inverted Hue slider (top=0, bottom=360)
    expect(mapPointerToSliderValue({ ...rect, clientY: 20, min: 0, max: 360, invertY: false })).toBe(0);
    expect(mapPointerToSliderValue({ ...rect, clientY: 700, min: 0, max: 360, invertY: false })).toBe(360);
  });

  it('maps the exact middle of the track to the midpoint value', () => {
    expect(mapPointerToSliderValue({ ...rect, clientY: 300, min: 0, max: 100, invertY: true })).toBe(50);
    expect(mapPointerToSliderValue({ ...rect, clientY: 300, min: 0, max: 360, invertY: false })).toBe(180);
  });
});
