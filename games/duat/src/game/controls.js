/* Fingers, keys, mouse and gamepad, turned into the same few intentions:
   move (x right, y forward), look deltas, and actions: light heavy parry dodge flask spell lock use view pause */
const HOLD = 0.2;
export function createControls({ canvas, touchRoot, settings, on }) {
  const st = { mx: 0, my: 0, guard: false, lookX: 0, lookY: 0, touch: false, enabled: false, pad: false };
  const keys = new Set();
  let atk = null, stick = null, look = null, padPrev = [], mouseGuard = false, touchGuard = false, keyGuard = false, padGuard = false;
  const act = a => { if (st.enabled) on(a); };
  const startAttack = () => { if (atk) return; atk = { t: 0, fired: false }; };
  const endAttack = () => { if (atk && !atk.fired) act('light'); atk = null; };
  const $ = s => touchRoot.querySelector(s), base = $('#stick'), knob = $('#knob');
  const isTouch = e => e.pointerType === 'touch' || e.pointerType === 'pen';
  const useTouch = v => { if (st.touch === v) return; st.touch = v; document.body.classList.toggle('touch', v); on('device'); };
  if (matchMedia('(pointer: coarse)').matches) useTouch(true);

  /* the view: one half walks, the other looks; a short tap picks a target */
  canvas.addEventListener('pointerdown', e => {
    if (!isTouch(e)) { useTouch(false); if (!st.enabled) return; if (document.pointerLockElement !== canvas) { canvas.requestPointerLock?.()?.catch?.(() => {}); if (canvas.requestPointerLock) return; } if (e.button === 0) startAttack(); else if (e.button === 2) { mouseGuard = true; act('parry'); } else if (e.button === 1) act('lock'); return; }
    useTouch(true); if (!st.enabled) return;
    e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch { /* gone */ }
    const left = e.clientX < innerWidth * (innerWidth > innerHeight ? 0.42 : 0.5), walk = settings.left ? !left : left;
    if (walk && !stick) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; base.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; base.classList.add('on'); knob.style.transform = ''; } else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), moved: 0 };
  });
  addEventListener('pointermove', e => {
    if (!isTouch(e)) { if (document.pointerLockElement === canvas) { st.lookX += e.movementX * 0.0024; st.lookY += e.movementY * 0.0024; } return; }
    if (stick?.id === e.pointerId) { let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const R = 52, d = Math.hypot(dx, dy); if (d > R) { const k = (d - R) / d; stick.x += dx * k; stick.y += dy * k; dx = e.clientX - stick.x; dy = e.clientY - stick.y; base.style.transform = `translate(${stick.x}px,${stick.y}px)`; } const m = Math.hypot(dx, dy) / R, k = m < 0.14 ? 0 : Math.min(1, (m - 0.14) / 0.7) / m; st.mx = dx / R * k; st.my = -dy / R * k; knob.style.transform = `translate(${dx}px,${dy}px)`; } else if (look?.id === e.pointerId) { const dx = e.clientX - look.x, dy = e.clientY - look.y; look.x = e.clientX; look.y = e.clientY; look.moved += Math.abs(dx) + Math.abs(dy); st.lookX += dx * 0.0062; st.lookY += dy * 0.0052; }
  }, { passive: true });
  const up = e => {
    if (!isTouch(e)) { if (e.button === 0) endAttack(); if (e.button === 2) mouseGuard = false; return; }
    if (stick?.id === e.pointerId) { stick = null; st.mx = st.my = 0; base.classList.remove('on'); }
    if (look?.id === e.pointerId) { if (look.moved < 12 && performance.now() - look.t < 300 && e.type === 'pointerup') on('tap', { x: look.x0, y: look.y0 }); look = null; }
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('touchstart', e => { if (st.enabled) e.preventDefault(); }, { passive: false });

  for (const b of touchRoot.querySelectorAll('[data-act]')) {
    const a = b.dataset.act; let id = null;
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); useTouch(isTouch(e) || st.touch); id = e.pointerId; try { b.setPointerCapture(id); } catch { /* gone */ } b.classList.add('down'); if (a === 'attack') startAttack(); else if (a === 'guard') { touchGuard = true; act('parry'); } else act(a); });
    const off = e => { if (e.pointerId !== id) return; id = null; b.classList.remove('down'); if (a === 'attack') endAttack(); if (a === 'guard') touchGuard = false; };
    b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    b.addEventListener('click', e => { if (e.detail === 0) { if (a === 'attack') act('light'); else if (a === 'guard') act('parry'); else act(a); } }); // keyboards and assistive tools
  }
  const KEY = { Space: 'dodge', KeyE: 'use', KeyQ: 'lock', Tab: 'lock', KeyR: 'flask', KeyF: 'spell', KeyV: 'view', Escape: 'pause', KeyP: 'pause' };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target?.matches?.('input,select,textarea')) return;
    if (!st.enabled) { if (e.code === 'Escape' || e.code === 'KeyP') on('back', e); return; }
    if (KEY[e.code] || /^(Key[WASDJK]|Arrow)/.test(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code); useTouch(false);
    if (KEY[e.code]) act(KEY[e.code]); if (e.code === 'KeyJ') startAttack(); if (e.code === 'KeyK' || e.code === 'ShiftLeft') { keyGuard = true; act('parry'); }
  });
  addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'KeyJ') endAttack(); if (e.code === 'KeyK' || e.code === 'ShiftLeft') keyGuard = false; });
  addEventListener('blur', reset);
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && st.enabled && !st.touch) on('unlocked'); });
  function reset() { keys.clear(); atk = null; stick = look = null; mouseGuard = touchGuard = keyGuard = padGuard = false; st.mx = st.my = 0; base.classList.remove('on'); }

  const PAD = { 0: 'dodge', 1: 'use', 2: 'flask', 3: 'spell', 9: 'pause', 11: 'lock', 12: 'view' };
  function pad() {
    const g = navigator.getGamepads?.() || []; let p = null; for (const q of g) if (q?.connected && q.mapping === 'standard') { p = q; break; }
    st.pad = !!p; if (!p) return null;
    const dz = v => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84), b = p.buttons.map(q => q.pressed);
    b.forEach((v, i) => { if (v && !padPrev[i]) { if (PAD[i]) { if (st.enabled) on(PAD[i]); else on('padmenu', i); } if (i === 5) act('light'); if (i === 7) act('heavy'); if (i === 4 || i === 6) act('parry'); } });
    padGuard = b[4] || b[6]; padPrev = b;
    return { mx: dz(p.axes[0]), my: -dz(p.axes[1]), lx: dz(p.axes[2]), ly: dz(p.axes[3]) };
  }
  return {
    st, reset,
    enable(v) { if (st.enabled === v) return; st.enabled = v; if (!v) { reset(); if (document.pointerLockElement) document.exitPointerLock?.(); } },
    capture() { if (!st.touch && !st.pad) canvas.requestPointerLock?.()?.catch?.(() => {}); },
    read(dt) {
      if (atk && !atk.fired) { atk.t += dt; if (atk.t >= HOLD) { atk.fired = true; act('heavy'); } }
      const g = pad();
      let x = st.mx, y = st.my;
      if (!stick) { x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0); y = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (g && !x && !y) { x = g.mx; y = g.my; } }
      let lx = st.lookX * settings.sens, ly = st.lookY * settings.sens; st.lookX = st.lookY = 0;
      if (g) { lx += g.lx * dt * 3 * settings.sens; ly += g.ly * dt * 2 * settings.sens; }
      return { x, y, lx, ly: settings.invert ? -ly : ly, guard: mouseGuard || touchGuard || keyGuard || padGuard };
    },
  };
}
