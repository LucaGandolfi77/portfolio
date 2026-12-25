// Tiny spring animator. Springs write transform, opacity or any custom setter,
// and run inside the glass frame loop so glass and text move together.

const live = new Set();
let reduced = false;
export function setReduced(v) { reduced = v; }
export function isReduced() { return reduced; }

/**
 * Animate numbers with a spring: spring({x:20,o:0}, {x:0,o:1}, v => ..., opts).
 * Returns a promise that resolves when it settles (or is replaced).
 */
export function spring(from, to, apply, { stiffness = 260, damping = 24, delay = 0, key = null } = {}) {
  if (key) for (const s of live) if (s.key === key) { live.delete(s); s.done(); }
  return new Promise((done) => {
    const cur = { ...from }, vel = {};
    for (const k in to) vel[k] = 0;
    if (reduced) { apply(to); done(); return; }
    apply(cur);
    live.add({ cur, vel, to, apply, stiffness, damping, delay, key, done });
  });
}
export function springsActive() { return live.size > 0; }
export function stepSprings(dt) {
  for (const s of live) {
    if (s.delay > 0) { s.delay -= dt; continue; }
    let rest = true;
    const steps = Math.ceil(dt / 0.008), h = dt / steps;
    for (const k in s.to) {
      for (let i = 0; i < steps; i++) {
        s.vel[k] += (-s.stiffness * (s.cur[k] - s.to[k]) - s.damping * s.vel[k]) * h;
        s.cur[k] += s.vel[k] * h;
      }
      const eps = k === 'o' || k === 's' ? 0.002 : 0.2;
      if (Math.abs(s.cur[k] - s.to[k]) > eps || Math.abs(s.vel[k]) > eps * 10) rest = false;
    }
    if (rest) { live.delete(s); s.apply(s.to); s.done(); } else s.apply(s.cur);
  }
}
/** Spring an element's transform and opacity; the glass reads _o for its own fade. */
export function springEl(el, from, to, opts = {}) {
  return spring(from, to, (v) => {
    const x = v.x ?? 0, y = v.y ?? 0, s = v.s ?? 1;
    el.style.transform = x || y || s !== 1 ? `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${Math.max(0, s).toFixed(4)})` : '';
    if (v.o != null) { const o = Math.max(0, Math.min(1, v.o)); el._o = o; el.style.opacity = o === 1 ? '' : o.toFixed(3); }
  }, { key: el, ...opts });
}
