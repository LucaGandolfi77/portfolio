import type { InputManager } from './InputManager';
import type { WorldInput } from '../systems/Overworld';

type Dir = 'up' | 'down' | 'left' | 'right';
const DIRS: Dir[] = ['up', 'down', 'left', 'right'];

/**
 * On-screen controls. The D-pad is one touch zone: the thumb can slide
 * between directions (8-way) without lifting. Buttons capture their pointer,
 * so a thumb that drifts a little off a button keeps it held.
 * Size and left-handed layout come from Settings.
 */
export class TouchControls {
  readonly root: HTMLElement;
  private dpad!: HTMLElement;
  private dpadPointer: number | null = null;

  constructor(container: HTMLElement, private input: InputManager, onMenu: () => void) {
    this.root = document.createElement('div');
    this.root.className = 'touch-ui hidden';
    this.root.innerHTML = `
      <div class="dpad" aria-label="Move">
        <span class="dbtn up" data-dir="up">▲</span>
        <span class="dbtn left" data-dir="left">◀</span>
        <span class="dbtn right" data-dir="right">▶</span>
        <span class="dbtn down" data-dir="down">▼</span>
        <span class="dpad-nub"></span>
      </div>
      <div class="touch-actions">
        <button class="tbtn a" data-a="a" aria-label="A: Nib">A<small>NIB</small></button>
        <button class="tbtn b" data-a="b" aria-label="B: Tock">B<small>TOCK</small></button>
        <button class="tbtn small-btn" data-a="swap">SWAP</button>
        <button class="tbtn small-btn" data-a="power">POWER</button>
      </div>
      <div class="top-buttons"><button class="tbtn small-btn" data-a="menu">MENU</button></div>`;
    container.appendChild(this.root);
    this.dpad = this.root.querySelector('.dpad')!;
    this.wireDpad();
    this.root.querySelectorAll<HTMLElement>('[data-a]').forEach((btn) => {
      const action = btn.dataset.a as keyof WorldInput | 'menu';
      const down = (e: PointerEvent) => {
        e.preventDefault(); e.stopPropagation();
        if (action === 'menu') { onMenu(); return; }
        try { btn.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
        this.input.setTouch(action, true);
        btn.classList.add('on');
      };
      const up = (e: PointerEvent) => {
        e.preventDefault();
        if (action !== 'menu') this.input.setTouch(action, false);
        btn.classList.remove('on');
      };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('lostpointercapture', up);
    });
  }

  private wireDpad() {
    const setDirs = (dirs: Set<Dir>) => {
      for (const d of DIRS) {
        const on = dirs.has(d);
        this.input.setTouch(d, on);
        this.dpad.querySelector(`[data-dir="${d}"]`)?.classList.toggle('on', on);
      }
    };
    const fromPoint = (e: PointerEvent) => {
      const r = this.dpad.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      const dirs = new Set<Dir>();
      if (Math.hypot(dx, dy) < 0.22) return dirs; // dead zone in the middle
      const ang = Math.atan2(dy, dx); // 8-way: each direction covers 112.5° so diagonals press two
      const near = (target: number) => Math.abs(Math.atan2(Math.sin(ang - target), Math.cos(ang - target))) < (Math.PI * 5) / 16;
      if (near(0)) dirs.add('right');
      if (near(Math.PI)) dirs.add('left');
      if (near(Math.PI / 2)) dirs.add('down');
      if (near(-Math.PI / 2)) dirs.add('up');
      const nub = this.dpad.querySelector<HTMLElement>('.dpad-nub');
      if (nub) nub.style.transform = `translate(${Math.max(-1, Math.min(1, dx)) * 30}%, ${Math.max(-1, Math.min(1, dy)) * 30}%)`;
      return dirs;
    };
    this.dpad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.dpadPointer = e.pointerId;
      try { this.dpad.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
      setDirs(fromPoint(e));
    });
    this.dpad.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.dpadPointer) return;
      setDirs(fromPoint(e));
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== this.dpadPointer) return;
      this.dpadPointer = null;
      setDirs(new Set());
      const nub = this.dpad.querySelector<HTMLElement>('.dpad-nub');
      if (nub) nub.style.transform = '';
    };
    this.dpad.addEventListener('pointerup', end);
    this.dpad.addEventListener('pointercancel', end);
    this.dpad.addEventListener('lostpointercapture', end);
  }

  /** Button size multiplier (0.8-1.4) and left-handed layout (A/B on the left). */
  configure(scale: number, leftHanded: boolean) {
    document.documentElement.style.setProperty('--btn-scale', String(scale));
    document.body.classList.toggle('lefty', leftHanded);
  }

  show() { this.root.classList.remove('hidden'); }
  hide() { this.root.classList.add('hidden'); }
}
