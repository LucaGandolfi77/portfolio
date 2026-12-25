/** Roll of the phone as the rider sees it, in degrees: right side down is positive. Works upright, lying flat and in both landscapes. */
export function tiltOf(beta, gamma, angle) {
  const r = Math.PI / 180, b = beta * r, g = gamma * r, a = angle * r, ux = -Math.cos(b) * Math.sin(g), uy = Math.sin(b), v = ux * Math.cos(a) - uy * Math.sin(a);
  return -Math.asin(Math.max(-1, Math.min(1, v))) / r;
}
