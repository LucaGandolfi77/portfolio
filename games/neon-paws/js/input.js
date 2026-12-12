/* Input: virtual joystick (touch), keyboard + mouse drag, gamepad. read() returns one frame of intent.
   Stick is screen-space (x right, y down); the caller turns it into a world direction with camRelative(). */
import { DEFAULT, actionOf } from './keymap.js';
export function createInput({ pad, knob, look, jumpBtn, meowBtn, pauseBtn, actBtn, uvBtn, purrBtn }) {
  const s = { sx: 0, sy: 0, run: false, jump: false, meow: false, pause: false, act: false, uv: false, purr: false, lookX: 0, lookY: 0, keys: new Set(), map: DEFAULT, hold: false, moved: false, latched: false, stickId: null, lookId: null, origin: null, last: null, kbd: false };
  const R = 48; // joystick radius in css px
  const showKnob = (dx, dy) => { if (knob) knob.style.transform = `translate(${dx}px,${dy}px)`; };

  pad?.addEventListener('pointerdown', (e) => {
    if (s.stickId !== null) return;
    s.latched = false; s.sx = s.sy = 0;
    s.stickId = e.pointerId; s.origin = { x: e.clientX, y: e.clientY }; s.moved = false; pad.setPointerCapture?.(e.pointerId); e.preventDefault();
  });
  pad?.addEventListener('pointermove', (e) => {
    if (e.pointerId !== s.stickId) return;
    let dx = e.clientX - s.origin.x, dy = e.clientY - s.origin.y; const len = Math.hypot(dx, dy);
    if (len > R) { s.origin.x += (dx / len) * (len - R); s.origin.y += (dy / len) * (len - R); dx = (dx / len) * R; dy = (dy / len) * R; } // floating stick: follows the thumb
    s.sx = dx / R; s.sy = dy / R; showKnob(dx, dy); if (len > 10) s.moved = true;
  });
  // hold-to-walk: a drag that ends keeps the cat walking that way; a tap (or any touch without dragging) stops it
  const endStick = (e) => { if (e.pointerId !== s.stickId) return; s.stickId = null; if (s.hold && s.moved && Math.hypot(s.sx, s.sy) > 0.2) { s.latched = true; return; } s.latched = false; s.sx = s.sy = 0; showKnob(0, 0); };
  pad?.addEventListener('pointerup', endStick); pad?.addEventListener('pointercancel', endStick);

  look?.addEventListener('pointerdown', (e) => { if (s.lookId !== null) return; s.lookId = e.pointerId; s.last = { x: e.clientX, y: e.clientY }; look.setPointerCapture?.(e.pointerId); });
  look?.addEventListener('pointermove', (e) => { if (e.pointerId !== s.lookId) return; s.lookX += e.clientX - s.last.x; s.lookY += e.clientY - s.last.y; s.last = { x: e.clientX, y: e.clientY }; });
  const endLook = (e) => { if (e.pointerId === s.lookId) s.lookId = null; };
  look?.addEventListener('pointerup', endLook); look?.addEventListener('pointercancel', endLook);

  const press = (el, key) => el?.addEventListener('pointerdown', (e) => { s[key] = true; e.preventDefault(); e.stopPropagation(); });
  // the purr button is held, not tapped
  if (purrBtn) { purrBtn.addEventListener('pointerdown', (e) => { s.purr = true; try { purrBtn.setPointerCapture?.(e.pointerId); } catch { /* no active pointer (synthetic event) */ } e.preventDefault(); e.stopPropagation(); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) purrBtn.addEventListener(ev, () => { s.purr = false; }); }
  press(jumpBtn, 'jump'); press(meowBtn, 'meow'); press(pauseBtn, 'pause'); press(actBtn, 'act'); press(uvBtn, 'uv');

  const KEYS = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
  addEventListener('keydown', (e) => {
    if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'SELECT' || s.capture) return;
    const a = actionOf(s.map, e.code);
    if (KEYS[e.code]) { s.keys.add(KEYS[e.code]); s.kbd = true; e.preventDefault(); }
    else if (a === 'jump') { if (!e.repeat) s.jump = true; e.preventDefault(); }
    else if (a === 'act') { if (!e.repeat) s.act = true; }
    else if (a === 'meow') { if (!e.repeat) s.meow = true; }
    else if (a === 'uv') { if (!e.repeat) s.uv = true; }
    else if (a === 'pause') { if (!e.repeat) s.pause = true; }
    else if (a === 'purr') { s.purr = true; e.preventDefault(); }
    else if (e.key === 'Shift') s.run = true;
  });
  addEventListener('keyup', (e) => { if (KEYS[e.code]) s.keys.delete(KEYS[e.code]); else if (e.key === 'Shift') s.run = false; else if (actionOf(s.map, e.code) === 'purr') s.purr = false; });
  addEventListener('blur', () => { s.keys.clear(); s.run = false; s.purr = false; });

  function read() {
    let sx = s.sx, sy = s.sy;
    if (s.keys.size) { sx = (s.keys.has('r') ? 1 : 0) - (s.keys.has('l') ? 1 : 0); sy = (s.keys.has('d') ? 1 : 0) - (s.keys.has('u') ? 1 : 0); const l = Math.hypot(sx, sy); if (l > 1) { sx /= l; sy /= l; } if (!s.run && l) { sx *= 0.64; sy *= 0.64; } }
    let lx = s.lookX, ly = s.lookY, jump = s.jump, meow = s.meow, pause = s.pause, act = s.act, uv = s.uv, purr = s.purr;
    s.lookX = s.lookY = 0; s.jump = s.meow = s.pause = s.act = s.uv = false;
    const gp = (navigator.getGamepads?.() || []).find(Boolean);
    if (gp) {
      const dz = (v) => (Math.abs(v) < 0.18 ? 0 : v);
      if (!s.keys.size && !s.stickId) { sx = dz(gp.axes[0] || 0); sy = dz(gp.axes[1] || 0); }
      lx += dz(gp.axes[2] || 0) * 14; ly += dz(gp.axes[3] || 0) * 14;
      const b = (i) => !!gp.buttons[i]?.pressed;
      if (b(0) && !s.gpJump) jump = true; s.gpJump = b(0);
      if (b(2) && !s.gpMeow) meow = true; s.gpMeow = b(2);
      if (b(1) && !s.gpAct) act = true; s.gpAct = b(1);
      if (b(3) && !s.gpUv) uv = true; s.gpUv = b(3);
      if (b(9) && !s.gpPause) pause = true; s.gpPause = b(9);
      if (b(5)) purr = true;
    }
    return { sx, sy, lookX: lx, lookY: ly, jump, meow, pause, act, uv, purr };
  }
  return { read, state: s, setMap: (m) => { s.map = m; }, setHold: (b) => { s.hold = !!b; if (!b && s.latched) { s.latched = false; s.sx = s.sy = 0; showKnob(0, 0); } } };
}
