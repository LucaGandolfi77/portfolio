// Metres in the café's local frame. Walk down the centre aisle before
// turning towards the street side of a table, clear of the occupied seats.
const ease = (t: number) => {
  const u = Math.min(1, Math.max(t, 0));
  return u * u * (3 - 2 * u);
};
export const roundTime = 15;
export function serviceAt(t: number, x: number, z: number) {
  const reach = z + 0.852;
  // Offset the return lane so the server never waits on the interaction point.
  const lane = 0.71;
  const sign = Math.sign(x - lane);
  const across = Math.abs(x - lane);
  const distance = reach + across;
  const returning = t > 8;
  const progress = returning ? 1 - ease((t - 8) / 5) : ease(t / 5);
  const s = distance * progress;
  const bend = ease((s - reach + 0.38) / 0.76);
  const turn = ease((progress - 0.92) / 0.08);
  const angle = sign * (bend * Math.PI * 0.5 + turn * Math.PI * 0.5);
  return {
    x: lane + sign * Math.max(0, s - reach),
    z: Math.min(s, reach),
    yaw: returning ? Math.PI + angle - sign * Math.PI * turn - Math.PI * ease((t - 13) / 1.5) : angle,
    stride: (returning ? -s : s) * 3.65,
    walking: Math.min(1, progress * 10, (1 - progress) * 10),
    serve: ease((t - 5.3) / 1.2),
    fade: ease((t - 12.8) / 1.6)
  };
}
export function activityAt(t: number) {
  const phase = t % 11;
  const sip = ease((phase - 1) / 1.25) - ease((phase - 3.1) / 1.22);
  return {
    sip,
    turnPage: ease((phase - 6) / 0.48) - ease((phase - 6.55) / 0.54),
    talk: ease((phase - 4.4) / 0.6) - ease((phase - 8.8) / 0.6)
  };
}
