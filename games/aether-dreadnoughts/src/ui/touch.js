/* Touch controls: virtual rudder, throttle lever, altitude buttons, fire buttons, spyglass. Drag the open sky to look around. */
import { setThrottle, setTier } from '../sim/ship.js';
import { CLASSES } from '../sim/data.js';

export class Touch {
  constructor(root, rig, controls, getPlayer) {
    this.root = root; this.rig = rig; this.ctl = controls; this.getPlayer = getPlayer;
    controls.touchFire = [false, false, false];
    root.innerHTML = `
      <div class="t-rudder" id="t-rudder"><div class="t-knob" id="t-rknob"></div><span>RUDDER</span></div>
      <div class="t-lever" id="t-lever">${[5, 4, 3, 2, 1, 0].map(i => `<i data-i="${i}"></i>`).join('')}<div class="t-handle" id="t-handle"></div><span>THROTTLE</span></div>
      <div class="t-alt"><button id="t-up" aria-label="Climb">&#9650;</button><button id="t-dn" aria-label="Dive">&#9660;</button></div>
      <div class="t-fire">
        <button data-f="0" class="big">1<small>HE</small></button><button data-f="1" class="big">2<small>AP</small></button><button data-f="2" class="big sp">3<small>SPEC</small></button>
        <button id="t-spy" class="small">&#128269;</button><button id="t-c" class="small">C</button><button id="t-v" class="small">V</button><button id="t-g" class="small">G</button><button id="t-b" class="small">B</button>
      </div>`;
    const $ = id => root.querySelector(id);
    this.rudder = $('#t-rudder'); this.knob = $('#t-rknob'); this.lever = $('#t-lever'); this.handle = $('#t-handle');
    // iOS (Safari and Chrome are both WebKit): a long press must not start a text selection, callout or magnifier
    for (const ev of ['contextmenu', 'selectstart', 'dragstart']) root.addEventListener(ev, e => e.preventDefault());
    root.addEventListener('touchstart', e => { if (e.target !== root) e.preventDefault(); }, { passive: false });
    this.bind();
  }
  show(on) { this.root.hidden = !on; }
  configure(cls) {
    const c = CLASSES[cls] || {};
    const has = { sp: !!c.special, b: !!(c.utility && c.utility[1] && c.utility[1].id === 'overdrive') };
    this.root.querySelector('.sp').hidden = !has.sp; this.root.querySelector('#t-b').hidden = !has.b;
    this.root.querySelector('.t-alt').hidden = !!c.naval; this.root.querySelector('#t-v').hidden = !!c.naval;       // the sea has no altitude and no boiler to vent
  }
  bind() {
    const r = this.rudder, ctl = this.ctl;
    const setR = e => { const b = r.getBoundingClientRect(); const v = Math.max(-1, Math.min(1, ((e.clientX - b.left) / b.width - 0.5) * 2.2)); ctl.touchRudder = v; this.knob.style.left = `${50 + v * 40}%`; };
    r.addEventListener('pointerdown', e => { r.setPointerCapture(e.pointerId); setR(e); });
    r.addEventListener('pointermove', e => { if (r.hasPointerCapture(e.pointerId)) setR(e); });
    const rel = e => { ctl.touchRudder = null; this.knob.style.left = '50%'; };
    r.addEventListener('pointerup', rel); r.addEventListener('pointercancel', rel);
    const lv = this.lever;
    const setL = e => {
      const p = this.getPlayer(); if (!p) return;
      const b = lv.getBoundingClientRect(); const f = 1 - Math.max(0, Math.min(1, (e.clientY - b.top) / b.height));
      const idx = Math.round(f * 5); p.throttleIdx = idx; this.moveHandle(idx);
    };
    lv.addEventListener('pointerdown', e => { lv.setPointerCapture(e.pointerId); setL(e); });
    lv.addEventListener('pointermove', e => { if (lv.hasPointerCapture(e.pointerId)) setL(e); });
    const press = (el, fn, up) => { el.addEventListener('pointerdown', e => { e.preventDefault(); fn(e); }); if (up) { el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up); } };
    press(this.root.querySelector('#t-up'), () => { const p = this.getPlayer(); p && setTier(p, 1); });
    press(this.root.querySelector('#t-dn'), () => { const p = this.getPlayer(); p && setTier(p, -1); });
    this.root.querySelectorAll('[data-f]').forEach(b => { const i = +b.dataset.f; press(b, () => { ctl.touchFire[i] = true; if (i < 2) { ctl.sel = i + 1; const p = this.getPlayer(); if (p) p.ord = i ? 'ap' : 'he'; } else ctl.sel = 3; }, () => { ctl.touchFire[i] = false; }); });
    press(this.root.querySelector('#t-spy'), () => { this.rig.setSpy(!this.rig.spy); });
    press(this.root.querySelector('#t-c'), () => { const p = this.getPlayer(); if (p) p.wantDC = true; });
    press(this.root.querySelector('#t-v'), () => { const p = this.getPlayer(); if (p) p.wantVent = true; });
    press(this.root.querySelector('#t-g'), () => { const p = this.getPlayer(); if (p) p.wantUtil = true; });
    press(this.root.querySelector('#t-b'), () => { const p = this.getPlayer(); if (p) p.wantOD = true; });
    // look: drag on the open canvas
    const cv = document.getElementById('view'); let last = null;
    cv.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') last = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
    cv.addEventListener('pointermove', e => { if (last && last.id === e.pointerId) { this.rig.look((e.clientX - last.x) * 1.4, (e.clientY - last.y) * 1.4); last.x = e.clientX; last.y = e.clientY; } });
    const end = e => { if (last && last.id === e.pointerId) last = null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  }
  moveHandle(idx) { this.handle.style.bottom = `${6 + idx * 17.5}%`; }
  sync(p) { if (p) this.moveHandle(p.throttleIdx); }
}
