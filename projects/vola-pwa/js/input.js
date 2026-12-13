/* DOM input: keyboard and a one-finger drag stick on the game area (plus a hold-to-dive button). Feeds the pure Controller. */
import { keysToTargets, stickToTargets } from './core/control.js';

export function bindInput({ area, diveBtn, stickEl, controller, getOpts, onPause, isPlaying }) {
  const keys = new Set(), kt = { climb: 0, yaw: 0, roll: 0, dive: false }, st = { climb: 0, yaw: 0, roll: 0, dive: false };
  let pid = null, ox = 0, oy = 0, dx = 0, dy = 0, diveHeld = false, diveKey = false;
  const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight']);

  const pushKeys = () => { const n = keysToTargets(keys, getOpts(), kt); controller.setKeys(kt, n > 0); };
  const reach = () => Math.max(70, Math.min(area.clientWidth, area.clientHeight) * 0.2);
  const pushStick = () => { stickToTargets(dx, dy, reach(), diveHeld, getOpts(), st); controller.setStick(st, pid !== null || diveHeld); };

  addEventListener('keydown', (e) => {
    if (e.repeat && e.code !== 'Space') { if (GAME_KEYS.has(e.code) && isPlaying()) e.preventDefault(); return; }
    if (e.code === 'Escape' || e.code === 'KeyP') { onPause(); return; }
    if (!GAME_KEYS.has(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (isPlaying()) e.preventDefault();
    keys.add(e.code); pushKeys();
  });
  addEventListener('keyup', (e) => { keys.delete(e.code); pushKeys(); });
  addEventListener('blur', () => { keys.clear(); pushKeys(); release(); });

  function release() {
    pid = null; dx = dy = 0; diveHeld = false; if (stickEl) stickEl.classList.remove('on'); diveBtn && diveBtn.classList.remove('held'); pushStick();
  }

  area.addEventListener('pointerdown', (e) => {
    if (pid !== null || e.target.closest('button, a, input, label') || !isPlaying()) return;
    pid = e.pointerId; ox = e.clientX; oy = e.clientY; dx = dy = 0;
    try { area.setPointerCapture(pid); } catch (err) { /* not capturable */ }
    if (stickEl) { const r = area.getBoundingClientRect(); stickEl.style.left = (ox - r.left) + 'px'; stickEl.style.top = (oy - r.top) + 'px'; stickEl.classList.add('on'); stickEl.firstElementChild.style.transform = 'translate(0,0)'; }
    pushStick();
  });
  area.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid) return;
    dx = e.clientX - ox; dy = e.clientY - oy;
    const R = reach(), m = Math.hypot(dx, dy), k = m > R ? R / m : 1;
    if (stickEl) stickEl.firstElementChild.style.transform = `translate(${(dx * k).toFixed(1)}px, ${(dy * k).toFixed(1)}px)`;
    pushStick();
  });
  const up = (e) => { if (e.pointerId === pid) { pid = null; dx = dy = 0; if (stickEl) stickEl.classList.remove('on'); pushStick(); } };
  area.addEventListener('pointerup', up); area.addEventListener('pointercancel', up);

  if (diveBtn) {
    const on = (e) => { e.preventDefault(); diveHeld = true; diveBtn.classList.add('held'); try { diveBtn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } pushStick(); };
    const off = () => { diveHeld = false; diveBtn.classList.remove('held'); pushStick(); };
    diveBtn.addEventListener('pointerdown', on); diveBtn.addEventListener('pointerup', off); diveBtn.addEventListener('pointercancel', off); diveBtn.addEventListener('lostpointercapture', off);
    diveBtn.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  return { release, clear: () => { keys.clear(); pushKeys(); release(); } };
}
