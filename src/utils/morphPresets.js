export const MORPH_EASE = 'cubic-bezier(0.65, 0, 0.35, 1)';

export function makeHiddenSwatch(rect) {
  return {
    rect,
    borderRadius: 0,
    backgroundColor: '#EFEEEA',
    opacity: 0,
    scale: 1,
    zIndex: 1,
    showBorder: false,
    transition: 'none',
  };
}

export function buildHomeToMemorizeFrames({ viewportRect, targetCss, reducedMotion }) {
  const duration = reducedMotion ? 150 : 350;
  return {
    setup: {
      rect: viewportRect,
      borderRadius: 0,
      backgroundColor: targetCss,
      opacity: 0,
      scale: 1,
      zIndex: 2,
      showBorder: false,
      transition: 'none',
    },
    animate: {
      rect: viewportRect,
      borderRadius: 0,
      backgroundColor: targetCss,
      opacity: 1,
      scale: 1,
      zIndex: 2,
      showBorder: false,
      transition: reducedMotion ? 'opacity 150ms ease' : `opacity ${duration}ms ${MORPH_EASE}`,
    },
  };
}

export function buildMemorizeToRecreateState({ recreateRect, neutralCss, reducedMotion }) {
  if (reducedMotion) {
    return {
      rect: recreateRect,
      borderRadius: 0,
      backgroundColor: neutralCss,
      opacity: 1,
      scale: 1,
      zIndex: 2,
      showBorder: true,
      transition: 'opacity 150ms ease',
    };
  }

  return {
    rect: recreateRect,
    borderRadius: 0,
    backgroundColor: neutralCss,
    opacity: 1,
    scale: 1,
    zIndex: 2,
    showBorder: true,
    transition: [
      `top 600ms ${MORPH_EASE}`,
      `left 600ms ${MORPH_EASE}`,
      `width 600ms ${MORPH_EASE}`,
      `height 600ms ${MORPH_EASE}`,
      `border-radius 600ms ${MORPH_EASE}`,
      'background-color 250ms ease',
    ].join(', '),
  };
}

export function buildRecreateToResultSetup({ recreateRect, targetCss, guessCss }) {
  return {
    target: {
      rect: recreateRect,
      borderRadius: 0,
      backgroundColor: targetCss,
      opacity: 1,
      scale: 1,
      zIndex: 1,
      showBorder: false,
      transition: 'none',
    },
    guess: {
      rect: recreateRect,
      borderRadius: 0,
      backgroundColor: guessCss,
      opacity: 1,
      scale: 1,
      zIndex: 2,
      showBorder: false,
      transition: 'none',
    },
  };
}

export function buildRecreateToResultAnimate({
  resultTargetRect,
  resultGuessRect,
  targetCss,
  guessCss,
  reducedMotion,
}) {
  if (reducedMotion) {
    return {
      target: {
        rect: resultTargetRect,
        borderRadius: 0,
        backgroundColor: targetCss,
        opacity: 1,
        scale: 1,
        zIndex: 1,
        showBorder: false,
        transition: 'opacity 150ms ease',
      },
      guess: {
        rect: resultGuessRect,
        borderRadius: 0,
        backgroundColor: guessCss,
        opacity: 1,
        scale: 1,
        zIndex: 2,
        showBorder: false,
        transition: 'opacity 150ms ease',
      },
    };
  }

  const splitTransition = [
    `top 700ms ${MORPH_EASE}`,
    `left 700ms ${MORPH_EASE}`,
    `width 700ms ${MORPH_EASE}`,
    `height 700ms ${MORPH_EASE}`,
    `border-radius 700ms ${MORPH_EASE}`,
    'opacity 300ms ease',
  ].join(', ');

  return {
    target: {
      rect: resultTargetRect,
      borderRadius: 0,
      backgroundColor: targetCss,
      opacity: 1,
      scale: 1,
      zIndex: 1,
      showBorder: false,
      transition: splitTransition,
    },
    guess: {
      rect: resultGuessRect,
      borderRadius: 0,
      backgroundColor: guessCss,
      opacity: 1,
      scale: 1,
      zIndex: 2,
      showBorder: false,
      transition: splitTransition,
    },
  };
}

export function buildResultToNextRoundTarget({ viewportRect, newTargetCss, reducedMotion }) {
  if (reducedMotion) {
    return {
      rect: viewportRect,
      borderRadius: 0,
      backgroundColor: newTargetCss,
      opacity: 1,
      scale: 1,
      zIndex: 3,
      showBorder: false,
      transition: 'opacity 150ms ease',
    };
  }

  return {
    rect: viewportRect,
    borderRadius: 0,
    backgroundColor: newTargetCss,
    opacity: 1,
    scale: 1,
    zIndex: 3,
    showBorder: false,
    transition: [
      `top 700ms ${MORPH_EASE}`,
      `left 700ms ${MORPH_EASE}`,
      `width 700ms ${MORPH_EASE}`,
      `height 700ms ${MORPH_EASE}`,
      `border-radius 700ms ${MORPH_EASE}`,
      'background-color 220ms ease',
      'opacity 250ms ease',
    ].join(', '),
  };
}
