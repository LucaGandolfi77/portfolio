import type { WorldInput } from '../systems/Overworld';

const KEY_MAP: Record<string, keyof WorldInput> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  KeyJ: 'a', Space: 'a', Enter: 'a', KeyK: 'b', KeyX: 'b',
  Tab: 'swap', ShiftLeft: 'swap', ShiftRight: 'swap', KeyL: 'power'
};

export class InputManager {
  private held = new Set<string>();
  private touch = new Set<string>();
  /** Presses seen since the last frame: a tap shorter than one frame still counts once. */
  private latched = new Set<string>();
  onMenu?: () => void;

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') { this.onMenu?.(); return; }
      const a = KEY_MAP[e.code];
      if (!a) return;
      e.preventDefault();
      this.held.add(e.code);
      this.latched.add(a);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => this.clear());
  }

  setTouch(action: keyof WorldInput, on: boolean) {
    if (on) { this.touch.add(action); this.latched.add(action); } else this.touch.delete(action);
  }

  /** Current input state. Pass the previous object to reuse it (no per-frame allocation). */
  frame(out?: WorldInput): WorldInput {
    const o: WorldInput = out ?? {
      left: false, right: false, up: false, down: false,
      a: false, b: false, swap: false, menu: false, power: false
    };
    o.left = o.right = o.up = o.down = o.a = o.b = o.swap = o.menu = o.power = false;
    for (const code of this.held) { const k = KEY_MAP[code]; if (k) o[k] = true; }
    for (const k of this.touch) o[k as keyof WorldInput] = true;
    for (const k of this.latched) o[k as keyof WorldInput] = true;
    this.latched.clear();
    return o;
  }

  clear() { this.held.clear(); this.touch.clear(); this.latched.clear(); }
}
