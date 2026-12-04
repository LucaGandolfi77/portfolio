/* Touch, keyboard and gamepad. Whoever moved last owns the sticks. */
import { deadzone, leftStick, neutral, padSticks, rightStick } from './sticks.js';
import { mapSticks, validMap } from './calibrate.js';
import { clamp } from '../sim/math.js';

const KEYS = { Space: 'arm', KeyR: 'reset', KeyM: 'mode', KeyC: 'camera', KeyF: 'phase', Escape: 'pause', KeyP: 'pause' };
const FLIGHT_KEYS = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const PAD = { 0: 'arm', 1: 'phase', 3: 'reset', 5: 'mode', 4: 'camera', 9: 'pause' };

export function createControls({ zones, getMode, onAction, getRadio = () => null }) {
  let state = neutral(getMode());
  let source = 'touch';
  let enabled = false;
  const held = new Set();
  const pressed = new Set();
  const fingers = new Map();

  const radius = () => Math.max(48, Math.min(innerWidth, innerHeight) * 0.17);

  function release(side) {
    if (side === 'left') {
      state.yaw = 0;
      if (getMode() === 'assist') state.throttle = 0.5;
    } else {
      state.roll = state.pitch = 0;
    }
  }

  for (const [side, zone] of Object.entries(zones)) {
    const base = zone.querySelector('.base');
    const knob = zone.querySelector('.knob');
    zone.addEventListener('pointerdown', e => {
      if (!enabled || fingers.has(side)) return;
      e.preventDefault();
      zone.setPointerCapture(e.pointerId);
      fingers.set(side, { id: e.pointerId, x: e.clientX, y: e.clientY, throttle: state.throttle });
      source = 'touch';
      const box = zone.getBoundingClientRect();
      base.style.cssText = `left:${e.clientX - box.left}px;top:${e.clientY - box.top}px;width:${radius() * 2}px;height:${radius() * 2}px;opacity:1`;
      knob.style.transform = 'translate(-50%,-50%)';
    });
    zone.addEventListener('pointermove', e => {
      const f = fingers.get(side);
      if (!f || f.id !== e.pointerId) return;
      const r = radius(), dx = e.clientX - f.x, dy = e.clientY - f.y;
      Object.assign(state, side === 'left' ? leftStick(dx, dy, r, f.throttle, getMode()) : rightStick(dx, dy, r));
      const k = Math.min(1, r / (Math.hypot(dx, dy) || 1));
      knob.style.transform = `translate(calc(-50% + ${dx * k}px),calc(-50% + ${dy * k}px))`;
    });
    const end = e => {
      const f = fingers.get(side);
      if (!f || f.id !== e.pointerId) return;
      fingers.delete(side);
      base.style.opacity = 0;
      release(side);
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
  }

  addEventListener('keydown', e => {
    if (!enabled) { if (KEYS[e.code] === 'pause') onAction('pause'); return; }
    if (e.target.closest?.('input,select')) return;
    if (FLIGHT_KEYS.has(e.code)) { e.preventDefault(); held.add(e.code); source = 'keys'; }
    else if (KEYS[e.code]) { e.preventDefault(); if (!e.repeat) onAction(KEYS[e.code]); }
  });
  addEventListener('keyup', e => held.delete(e.code));
  addEventListener('blur', () => held.clear());

  const axis = (plus, minus) => (held.has(plus) ? 1 : 0) - (held.has(minus) ? 1 : 0);

  function keyboard(dt) {
    const assist = getMode() === 'assist';
    const lift = axis('KeyW', 'KeyS');
    state.throttle = assist ? 0.5 + lift * 0.45 : clamp(state.throttle + lift * dt * 0.8, 0, 1);
    const ease = 1 - Math.exp(-dt * 14);
    for (const [name, plus, minus, scale] of [['yaw', 'KeyD', 'KeyA', 0.55], ['pitch', 'ArrowUp', 'ArrowDown', 0.55], ['roll', 'ArrowRight', 'ArrowLeft', 0.45]]) {
      state[name] += (axis(plus, minus) * scale - state[name]) * ease;
    }
  }

  function gamepad() {
    const pad = [...(navigator.getGamepads?.() ?? [])].find(Boolean);
    if (!pad) { pressed.clear(); return; }
    for (const [index, action] of Object.entries(PAD)) {
      const down = pad.buttons[index]?.pressed;
      if (down && !pressed.has(index)) { pressed.add(index); source = 'pad'; onAction(action); }
      else if (!down) pressed.delete(index);
    }
    const radio = getRadio();
    const sticks = validMap(radio) ? mapSticks(pad.axes, radio, deadzone) : padSticks(pad.axes);
    const lifted = validMap(radio) ? sticks.throttle : Math.abs(pad.axes[1] ?? 0);
    if (Math.abs(sticks.yaw) + Math.abs(sticks.roll) + Math.abs(sticks.pitch) + lifted > 0.25) source = 'pad';
    if (source === 'pad' && enabled) Object.assign(state, sticks);
  }

  return {
    /* call once per rendered frame */
    read(dt) {
      gamepad();
      if (source === 'keys' && enabled) keyboard(dt);
      return state;
    },
    reset() {
      state = neutral(getMode());
      held.clear();
      fingers.clear();
      for (const zone of Object.values(zones)) zone.querySelector('.base').style.opacity = 0;
    },
    setEnabled(on) { enabled = on; if (!on) held.clear(); },
    get source() { return source; }
  };
}
