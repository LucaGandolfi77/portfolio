// Dual-thumb multi-touch controls built on Pointer Events: every control tracks its own pointer,
// so steering, looking around and firing work at the same time. Keyboard for desktop.
import { $ } from './dom.ts';

export interface ControlState {
  rudder: number;          // -1 port .. 1 starboard
  firing: boolean;         // FIRE held down
  dragX: number;           // accumulated look movement since last read, in CSS pixels
  dragY: number;
}

export interface ControlActions {
  gear(index: number): void;
  gearStep(delta: number): void;
  weapon(w: 'cannon' | 'missile'): void;
  toggleWeapon(): void;
  zoom(): void;
  flare(): void;
  fireDown(): void;
  pause(): void;
}

export function bindControls(actions: ControlActions): ControlState & { release(): void } {
  const state = { rudder: 0, firing: false, dragX: 0, dragY: 0, release };
  const held = { port: false, starboard: false, keyPort: false, keyStarboard: false, fireTouch: false, fireKey: false };
  const sync = () => {
    state.rudder = (held.starboard || held.keyStarboard ? 1 : 0) - (held.port || held.keyPort ? 1 : 0);
    state.firing = held.fireTouch || held.fireKey;
  };

  function hold(el: HTMLElement, on: () => void, off: () => void): void {
    const pointers = new Set<number>();
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
      pointers.add(e.pointerId);
      el.classList.add('down');
      on();
      sync();
    });
    const end = (e: PointerEvent) => {
      if (!pointers.delete(e.pointerId) || pointers.size) return;
      el.classList.remove('down');
      off();
      sync();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', end);
  }

  const tap = (el: HTMLElement, run: () => void) => hold(el, run, () => {});

  hold($('rudder-port'), () => { held.port = true; }, () => { held.port = false; });
  hold($('rudder-starboard'), () => { held.starboard = true; }, () => { held.starboard = false; });
  hold($('fire'), () => { held.fireTouch = true; actions.fireDown(); }, () => { held.fireTouch = false; });
  document.querySelectorAll<HTMLElement>('[data-gear]').forEach((b) => tap(b, () => actions.gear(Number(b.dataset.gear))));
  tap($('weapon-cannon'), () => actions.weapon('cannon'));
  tap($('weapon-missile'), () => actions.weapon('missile'));
  tap($('zoom'), actions.zoom);
  tap($('flare'), actions.flare);
  tap($('pause'), actions.pause);

  // Look / aim: any finger on the open water.
  const pad = $('aimpad');
  const drags = new Map<number, { x: number; y: number }>();
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { pad.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
    drags.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  pad.addEventListener('pointermove', (e) => {
    const last = drags.get(e.pointerId);
    if (!last) return;
    state.dragX += e.clientX - last.x;
    state.dragY += e.clientY - last.y;
    last.x = e.clientX;
    last.y = e.clientY;
  });
  const lift = (e: PointerEvent) => drags.delete(e.pointerId);
  pad.addEventListener('pointerup', lift);
  pad.addEventListener('pointercancel', lift);
  pad.addEventListener('wheel', (e) => { state.dragY += e.deltaY * 0.25; }, { passive: true });

  window.addEventListener('keydown', (e) => {
    if (document.body.dataset.screen !== 'battle') return;
    const key = e.key.toLowerCase();
    if (key === 'a' || key === 'arrowleft') held.keyPort = true;
    else if (key === 'd' || key === 'arrowright') held.keyStarboard = true;
    else if (key === ' ') {
      e.preventDefault();
      if (!e.repeat) actions.fireDown();
      held.fireKey = true;
    } else if (e.repeat) return;
    else if (key === 'w' || key === 'arrowup') actions.gearStep(1);
    else if (key === 's' || key === 'arrowdown') actions.gearStep(-1);
    else if (key === 'z') actions.zoom();
    else if (key === 'f') actions.flare();
    else if (key === 'q') actions.toggleWeapon();
    else if (key === '1') actions.weapon('cannon');
    else if (key === '2') actions.weapon('missile');
    else if (key === 'escape' || key === 'p') actions.pause();
    sync();
  });
  window.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    if (key === 'a' || key === 'arrowleft') held.keyPort = false;
    else if (key === 'd' || key === 'arrowright') held.keyStarboard = false;
    else if (key === ' ') held.fireKey = false;
    sync();
  });

  function release(): void {
    held.port = held.starboard = held.keyPort = held.keyStarboard = held.fireTouch = held.fireKey = false;
    drags.clear();
    state.dragX = state.dragY = 0;
    document.querySelectorAll('.down').forEach((el) => el.classList.remove('down'));
    sync();
  }
  window.addEventListener('blur', release);
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  return state;
}
