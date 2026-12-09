/* Keyboard + mouse controls (touch lives in touch.js). Turns input into commands on the player's ship. */
import { setThrottle, setTier } from '../sim/ship.js';
import { CLASSES } from '../sim/data.js';

export class Controls {
  constructor(canvas, rig, hooks) {
    this.canvas = canvas; this.rig = rig; this.hooks = hooks;
    this.keys = new Set(); this.sel = 1; this.fireHeld = false; this.lock = 0; this.drag = false; this.enabled = false; this.locked = false;
    this.pending = { dc: false, vent: false, util: false, od: false };
    this.rudderLock = 0;
    addEventListener('keydown', e => this.down(e)); addEventListener('keyup', e => this.up(e));
    addEventListener('blur', () => { this.keys.clear(); this.fireHeld = false; rig.setSpy(false); });
    canvas.addEventListener('mousedown', e => this.mdown(e)); addEventListener('mouseup', e => this.mup(e));
    addEventListener('mousemove', e => this.mmove(e));
    canvas.addEventListener('wheel', e => { if (this.enabled) { e.preventDefault(); rig.wheel(e.deltaY); } }, { passive: false });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; if (!this.locked && this.enabled) hooks.onUnlock && hooks.onUnlock(); });
  }

  player() { return this.hooks.player(); }

  down(e) {
    if (e.repeat || e.ctrlKey || e.metaKey) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    this.keys.add(k);
    if (k === 'F9') { this.hooks.reloadAssets(); return; }
    if (k === 'm') { this.hooks.mute(); return; }
    if (k === 'h' || k === '?') { this.hooks.help(); return; }
    if (!this.enabled) return;
    const p = this.player(); if (!p || !p.alive) return;
    if (k === 'Escape' || k === 'p') { this.hooks.pause(); return; }
    if (k === 'w') setThrottle(p, 1); else if (k === 's') setThrottle(p, -1);
    else if (k === 'r' || k === 'ArrowUp') { setTier(p, 1); e.preventDefault(); } else if (k === 'f' || k === 'ArrowDown') { setTier(p, -1); e.preventDefault(); }
    else if (k === 'q') this.rudderLock = Math.max(-1, this.rudderLock - 0.34); else if (k === 'e') this.rudderLock = Math.min(1, this.rudderLock + 0.34);
    else if (k === '1' || k === '2') { this.sel = +k; p.ord = k === '1' ? 'he' : 'ap'; }
    else if (k === '3') { if (CLASSES[p.cls].special) this.sel = 3; }
    else if (k === 'c') p.wantDC = true; else if (k === 'v') p.wantVent = true; else if (k === 'g') p.wantUtil = true; else if (k === 'b') p.wantOD = true;
    else if (k === 'Shift') this.rig.setSpy(true);
    else if (k === ' ') { this.fireHeld = true; e.preventDefault(); }
    else if (k === 'Tab') e.preventDefault();
  }
  up(e) {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    this.keys.delete(k);
    if (k === 'Shift') this.rig.setSpy(false);
    if (k === ' ') this.fireHeld = false;
  }
  mdown(e) {
    if (!this.enabled) return;
    if (e.button === 0) { if (this.hooks.canLock && !this.locked) { this.canvas.requestPointerLock && this.canvas.requestPointerLock(); } this.fireHeld = true; }
    if (e.button === 2) this.rig.setSpy(true);
    this.drag = true;
  }
  mup(e) { if (e.button === 0) this.fireHeld = false; if (e.button === 2) this.rig.setSpy(false); this.drag = false; }
  mmove(e) { if (!this.enabled) return; if (this.locked || this.drag) this.rig.look(e.movementX || 0, e.movementY || 0); }

  /* Per-frame: continuous rudder and fire commands. */
  apply(p) {
    if (!p || !p.alive) return;
    const k = this.keys;
    const steer = (k.has('d') || k.has('ArrowRight') ? 1 : 0) - (k.has('a') || k.has('ArrowLeft') ? 1 : 0);
    p.rudderCmd = steer !== 0 ? steer : this.touchRudder != null ? this.touchRudder : this.rudderLock;
    const slot = this.sel;
    p.want[0] = p.want[1] = p.want[2] = false;
    if (this.fireHeld) {
      if (slot === 3 && CLASSES[p.cls].special) p.want[2] = true; else p.want[slot === 2 ? 1 : 0] = true;
    }
    if (this.touchFire) { for (let i = 0; i < 3; i++) if (this.touchFire[i]) p.want[i] = true; }
  }
}
