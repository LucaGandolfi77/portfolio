/** Thumbs, keys, mouse and pad become one Input. */
import type { Input } from '../sim/types';
export interface Acts { use(): void; release(): void; torch(): void; phone(): void; hang(): void; answer(): void; decline(): void; choose(i: number): void; pause(): void; any(): void }
export class Controls {
  yaw = 0; pitch = 0; sens = 1; invert = false; left = false; breathe = false; crouch = false; enabled = false; touch = matchMedia('(pointer: coarse)').matches; toggle = false; private keys = new Set<string>(); private stick: { id: number; x: number; y: number; dx: number; dy: number } | null = null; private lookT: { id: number; x: number; y: number } | null = null; private padB: boolean[] = []; moved = 0; looked = 0;
  constructor(private zone: HTMLElement, private nub: HTMLElement, private acts: Acts) {
    zone.addEventListener('pointerdown', (e) => this.down(e)); zone.addEventListener('pointermove', (e) => this.move(e)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) zone.addEventListener(n, (e) => this.up(e)); zone.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => this.key(e, true)); addEventListener('keyup', (e) => this.key(e, false)); addEventListener('blur', () => this.clear()); document.addEventListener('mousemove', (e) => { if (document.pointerLockElement === zone && this.enabled) this.turn(e.movementX * .0021, e.movementY * .0021); });
  }
  clear(): void { this.keys.clear(); this.stick = null; this.lookT = null; this.breathe = false; this.paint(); }
  face(yaw: number, pitch = 0): void { this.yaw = yaw; this.pitch = pitch; }
  private turn(dx: number, dy: number): void { this.yaw -= dx * this.sens; this.pitch = Math.max(-1.3, Math.min(1.3, this.pitch - dy * this.sens * (this.invert ? -1 : 1))); this.looked += Math.abs(dx) + Math.abs(dy); }
  private down(e: PointerEvent): void {
    this.acts.any(); if (!this.enabled) return; if (e.pointerType === 'mouse') { this.touch = false; if (document.pointerLockElement !== this.zone) { try { void (this.zone.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* not allowed here */ } this.lookT = { id: e.pointerId, x: e.clientX, y: e.clientY }; } else if (e.button === 0) this.acts.use(); return; }
    this.touch = true; e.preventDefault(); const r = this.zone.getBoundingClientRect(), side = e.clientX - r.left < r.width * .46; if (side !== this.left && !this.stick) { this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; } else if (!this.lookT) this.lookT = { id: e.pointerId, x: e.clientX, y: e.clientY }; else return; try { this.zone.setPointerCapture(e.pointerId); } catch { /* synthetic */ } this.paint();
  }
  private move(e: PointerEvent): void {
    if (this.stick?.id === e.pointerId) { const s = this.stick, R = 56; let dx = e.clientX - s.x, dy = e.clientY - s.y; const d = Math.hypot(dx, dy); if (d > R * 1.35) { s.x += dx * (1 - R * 1.35 / d); s.y += dy * (1 - R * 1.35 / d); dx = e.clientX - s.x; dy = e.clientY - s.y; } s.dx = dx / R; s.dy = dy / R; this.paint(); }
    else if (this.lookT?.id === e.pointerId && document.pointerLockElement !== this.zone) { const l = this.lookT, k = 5.2 / Math.max(520, Math.min(innerWidth, innerHeight) * 1.6); this.turn((e.clientX - l.x) * k, (e.clientY - l.y) * k); l.x = e.clientX; l.y = e.clientY; }
  }
  private up(e: PointerEvent): void { if (this.stick?.id === e.pointerId) this.stick = null; if (this.lookT?.id === e.pointerId) this.lookT = null; if (e.pointerType === 'mouse' && e.type === 'pointerup' && e.button === 0) this.acts.release(); this.paint(); }
  private paint(): void { const s = this.stick; this.nub.classList.toggle('on', !!s); if (s) { this.nub.style.transform = `translate(${s.x}px, ${s.y}px)`; const m = Math.min(1.35, Math.hypot(s.dx, s.dy)), a = Math.atan2(s.dy, s.dx); (this.nub.firstElementChild as HTMLElement).style.transform = `translate(${Math.cos(a) * m * 42}px, ${Math.sin(a) * m * 42}px)`; this.nub.classList.toggle('run', m > 1.12); } }
  private key(e: KeyboardEvent, on: boolean): void {
    if (!this.enabled) { this.keys.delete(e.code); return; } const c = e.code; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(c)) e.preventDefault(); if (on && e.repeat) return; on ? this.keys.add(c) : this.keys.delete(c); this.touch = false;
    if (on) { this.acts.any(); const n = c.match(/^(?:Digit|Numpad)([1-4])$/); if (n) this.acts.choose(+n[1] - 1); else if (c === 'KeyE' || c === 'Enter') this.acts.use(); else if (c === 'KeyF') this.acts.torch(); else if (c === 'KeyQ' || c === 'Tab') this.acts.phone(); else if (c === 'KeyR') this.acts.answer(); else if (c === 'KeyH') this.acts.hang(); else if (c === 'KeyC' || c === 'ControlLeft') this.crouch = !this.crouch; else if (c === 'Escape' || c === 'KeyP') this.acts.pause(); else if (c === 'Space') this.breathe = this.toggle ? !this.breathe : true; } else if (c === 'KeyE' || c === 'Enter') this.acts.release(); else if (c === 'Space' && !this.toggle) this.breathe = false;
  }
  private pad(dt: number): { x: number; y: number; run: boolean } {
    const p = [...(navigator.getGamepads?.() ?? [])].find((g) => g?.connected); if (!p) return { x: 0, y: 0, run: false }; const z = (v: number) => (Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84), b = p.buttons.map((q) => q.pressed), was = this.padB, hit = (i: number) => b[i] && !was[i]; this.padB = b; if (b.some(Boolean)) this.acts.any(); if (!this.enabled) return { x: 0, y: 0, run: false };
    const rx = z(p.axes[2] ?? 0), ry = z(p.axes[3] ?? 0); this.turn(rx * Math.abs(rx) * 2.9 * dt, ry * Math.abs(ry) * 2 * dt); if (hit(0)) this.acts.use(); if (was[0] && !b[0]) this.acts.release(); if (hit(1)) this.crouch = !this.crouch; if (hit(2)) this.acts.torch(); if (hit(3)) this.acts.phone(); if (hit(4)) this.acts.hang(); if (hit(5)) this.acts.answer(); if (hit(9)) this.acts.pause(); [12, 15, 13, 14].forEach((k, i) => { if (hit(k)) this.acts.choose(i); }); if (b[6] !== was[6]) this.breathe = !!b[6]; return { x: z(p.axes[0]), y: -z(p.axes[1]), run: !!b[7] };
  }
  read(dt: number): Input {
    const k = this.keys, p = this.pad(dt); let x = p.x + (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0), y = p.y + (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0), run = p.run || k.has('ShiftLeft') || k.has('ShiftRight'); if (k.has('ArrowLeft')) this.turn(-1.9 * dt / this.sens, 0); if (k.has('ArrowRight')) this.turn(1.9 * dt / this.sens, 0);
    if (this.stick) { const m = Math.hypot(this.stick.dx, this.stick.dy); if (m > .14) { const q = Math.min(1, (m - .14) / .7) / m; x += this.stick.dx * q; y -= this.stick.dy * q; run ||= m > 1.12; } } this.moved += Math.hypot(x, y) * dt; if (run) this.crouch = false; return { mx: x, my: y, yaw: this.yaw, pitch: this.pitch, run, crouch: this.crouch, breathe: this.breathe };
  }
}
