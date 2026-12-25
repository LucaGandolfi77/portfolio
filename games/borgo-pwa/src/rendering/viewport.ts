/**
 * PerspectiveCamera.fov is vertical, so on a tall phone screen the horizontal
 * view shrinks to a slit. Below this aspect we widen the whole frustum through
 * camera.zoom (it divides tan(fov/2)), so every fov the game sets elsewhere
 * (rides, photo zoom, speed boost) keeps working on top of it.
 */
export const MIN_VIEW_ASPECT = 0.72;

export function portraitZoom(aspect: number): number {
  if (!(aspect > 0) || aspect >= MIN_VIEW_ASPECT) return 1;
  return Math.max(0.55, aspect / MIN_VIEW_ASPECT);
}
