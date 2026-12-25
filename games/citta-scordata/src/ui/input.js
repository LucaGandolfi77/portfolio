/** Touch, keyboard + mouse and gamepad, all reduced to the one input object the simulation reads. */
import { clamp, angDiff, damp } from '../core/math.js';

const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
const TAPS = { Space: 'dodge', KeyE: 'act', KeyR: 'act2', KeyF: 'melee', KeyC: 'crouch', ControlLeft: 'crouch', KeyQ: 'listen', KeyH: 'heal', KeyX: 'cycle', KeyZ: 'cycleEss', Tab: 'wheel', Escape: 'pause', KeyP: 'pause', KeyM: 'map' };
const TOOLS = { Digit1: 'cannetta', Digit2: 'mantice', Digit3: 'argano', Digit4: 'carillon' };

export class Input {
  constructor(root, canvas, opt) {
    this.opt = opt; this.canvas = canvas; this.root = root; this.yaw = 0; this.pitch = -0.08; this.keys = {}; this.taps = {}; this.fire = false; this.stick = { x: 0, y: 0, id: null }; this.look = { id: null }; this.device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'; this.enabled = false; this.lookRate = 0; this.nudge = null;
    this.stickEl = root.querySelector('#stick'); this.nubEl = root.querySelector('#nub');
    const lay = root.querySelector('#touch');
    lay.addEventListener('pointerdown', (e) => this.down(e)); lay.addEventListener('pointermove', (e) => this.move(e));
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) lay.addEventListener(k, (e) => this.up(e));
    addEventListener('keydown', (e) => { if (!this.enabled || e.repeat || e.metaKey) return; this.device = 'keys'; if (KEYS[e.code]) this.keys[KEYS[e.code]] = true; else if (TAPS[e.code]) { this.taps[TAPS[e.code]] = true; e.preventDefault(); } else if (TOOLS[e.code]) this.taps.tool = TOOLS[e.code]; else if (e.code.startsWith('Shift')) this.keys.walk = true; });
    addEventListener('keyup', (e) => { if (KEYS[e.code]) this.keys[KEYS[e.code]] = false; if (e.code.startsWith('Shift')) this.keys.walk = false; });
    canvas.addEventListener('mousedown', (e) => { if (!this.enabled || this.device === 'touch') return; if (document.pointerLockElement !== canvas) { canvas.requestPointerLock?.()?.catch?.(() => {}); if (!this.drag) return; } if (e.button === 0) this.fire = true; if (e.button === 2) this.aim = true; });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.fire = false; if (e.button === 2) this.aim = false; });
    addEventListener('mousemove', (e) => { if (this.enabled && document.pointerLockElement === canvas) { this.device = 'keys'; this.turn(e.movementX * 0.0022, e.movementY * 0.0022); } });
    addEventListener('wheel', (e) => { if (this.enabled && document.pointerLockElement === canvas) this.taps.cycle = true; }, { passive: true });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('blur', () => this.reset());
  }

  reset() { this.keys = {}; this.fire = false; this.aim = false; this.taps = {}; this.stick.id = null; this.stick.x = this.stick.y = 0; this.look.id = null; this.fireId = null; this.stickEl.classList.remove('on'); }

  turn(dx, dy) { const s = this.opt.sense * (this.aiming ? 0.62 : 1); this.yaw -= dx * s; this.pitch = clamp(this.pitch - dy * s * (this.opt.invert ? -1 : 1), -1.15, 1.05); this.moved = Math.abs(dx) + Math.abs(dy); }

  down(e) {
    if (!this.enabled) return; if (e.pointerType === 'touch' || e.pointerType === 'pen') this.device = 'touch'; else if (e.pointerType === 'mouse' && !e.target.closest('[data-k]')) { if (!this.opt.mouseTouch) return; }
    const b = e.target.closest('[data-k]'), lay = e.currentTarget; e.preventDefault();
    try { lay.setPointerCapture(e.pointerId); } catch { /* synthetic pointers */ }
    if (b) { const k = b.dataset.k; b.classList.add('press'); this.pressed ??= new Map(); this.pressed.set(e.pointerId, b); if (k === 'fire') { this.fire = true; this.fireId = e.pointerId; this.fx = e.clientX; this.fy = e.clientY; } else if (k === 'tool') { this.toolDown = performance.now(); this.toolId = e.pointerId; } else this.taps[k] = true; return; }
    const left = e.clientX < innerWidth * 0.42; if (left !== this.opt.left && this.stick.id === null) { this.stick.id = e.pointerId; this.stick.ox = e.clientX; this.stick.oy = e.clientY; this.stickEl.style.left = `${e.clientX}px`; this.stickEl.style.top = `${e.clientY}px`; this.stickEl.classList.add('on'); this.setStick(0, 0); } else if (this.look.id === null) { this.look.id = e.pointerId; this.look.x = e.clientX; this.look.y = e.clientY; this.look.t = performance.now(); this.look.far = 0; }
  }

  setStick(x, y) { this.stick.x = x; this.stick.y = y; this.nubEl.style.transform = `translate(${x * 44}px,${y * 44}px)`; }

  move(e) {
    if (e.pointerId === this.stick.id) { let x = (e.clientX - this.stick.ox) / 52, y = (e.clientY - this.stick.oy) / 52; const l = Math.hypot(x, y); if (l > 1.35) { this.stick.ox += (x / l) * (l - 1.35) * 52; this.stick.oy += (y / l) * (l - 1.35) * 52; this.stickEl.style.left = `${this.stick.ox}px`; this.stickEl.style.top = `${this.stick.oy}px`; } if (l > 1) { x /= l; y /= l; } this.setStick(x, y); } else if (e.pointerId === this.look.id) { const dx = e.clientX - this.look.x, dy = e.clientY - this.look.y; this.look.x = e.clientX; this.look.y = e.clientY; this.look.far += Math.abs(dx) + Math.abs(dy); this.turn(dx * 0.0058, dy * 0.0046); } else if (e.pointerId === this.fireId) { this.turn((e.clientX - this.fx) * 0.0058, (e.clientY - this.fy) * 0.0046); this.fx = e.clientX; this.fy = e.clientY; }
  }

  up(e) {
    const b = this.pressed?.get(e.pointerId); if (b) { b.classList.remove('press'); this.pressed.delete(e.pointerId); }
    if (e.pointerId === this.stick.id) { this.stick.id = null; this.setStick(0, 0); this.stickEl.classList.remove('on'); }
    if (e.pointerId === this.look.id) this.look.id = null;
    if (e.pointerId === this.fireId) { this.fireId = null; this.fire = false; if (e.type === 'pointercancel') this.taps.cancel = true; }
    if (e.pointerId === this.toolId) { this.toolId = null; if (e.type === 'pointerup') this.taps[performance.now() - this.toolDown > 260 ? 'wheel' : 'cycle'] = true; }
  }

  pad() {
    const g = navigator.getGamepads?.().find?.((q) => q && q.connected); if (!g) return null; const z = (v) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84), b = (i) => g.buttons[i]?.pressed;
    const now = { act: b(0), dodge: b(1), melee: b(2), act2: b(3), listen: b(4), cycle: b(5), crouch: b(11), heal: b(12), cycleEss: b(15), wheel: b(13), pause: b(9), map: b(8) }, was = this.was || {}; for (const k in now) if (now[k] && !was[k]) this.taps[k] = true; this.was = now;
    const o = { x: z(g.axes[0]), y: z(g.axes[1]), lx: z(g.axes[2]), ly: z(g.axes[3]), fire: (g.buttons[7]?.value || 0) > 0.35, aim: (g.buttons[6]?.value || 0) > 0.35 }; if (o.x || o.y || o.lx || o.ly || o.fire || Object.values(now).some(Boolean)) this.device = 'pad'; return o;
  }

  /** Aim help: draws towards the part under the reticle and moves along with it. */
  help(sim, dt) {
    const p = sim.player, on = p.aiming && this.opt.assist > 0; this.aiming = p.aiming; if (!on) { this.hold = null; return; }
    const fresh = !this.wasAim; this.wasAim = p.aiming; const strong = this.opt.assist * (this.device === 'keys' ? 0.35 : 1), a = sim.assist(this.yaw, this.pitch, this.device === 'keys' ? 0.07 : p.held < 0.25 ? 0.34 : 0.13); if (!a) { this.hold = null; return; }
    const c = CAMQ; const s = Math.sin(this.yaw), k = Math.cos(this.yaw); c.x = p.x - k * 0.62 - s * 2.3; c.z = p.z + s * 0.62 - k * 2.3; c.y = p.y + (p.crouch ? 1.15 : 1.62) - Math.sin(this.pitch) * 2.3;
    const ty = Math.atan2(a.x - c.x, a.z - c.z), tp = Math.atan2(a.y - c.y, Math.hypot(a.x - c.x, a.z - c.z));
    if (this.hold && this.hold.id === a.id && this.hold.m === a.m) { this.yaw += clamp(angDiff(ty, this.hold.ty), -0.08, 0.08) * 0.85 * strong; this.pitch += clamp(tp - this.hold.tp, -0.06, 0.06) * 0.85 * strong; }
    const pull = (p.held < 0.3 ? 9 : 2.4) * strong * (this.moved > 0.02 ? 0.35 : 1); this.yaw = this.yaw + angDiff(ty, this.yaw) * (1 - Math.exp(-pull * dt)); this.pitch = damp(this.pitch, tp, pull, dt); this.hold = { m: a.m, id: a.id, ty, tp }; this.moved = 0; void fresh;
  }

  read(sim, dt) {
    const o = this.out ??= {}; for (const k in o) delete o[k]; const g = this.pad(); let x = this.stick.x, y = this.stick.y, walk = this.keys.walk;
    if (this.keys.left) x -= 1; if (this.keys.right) x += 1; if (this.keys.up) y -= 1; if (this.keys.down) y += 1;
    if (g) { x += g.x; y += g.y; this.turn(g.lx * 2.9 * dt, g.ly * 2.1 * dt); }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (walk) { x *= 0.5; y *= 0.5; }
    this.help(sim, dt);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw); o.mx = -x * c - y * s; o.mz = x * s - y * c; o.yaw = this.yaw; o.pitch = this.pitch; o.fire = this.fire || !!g?.fire; o.aim = !!this.aim || !!g?.aim; o.focus = this.opt.focus;
    for (const k in this.taps) o[k] = this.taps[k]; this.taps = {}; return o;
  }
}
const CAMQ = { x: 0, y: 0, z: 0 };
