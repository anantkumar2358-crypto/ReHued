import { describe, expect, it } from 'vitest';
import {
  buildHomeToMemorizeFrames,
  buildMemorizeToRecreateState,
  buildRecreateToResultAnimate,
  buildRecreateToResultSetup,
  buildResultToNextRoundTarget,
} from './morphPresets.js';

describe('morphPresets', () => {
  const viewport = { top: 0, left: 0, width: 1280, height: 800 };
  const recreateRect = { top: 80, left: 260, width: 700, height: 600 };
  const resTarget = { top: 180, left: 300, width: 220, height: 220 };
  const resGuess = { top: 180, left: 560, width: 220, height: 220 };

  it('uses ~600ms geometry and 250ms color shift for Memorize -> Recreate', () => {
    const state = buildMemorizeToRecreateState({
      recreateRect,
      neutralCss: 'rgb(64, 128, 128)',
      reducedMotion: false,
    });
    expect(state.borderRadius).toBe(0);
    expect(state.transition).toContain('600ms');
    expect(state.transition).toContain('250ms');
  });

  it('starts Target directly under Guess at recreateRect before splitting in Result', () => {
    const setup = buildRecreateToResultSetup({
      recreateRect,
      targetCss: 'rgb(200, 40, 80)',
      guessCss: 'rgb(180, 50, 90)',
    });
    expect(setup.target.rect).toEqual(recreateRect);
    expect(setup.guess.rect).toEqual(recreateRect);
    expect(setup.target.zIndex).toBeLessThan(setup.guess.zIndex);

    const animate = buildRecreateToResultAnimate({
      resultTargetRect: resTarget,
      resultGuessRect: resGuess,
      targetCss: 'rgb(200, 40, 80)',
      guessCss: 'rgb(180, 50, 90)',
      reducedMotion: false,
    });
    expect(animate.target.rect).toEqual(resTarget);
    expect(animate.guess.rect).toEqual(resGuess);
    expect(animate.target.transition).toContain('700ms');
  });

  it('expands Target to full viewport while morphing to new target color on Next round', () => {
    const next = buildResultToNextRoundTarget({
      viewportRect: viewport,
      newTargetCss: 'rgb(30, 210, 140)',
      reducedMotion: false,
    });
    expect(next.rect).toEqual(viewport);
    expect(next.borderRadius).toBe(0);
    expect(next.transition).toContain('700ms');
    expect(next.transition).toContain('background-color 220ms ease');
  });

  it('falls back to 150ms opacity crossfade only under prefers-reduced-motion', () => {
    const homeMem = buildHomeToMemorizeFrames({
      viewportRect: viewport,
      targetCss: 'rgb(10, 20, 30)',
      reducedMotion: true,
    });
    expect(homeMem.animate.transition).toBe('opacity 150ms ease');

    const memRec = buildMemorizeToRecreateState({
      recreateRect,
      neutralCss: 'rgb(64, 128, 128)',
      reducedMotion: true,
    });
    expect(memRec.transition).toBe('opacity 150ms ease');
  });
});
