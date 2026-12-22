/* Vetralia — comandi. Due stick che nascono dove appoggi il dito, più i tasti
   Chiave e Mossa; tastiera e mouse sul computer.
   Destra: trascina per mirare, oltre metà corsa spara; tocco breve = spara al
   nemico più vicino. */

const RADIUS = 52, FIRE_AT = 0.55;

export function createInput(root, { onPause, getLefty }) {
  const zone = root.querySelector('#touch');
  const stick = { move: null, aim: null };
  const st = { wind: false, full: false, tap: false, lastTouch: -1e9, keys: new Set(), mouse: null, mouseDown: false };
  const els = { move: root.querySelector('#stick-move'), aim: root.querySelector('#stick-aim') };

  const paint = (name) => {
    const s = stick[name], el = els[name];
    el.classList.toggle('on', !!s);
    if (s) { el.style.left = s.ox + 'px'; el.style.top = s.oy + 'px'; } else { el.style.left = el.style.top = ''; }
    el.firstElementChild.style.transform = s ? `translate(${s.dx * RADIUS}px, ${s.dy * RADIUS}px)` : '';
    el.classList.toggle('fire', !!s && name === 'aim' && s.mag > FIRE_AT);
  };

  zone.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') { if (e.button === 0) st.mouseDown = true; else if (e.button === 2) st.full = true; return; }
    e.preventDefault();
    st.lastTouch = performance.now(); st.mouse = null;
    const left = e.clientX < innerWidth / 2, name = left !== getLefty() ? 'move' : 'aim';
    if (stick[name]) return;
    zone.setPointerCapture(e.pointerId);
    stick[name] = { id: e.pointerId, ox: e.clientX, oy: e.clientY, dx: 0, dy: 0, mag: 0, t: performance.now(), far: 0 };
    paint(name);
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') { if (performance.now() - st.lastTouch > 800) st.mouse = { x: e.clientX, y: e.clientY }; return; }
    for (const name of ['move', 'aim']) {
      const s = stick[name];
      if (!s || s.id !== e.pointerId) continue;
      let dx = (e.clientX - s.ox) / RADIUS, dy = (e.clientY - s.oy) / RADIUS;
      const m = Math.hypot(dx, dy);
      if (m > 1) {
        // lo stick segue il dito, così non si perde mai la presa
        s.ox += (dx - dx / m) * RADIUS; s.oy += (dy - dy / m) * RADIUS; dx /= m; dy /= m;
      }
      s.dx = dx; s.dy = dy; s.mag = Math.min(1, m); s.far = Math.max(s.far, m);
      paint(name);
    }
  });
  const end = (e) => {
    if (e.pointerType === 'mouse') { st.mouseDown = false; return; }
    for (const name of ['move', 'aim']) {
      const s = stick[name];
      if (!s || s.id !== e.pointerId) continue;
      if (name === 'aim' && e.type === 'pointerup' && s.far < 0.3 && performance.now() - s.t < 260) st.tap = true;
      stick[name] = null; paint(name);
    }
  };
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);
  addEventListener('mouseup', () => { st.mouseDown = false; });
  zone.addEventListener('contextmenu', (e) => e.preventDefault());

  const key = root.querySelector('#btn-key'), full = root.querySelector('#btn-full');
  key.addEventListener('pointerdown', (e) => { e.preventDefault(); key.setPointerCapture(e.pointerId); st.wind = true; key.classList.add('down'); });
  const release = () => { st.wind = false; key.classList.remove('down'); };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) key.addEventListener(t, release);
  full.addEventListener('pointerdown', (e) => { e.preventDefault(); st.full = true; });
  for (const b of [key, full]) b.addEventListener('contextmenu', (e) => e.preventDefault());

  addEventListener('keydown', (e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) onPause(); return; }
    if (e.target.closest && e.target.closest('button, a, input') && (e.code === 'Space' || e.code === 'Enter')) return;
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
    st.keys.add(e.code);
    if (e.code === 'KeyE' && !e.repeat) st.full = true;
  });
  addEventListener('keyup', (e) => st.keys.delete(e.code));
  addEventListener('blur', () => reset());

  function reset() {
    st.keys.clear(); st.mouseDown = st.full = st.tap = false; release();
    stick.move = stick.aim = null; paint('move'); paint('aim');
  }

  /** Comando di questo fotogramma. `pick` traduce il mouse in punto di campo. */
  function read(player, pick) {
    const out = { mx: 0, mz: 0, ax: 0, az: 0, reach: 1, fire: false, tap: false, full: false, wind: false };
    const has = (...c) => c.some((x) => st.keys.has(x));
    out.mx = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0);
    out.mz = (has('KeyS', 'ArrowDown') ? 1 : 0) - (has('KeyW', 'ArrowUp') ? 1 : 0);
    if (stick.move && stick.move.mag > 0.12) { out.mx = stick.move.dx; out.mz = stick.move.dy; }
    if (stick.aim && stick.aim.mag > 0.2) {
      const s = stick.aim;
      out.ax = s.dx / s.mag; out.az = s.dy / s.mag; out.reach = s.mag; out.fire = s.mag > FIRE_AT;
    } else if (st.mouse) {
      const p = pick(st.mouse.x, st.mouse.y);
      if (p) {
        const dx = p.x - player.x, dz = p.z - player.z, d = Math.hypot(dx, dz) || 1;
        out.ax = dx / d; out.az = dz / d; out.reach = Math.min(1, d / player.def.attack.range); out.point = d; out.mouse = true;
      }
      out.fire = st.mouseDown;
    } else out.fire = st.mouseDown;
    if (has('KeyJ')) out.tap = true;
    out.tap = out.tap || st.tap; out.full = st.full; out.wind = st.wind || has('Space');
    st.tap = st.full = false;
    return out;
  }
  return { read, reset };
}
