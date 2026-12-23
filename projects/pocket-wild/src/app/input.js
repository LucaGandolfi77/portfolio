// Touch, mouse and keyboard, folded into the one input object the simulation reads.
import { clamp } from '../sim/rng.js';

const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
const TAP = { KeyF: 'attack', KeyJ: 'attack', KeyR: 'throw', ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyE: 'act', KeyQ: 'skill', Space: 'jump' };

export class Input {
  constructor(layer, stick, o) {
    this.o = o; this.layer = layer; this.stick = stick; this.knob = stick.firstElementChild;
    this.sx = this.sy = 0; this.held = {}; this.tap = {}; this.lookX = this.lookY = 0; this.move = null; this.look = null; this.pinch = new Map();
    this.enabled = true; this.touch = matchMedia('(pointer: coarse)').matches; this.lastLook = 0;
    layer.addEventListener('pointerdown', (e) => this.down(e));
    layer.addEventListener('pointermove', (e) => this.moveTo(e));
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) layer.addEventListener(k, (e) => this.up(e));
    layer.addEventListener('wheel', (e) => { this.o.zoom(e.deltaY * 0.001); e.preventDefault(); }, { passive: false });
    layer.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => this.key(e, true));
    addEventListener('keyup', (e) => this.key(e, false));
    addEventListener('blur', () => this.clear());
  }

  clear() { this.held = {}; this.tap = {}; this.sx = this.sy = 0; this.move = this.look = null; this.pinch.clear(); this.stick.classList.remove('on'); }

  down(e) {
    if (!this.enabled) { this.o.tapWorld?.(e, 'down'); try { this.layer.setPointerCapture(e.pointerId); } catch { /* synthetic */ } return; }
    this.touch = e.pointerType !== 'mouse';
    try { this.layer.setPointerCapture(e.pointerId); } catch { /* synthetic pointers have no capture */ }
    const W = innerWidth, left = this.o.lefty() ? e.clientX > W * 0.55 : e.clientX < W * 0.45;
    if (e.pointerType !== 'mouse' && left && !this.move) {
      this.move = { id: e.pointerId, x: e.clientX, y: e.clientY };
      this.stick.style.left = e.clientX + 'px'; this.stick.style.top = e.clientY + 'px'; this.stick.classList.add('on');
      this.knob.style.transform = '';
    } else if (!this.look) this.look = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), mouse: e.pointerType === 'mouse', far: 0 };
    else { this.pinch.set(e.pointerId, [e.clientX, e.clientY]); }
  }

  moveTo(e) {
    if (!this.enabled) { this.o.tapWorld?.(e, 'move'); return; }
    if (this.move?.id === e.pointerId) {
      const R = 52; let dx = e.clientX - this.move.x, dy = e.clientY - this.move.y; const d = Math.hypot(dx, dy);
      if (d > R * 1.5) { this.move.x += dx * (1 - R * 1.5 / d); this.move.y += dy * (1 - R * 1.5 / d); this.stick.style.left = this.move.x + 'px'; this.stick.style.top = this.move.y + 'px'; dx = e.clientX - this.move.x; dy = e.clientY - this.move.y; }
      const m = Math.hypot(dx, dy) || 1, k = clamp((m - 6) / (R - 6), 0, 1);
      this.sx = dx / m * k; this.sy = -dy / m * k;
      this.knob.style.transform = `translate(${dx / m * Math.min(m, R)}px,${dy / m * Math.min(m, R)}px)`;
    } else if (this.look?.id === e.pointerId) {
      const dx = e.clientX - this.look.x, dy = e.clientY - this.look.y;
      this.look.x = e.clientX; this.look.y = e.clientY; this.look.far += Math.abs(dx) + Math.abs(dy);
      this.lookX += dx; this.lookY += dy; this.lastLook = performance.now();
    } else if (this.pinch.has(e.pointerId) && this.look) {
      const p = this.pinch.get(e.pointerId), a = Math.hypot(p[0] - this.look.x, p[1] - this.look.y), b = Math.hypot(e.clientX - this.look.x, e.clientY - this.look.y);
      this.o.zoom((a - b) * 0.004); this.pinch.set(e.pointerId, [e.clientX, e.clientY]);
    }
  }

  up(e) {
    if (!this.enabled && e.type !== 'lostpointercapture') this.o.tapWorld?.(e, 'up');
    if (this.move?.id === e.pointerId) { this.move = null; this.sx = this.sy = 0; this.stick.classList.remove('on'); }
    if (this.look?.id === e.pointerId) { if (e.type === 'pointerup' && this.look.mouse && this.look.far < 6 && performance.now() - this.look.t < 260) this.tap.attack = true; this.look = null; }
    this.pinch.delete(e.pointerId);
  }

  key(e, on) {
    if (e.target.matches?.('input,select,textarea')) return;
    if (on && !e.repeat && this.o.hotkey(e)) { e.preventDefault(); return; }
    if (KEYS[e.code]) { this.held[KEYS[e.code]] = on; e.preventDefault(); }
    if (TAP[e.code]) { if (on && !e.repeat) this.tap[TAP[e.code]] = true; this.held[TAP[e.code]] = on; if (this.enabled) e.preventDefault(); }
  }

  /** Buttons on screen call this. */
  press(k, on) { if (on) this.tap[k] = true; this.held[k] = on; }

  /** World-space input for the coming simulation step; taps are consumed once. */
  read(camYaw) {
    let x = this.sx + (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0), y = this.sy + (this.held.up ? 1 : 0) - (this.held.down ? 1 : 0);
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    const s = Math.sin(camYaw), c = Math.cos(camYaw), t = this.tap;
    this.tap = {};
    return { mx: -x * c + y * s, mz: x * s + y * c, side: x, fwd: y, attack: t.attack || this.held.attack, throw: t.throw, dodge: t.dodge, dodgeHeld: this.held.dodge, act: t.act, skill: t.skill, jump: t.jump, jumpHeld: this.held.jump };
  }
}
