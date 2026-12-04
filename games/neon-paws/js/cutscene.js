/* A tiny cutscene runner. shots: [{t, pos:[x,y,z], look:[x,y,z], fov}] sorted by t; events: [{t, id}]. Pure. */
export const smooth = (u) => u * u * (3 - 2 * u);
const lerp = (a, b, u) => a + (b - a) * u, lerp3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];

export function sampleShot(shots, t) {
  if (!shots.length) return null;
  if (t <= shots[0].t) return { pos: shots[0].pos, look: shots[0].look, fov: shots[0].fov };
  for (let i = 1; i < shots.length; i++) {
    if (t <= shots[i].t) { const a = shots[i - 1], b = shots[i], u = smooth((t - a.t) / (b.t - a.t)); return { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov, b.fov, u) }; }
  }
  const z = shots[shots.length - 1]; return { pos: z.pos, look: z.look, fov: z.fov };
}
export const eventsBetween = (events, t0, t1) => events.filter((e) => e.t >= t0 && e.t < t1).map((e) => e.id);

export function createCutscene({ shots, events, duration }) {
  const s = { t: 0, done: false, skipped: false, fired: new Set() };
  const fire = (ids) => { const out = []; for (const id of ids) if (!s.fired.has(id)) { s.fired.add(id); out.push(id); } return out; };
  s.update = (dt) => {
    if (s.done) return { cam: sampleShot(shots, duration), fired: [], done: true };
    const t0 = s.t; s.t += dt; let fired = fire(eventsBetween(events, t0, s.t));
    if (s.t >= duration) { s.done = true; fired = fired.concat(fire(events.filter((e) => e.t >= t0).map((e) => e.id))); }
    return { cam: sampleShot(shots, s.t), fired, done: s.done };
  };
  /** Jump to the end: every event that has not fired yet fires now, in order. */
  s.skip = () => { s.skipped = true; const left = fire(events.filter((e) => !s.fired.has(e.id)).sort((a, b) => a.t - b.t).map((e) => e.id)); s.done = true; s.t = duration; return { cam: sampleShot(shots, duration), fired: left, done: true }; };
  return s;
}
