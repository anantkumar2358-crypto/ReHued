export const SLIDER_SNAP_PX = 16;

/**
 * Maps a pointer Y coordinate against a vertical slider track rect to a value in [min, max].
 * Any pointer within snapPx (16px) of either end, or beyond the track, snaps to the exact extreme.
 */
export function mapPointerToSliderValue({
  clientY,
  rectTop,
  rectHeight,
  min = 0,
  max = 100,
  invertY = true,
  snapPx = SLIDER_SNAP_PX,
}) {
  if (rectHeight <= 0) return min;

  const effectiveSnap = Math.min(snapPx, rectHeight / 3);
  const startY = rectTop + effectiveSnap;
  const endY = rectTop + rectHeight - effectiveSnap;
  const activeHeight = endY - startY;

  let rawRatio;
  if (clientY <= startY || activeHeight <= 0) {
    rawRatio = 0;
  } else if (clientY >= endY) {
    rawRatio = 1;
  } else {
    rawRatio = (clientY - startY) / activeHeight;
  }

  const normalized = invertY ? 1 - rawRatio : rawRatio;
  return Math.round(min + normalized * (max - min));
}
