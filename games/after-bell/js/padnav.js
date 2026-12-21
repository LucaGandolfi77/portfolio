/* Gamepad in menus, dialogue, battle and the tutorial: D-pad or left stick moves the focus between buttons, A presses,
   B goes back (Esc), Start pauses (Esc). Exploration reads the pad itself (explore.js), so this stays quiet there
   unless a sheet (pause, safe room) is open. Polls only while a pad is connected. */
let raf = 0, last = {}, held = 0, heldDir = '';

const visible = (b) => !b.disabled && b.offsetParent !== null && getComputedStyle(b).visibility !== 'hidden';
function layer() {
  return document.querySelector('.tut') || document.querySelector('.sheet') || document.querySelector('.results')
    || document.querySelector('.b-targets.on') || document.querySelector('#dlg') || document.querySelector('#ui');
}
const buttons = () => [...layer().querySelectorAll('button, .say')].filter(visible);
const esc = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));

function move(d) {
  const list = buttons(); if (!list.length) return;
  const at = list.indexOf(document.activeElement);
  const n = at < 0 ? 0 : (at + d + list.length) % list.length;
  document.body.classList.add('pad-nav'); if (!list[n].matches('button')) list[n].setAttribute('tabindex', '-1'); list[n].focus();
}
function press() {
  const el = document.activeElement, list = buttons();
  if (el && el !== document.body && list.includes(el)) { el.click(); return; }
  const say = document.querySelector('#dlg .say'); if (say) { say.click(); return; }
  if (list.length) move(0);
}
function back() {
  const sheet = document.querySelector('.sheet');
  if (sheet) { [...sheet.querySelectorAll('.btn.pale')].pop()?.click(); return; }
  esc();
}

function poll(now) {
  raf = requestAnimationFrame(poll);
  const gp = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!gp) return;
  const exploring = document.querySelector('.explore') && !document.querySelector('.sheet') && !document.querySelector('.tut');
  const b = (i) => !!gp.buttons[i]?.pressed, ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
  const down = (i) => b(i) && !last[i];
  const dir = b(12) || ay < -0.6 ? 'up' : b(13) || ay > 0.6 ? 'down' : b(14) || ax < -0.6 ? 'left' : b(15) || ax > 0.6 ? 'right' : '';
  if (!exploring) {
    if (dir && (dir !== heldDir || now - held > 220)) { move(dir === 'up' || dir === 'left' ? -1 : 1); held = now; }
    if (down(0)) press();
    if (down(1)) back();
  }
  if (down(9)) esc();                                     // Start: pause in the Afterhours, back / skip elsewhere
  heldDir = dir; for (const i of [0, 1, 9]) last[i] = b(i);
}
export function installPadNav() {
  addEventListener('gamepadconnected', () => { if (!raf) raf = requestAnimationFrame(poll); });
  addEventListener('gamepaddisconnected', () => { if (![...(navigator.getGamepads?.() || [])].some(Boolean)) { cancelAnimationFrame(raf); raf = 0; } });
  addEventListener('pointerdown', () => document.body.classList.remove('pad-nav'));
}
