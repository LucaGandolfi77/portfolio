/** Hands: one finger, two thumbs, tilt, keyboard, gamepad. All become { steer, pedal, brake, back }. */
import { store } from './save.js';
import { tiltOf } from '../sim/tilt.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Input {
  constructor(el, on) {
    this.el = el; this.on = on; this.p = new Map(); this.k = new Set(); this.tilt = 0; this.steer = 0; this.touching = false; this.pad = {}; const o = { passive: false };
    el.addEventListener('pointerdown', (e) => { if (e.button > 0) return; on.wake(); try { el.setPointerCapture(e.pointerId); } catch { /* synthetic */ } const side = e.clientX < innerWidth / 2 ? 'l' : 'r'; this.p.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, side, mouse: e.pointerType === 'mouse', t: performance.now() }); this.#show(); e.preventDefault(); }, o);
    el.addEventListener('pointermove', (e) => { const p = this.p.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (on.look) on.look(dx, dy, this.p.size); else { const w = 74; if (p.x - p.x0 > w) p.x0 = p.x - w; if (p.x0 - p.x > w) p.x0 = p.x + w; if (p.y - p.y0 > 90) p.y0 = p.y - 90; if (p.y0 - p.y > 90) p.y0 = p.y + 90; } this.#show(); }, o);
    const up = (e) => { if (e.type === 'pointerup') on.wake(); this.p.delete(e.pointerId); this.#show(); }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, up); el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const c = e.code; if (/^Arrow|Space/.test(c) && !on.modal()) { if (e.target.tagName === 'BUTTON' && c === 'Space') return; e.preventDefault(); } if (!e.repeat) on.key(c); this.k.add(c); on.wake(); }); addEventListener('keyup', (e) => this.k.delete(e.code)); addEventListener('blur', () => { this.k.clear(); this.p.clear(); this.#show(); });
    this.ring = document.getElementById('ring');
  }
  #show() { this.touching = this.p.size > 0; const p = [...this.p.values()].find((q) => store.control !== 'two' || (q.side === 'l') !== store.left), r = this.ring; if (!p || p.mouse && !this.on.modal || this.on.look) { r.hidden = true; return; } r.hidden = false; r.style.transform = `translate(${p.x0}px,${p.y0}px)`; r.firstElementChild.style.transform = `translate(${clamp(p.x - p.x0, -60, 60)}px,${clamp(p.y - p.y0, -60, 60)}px)`; }
  async askTilt() { const D = globalThis.DeviceOrientationEvent; if (!D) return false; try { if (D.requestPermission && await D.requestPermission() !== 'granted') return false; } catch { return false; } if (!this.tiltOn) { this.tiltOn = true; addEventListener('deviceorientation', (e) => { const t = tiltOf(e.beta ?? 0, e.gamma ?? 0, screen.orientation?.angle ?? globalThis.orientation ?? 0); const d = Math.abs(t) < 2.5 ? 0 : t - Math.sign(t) * 2.5; this.tilt += (clamp(d / 24, -1, 1) - this.tilt) * 0.3; }); } return true; }
  /** The hands' wish right now. */
  read(dt) {
    let s = 0, pedal = 0, brake = 0, back = false, any = false; const K = (...a) => a.some((c) => this.k.has(c)); const curve = (d) => { const v = clamp((Math.abs(d) - 7) / 62, 0, 1); return Math.sign(d) * Math.pow(v, 1.25); };
    for (const p of this.p.values()) { any = true; const dx = p.x - p.x0, dy = p.y - p.y0; if (store.control === 'two') { if ((p.side === 'l') !== store.left) s = curve(dx); else if (dy > 26) { brake = clamp((dy - 26) / 50, 0.15, 1); if (performance.now() - p.t > 700) back = dy > 60; } else pedal = clamp(0.78 - dy / 130, 0.35, 1.3); } else { if (store.control !== 'tilt' || !this.tiltOn) s = curve(dx); if (dy > 38) { brake = clamp((dy - 38) / 46, 0.15, 1); back = dy > 80 && performance.now() - p.t > 700; } else pedal = clamp(0.80 - dy / 150, 0.35, 1.3); } }
    if (store.control === 'tilt' && this.tiltOn) { s = this.tilt; }
    const kx = (K('KeyD', 'ArrowRight') ? 1 : 0) - (K('KeyA', 'ArrowLeft') ? 1 : 0); this.kx = (this.kx || 0) + (kx - (this.kx || 0)) * Math.min(1, dt * 5); if (kx || Math.abs(this.kx) > 0.03) s = this.kx; if (K('KeyW', 'ArrowUp')) { pedal = K('ShiftLeft', 'ShiftRight') ? 1.3 : 1; any = true; } if (K('KeyS', 'ArrowDown')) { brake = 0.8; back = true; any = true; } if (kx) any = true;
    const g = [...(navigator.getGamepads?.() || [])].find((q) => q && q.connected); if (g) { const x = g.axes[0] || 0, rt = g.buttons[7]?.value || 0, lt = g.buttons[6]?.value || 0; if (Math.abs(x) > 0.12) { s = Math.sign(x) * Math.pow((Math.abs(x) - 0.12) / 0.88, 1.4); any = true; } if (rt > 0.05) { pedal = rt * 1.3; any = true; } if (lt > 0.05) { brake = lt; back = lt > 0.9; any = true; } for (const [i, a] of [[0, 'Space'], [3, 'KeyE'], [9, 'KeyM'], [2, 'KeyP']]) { const d = !!g.buttons[i]?.pressed; if (d && !this.pad[i]) { this.on.wake(); this.on.key(a); } this.pad[i] = d; } }
    return { steer: s, pedal, brake, back, any };
  }
}
