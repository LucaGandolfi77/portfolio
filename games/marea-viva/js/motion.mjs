const SPEEDS = [1.5, 1, .53, .26];
const preference = matchMedia('(prefers-reduced-motion: reduce)');
export const speedName = i => ['Cinematica','Normale','Rapida','Turbo'][i];
export const reducedMotion = () => preference.matches;

// One clock per spin. Skipping finishes every pending operation before the next spin.
export function motionClock() {
  let speed = 1, skipped = false;
  const pending = new Set();
  const instant = () => skipped || reducedMotion() || document.hidden;
  function skip() {
    skipped = true;
    for (const finish of [...pending]) finish();
  }
  preference.addEventListener?.('change', () => { if (preference.matches) skip(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) skip(); });
  function tween(ms, render) {
    if (instant()) { render(1); return Promise.resolve(); }
    return new Promise(resolve => {
      const start = performance.now();
      let frame;
      const finish = () => {
        pending.delete(finish);
        cancelAnimationFrame(frame);
        render(1);
        resolve();
      };
      pending.add(finish);
      function tick(now) {
        const t = Math.max(0, now-start) / (ms*SPEEDS[speed]);
        if (t >= 1 || instant()) return finish();
        render(t);
        frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    });
  }
  async function play(node, frames, ms, delay = 0) {
    if (instant() || !node.animate) return;
    const animation = node.animate(frames, {
      duration:ms*SPEEDS[speed], delay:delay*SPEEDS[speed], fill:'both'
    });
    const finish = () => animation.finish();
    pending.add(finish);
    try { await animation.finished; }
    catch { /* detached animation */ }
    finally { pending.delete(finish); animation.cancel(); }
  }
  return {
    begin(index=1) { speed=index; skipped=false; },
    instant, skip, play, tween, wait:ms=>tween(ms,()=>{})
  };
}
