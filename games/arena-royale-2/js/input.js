/* Arena Royale 2 — twin-stick touch, keyboard, mouse, action buttons and secrets */

import { G } from './state.js';
import { showToast } from './ui.js';
import { sfx, buzz } from './audio.js';
import { startConfetti } from './effects.js';
import { cycleWeapon, swapWeaponSlot, selectSlot } from './entities.js';
import { t } from './i18n.js';

const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
let secretKeys = [];
let lastKeys = [];
let chaosKeys = [];
let callbacks = {};

function showJoy(j, base) {
  if (!base) return;
  base.style.left = j.bx + 'px';
  base.style.top = j.by + 'px';
  base.classList.remove('hidden');
}
function updateJoy(j, knob) {
  if (!knob) return;
  knob.style.left = (50 + j.dx * 50) + '%';
  knob.style.top = (50 + j.dy * 50) + '%';
}
function hideJoy(j, base) {
  j.active = false;
  j.id = null;
  j.dx = 0;
  j.dy = 0;
  base?.classList.add('hidden');
}

function handleSecretKeys(e) {
  const raw = e.key.toLowerCase();
  const letter = raw.length === 1 ? raw : '';
  secretKeys.push(raw);
  if (secretKeys.length > KONAMI.length) secretKeys.shift();
  if (secretKeys.join(',') === KONAMI.join(',')) {
    secretKeys = [];
    activateLegend();
  }
  if (!letter) return;
  lastKeys.push(letter);
  if (lastKeys.length > 2) lastKeys.shift();
  if (lastKeys.join(',') === 'g,g') {
    lastKeys = [];
    showToast('GG! 🎉', 1500);
    startConfetti();
    callbacks.onSecret?.('gg');
  }
  chaosKeys.push(letter);
  if (chaosKeys.length > 5) chaosKeys.shift();
  if (chaosKeys.join('') === 'chaos') {
    chaosKeys = [];
    callbacks.onChaos?.();
  }
}

function activateLegend() {
  if (G.phase !== 'playing') return;
  G.legendT = 20;
  G.legendUsed = true;
  document.getElementById('hud')?.classList.add('legend');
  document.getElementById('weaponBox')?.classList.add('legend-mode');
  showToast(t('legendOn'), 2200);
  sfx(880, 0.6, 'sawtooth', 0.08);
  buzz([60, 40, 60]);
  callbacks.onSecret?.('konami');
}

function pressAction(name) {
  if (G.phase !== 'playing') return;
  G.input.actions[name] = true;
}

export function initInput(cb) {
  callbacks = cb || {};
  const { joyMove, joyAim, keys } = G.input;

  window.addEventListener('pointerdown', e => {
    if (G.phase !== 'playing') return;
    callbacks.onAudio?.();
    const target = e.target;
    if (target && typeof target.closest === 'function' && target.closest('#hud, #toast')) return;
    const touch = e.pointerType === 'touch';
    if (touch) {
      if (e.clientX < window.innerWidth * 0.5) {
        if (joyMove.active) return;
        Object.assign(joyMove, { active: true, id: e.pointerId, bx: e.clientX, by: e.clientY });
        showJoy(joyMove, document.getElementById('joyBase'));
      } else {
        if (joyAim.active) return;
        Object.assign(joyAim, { active: true, id: e.pointerId, bx: e.clientX, by: e.clientY });
        showJoy(joyAim, document.getElementById('joyBase2'));
      }
    } else {
      G.input.mouseUsed = true;
      G.input.mouseDown = true;
      G.input.mouseX = e.clientX;
      G.input.mouseY = e.clientY;
      const cross = document.getElementById('crosshair');
      cross?.classList.remove('hidden');
      if (cross) { cross.style.left = e.clientX + 'px'; cross.style.top = e.clientY + 'px'; }
    }
  });

  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') {
      if (joyMove.active && e.pointerId === joyMove.id) {
        const dx = e.clientX - joyMove.bx, dy = e.clientY - joyMove.by;
        const d = Math.hypot(dx, dy);
        const m = Math.min(d, joyMove.rad);
        joyMove.dx = d > 1 ? (dx / d) * (m / joyMove.rad) : 0;
        joyMove.dy = d > 1 ? (dy / d) * (m / joyMove.rad) : 0;
        updateJoy(joyMove, document.getElementById('joyKnob'));
      } else if (joyAim.active && e.pointerId === joyAim.id) {
        const dx = e.clientX - joyAim.bx, dy = e.clientY - joyAim.by;
        const d = Math.hypot(dx, dy);
        const m = Math.min(d, joyAim.rad);
        joyAim.dx = d > 1 ? (dx / d) * (m / joyAim.rad) : 0;
        joyAim.dy = d > 1 ? (dy / d) * (m / joyAim.rad) : 0;
        updateJoy(joyAim, document.getElementById('joyKnob2'));
      }
    } else {
      G.input.mouseX = e.clientX;
      G.input.mouseY = e.clientY;
      if (G.input.mouseUsed) {
        const cross = document.getElementById('crosshair');
        cross?.classList.remove('hidden');
        if (cross) { cross.style.left = e.clientX + 'px'; cross.style.top = e.clientY + 'px'; }
      }
    }
  });

  const release = e => {
    if (e.pointerType === 'touch') {
      if (joyMove.active && e.pointerId === joyMove.id) hideJoy(joyMove, document.getElementById('joyBase'));
      if (joyAim.active && e.pointerId === joyAim.id) hideJoy(joyAim, document.getElementById('joyBase2'));
    } else G.input.mouseDown = false;
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  window.addEventListener('keydown', e => {
    const key = e.key.toLowerCase();
    const playing = G.phase === 'playing';
    if (key === 'arrowup' || key === 'w') keys.up = true;
    if (key === 'arrowdown' || key === 's') keys.down = true;
    if (key === 'arrowleft' || key === 'a') keys.left = true;
    if (key === 'arrowright' || key === 'd') keys.right = true;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(key)) e.preventDefault();
    if (playing && !e.repeat) {
      if (key === 'q') cycleWeapon();
      if (key === 'tab') swapWeaponSlot();
      if (key === '1') selectSlot(0);
      if (key === '2') selectSlot(1);
      if (key === ' ' || key === 'shift') pressAction('dash');
      if (key === 'g') pressAction('grenade');
      if (key === 'h' || key === 'e') pressAction('medkit');
    }
    if (key === 'escape' || key === 'p') callbacks.onPause?.();
    handleSecretKeys(e);
  });
  window.addEventListener('keyup', e => {
    const key = e.key.toLowerCase();
    if (key === 'arrowup' || key === 'w') keys.up = false;
    if (key === 'arrowdown' || key === 's') keys.down = false;
    if (key === 'arrowleft' || key === 'a') keys.left = false;
    if (key === 'arrowright' || key === 'd') keys.right = false;
  });

  document.getElementById('switchBtn')?.addEventListener('click', () => { if (G.phase === 'playing') cycleWeapon(); });
  document.getElementById('slot0')?.addEventListener('click', () => { if (G.phase === 'playing') selectSlot(0); });
  document.getElementById('slot1')?.addEventListener('click', () => { if (G.phase === 'playing') selectSlot(1); });
  document.getElementById('dashBtn')?.addEventListener('click', () => pressAction('dash'));
  document.getElementById('grenadeBtn')?.addEventListener('click', () => pressAction('grenade'));
  document.getElementById('medkitBtn')?.addEventListener('click', () => pressAction('medkit'));
}

export function resetInputVisuals() {
  document.getElementById('joyBase')?.classList.add('hidden');
  document.getElementById('joyBase2')?.classList.add('hidden');
  document.getElementById('crosshair')?.classList.add('hidden');
  for (const stick of [G.input.joyMove, G.input.joyAim]) {
    stick.active = false; stick.id = null; stick.dx = 0; stick.dy = 0;
  }
}
