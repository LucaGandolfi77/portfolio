/* I DUE LUMI — Input tastiera + gamepad + touch (pulsanti e joystick sul canvas) */
const INPUT = {
  up: false, down: false, left: false, right: false,
  a: false, b: false, start: false,
  ax: 0, ay: 0
};

const keyState = { up: false, down: false, left: false, right: false, a: false, b: false, start: false };
const touchState = { up: false, down: false, left: false, right: false, a: false, b: false, start: false, ax: 0, ay: 0 };
let padState = { up: false, down: false, left: false, right: false, a: false, b: false, start: false, ax: 0, ay: 0 };

let pendingA = false, pendingB = false, pendingStart = false;
let prevA = false, prevB = false, prevStart = false;
let gpIndex = null;

function isEditableTarget(target){
  if (!target || !target.tagName) return false;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable === true;
}

function isMenuOpen(){
  return typeof document !== 'undefined' && document.body && document.body.classList.contains('menu-open');
}

function isPlaying(){
  return typeof document !== 'undefined' && document.body && document.body.classList.contains('is-playing');
}

function isGameKey(code){
  return code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight' ||
    code === 'KeyW' || code === 'KeyA' || code === 'KeyS' || code === 'KeyD' ||
    code === 'KeyZ' || code === 'Space' || code === 'KeyX' || code === 'ShiftLeft' ||
    code === 'Enter';
}

/* keyboard */
document.addEventListener('keydown', e => {
  if (isEditableTarget(e.target) || isMenuOpen() || !isPlaying()) return;
  const code = e.code;
  if (isGameKey(code)) e.preventDefault();
  if (code === 'ArrowUp' || code === 'KeyW') keyState.up = true;
  if (code === 'ArrowDown' || code === 'KeyS') keyState.down = true;
  if (code === 'ArrowLeft' || code === 'KeyA') keyState.left = true;
  if (code === 'ArrowRight' || code === 'KeyD') keyState.right = true;
  if (code === 'KeyZ' || code === 'Space') {
    if (!e.repeat) pendingA = true;
    keyState.a = true;
  }
  if (code === 'KeyX' || code === 'ShiftLeft') {
    if (!e.repeat) pendingB = true;
    keyState.b = true;
  }
  if (code === 'Enter') {
    if (!e.repeat) pendingStart = true;
    keyState.start = true;
  }
});

document.addEventListener('keyup', e => {
  const code = e.code;
  if (isPlaying() && !isMenuOpen() && !isEditableTarget(e.target) && (code === 'Space' || code === 'Enter')) {
    e.preventDefault();
  }
  if (code === 'ArrowUp' || code === 'KeyW') keyState.up = false;
  if (code === 'ArrowDown' || code === 'KeyS') keyState.down = false;
  if (code === 'ArrowLeft' || code === 'KeyA') keyState.left = false;
  if (code === 'ArrowRight' || code === 'KeyD') keyState.right = false;
  if (code === 'KeyZ' || code === 'Space') keyState.a = false;
  if (code === 'KeyX' || code === 'ShiftLeft') keyState.b = false;
  if (code === 'Enter') keyState.start = false;
});

/* gamepad */
window.addEventListener('gamepadconnected', e => { gpIndex = e.gamepad.index; });
window.addEventListener('gamepaddisconnected', () => { gpIndex = null; });

function pollGamepad(){
  padState = { up: false, down: false, left: false, right: false, a: false, b: false, start: false, ax: 0, ay: 0 };
  if (gpIndex === null) return;
  let gp = null;
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    gp = pads ? pads[gpIndex] : null;
  } catch (e) { return; }
  if (!gp) return;
  const dead = 0.3;
  const ax = gp.axes && Number.isFinite(gp.axes[0]) ? gp.axes[0] : 0;
  const ay = gp.axes && Number.isFinite(gp.axes[1]) ? gp.axes[1] : 0;
  const pressed = i => !!(gp.buttons && gp.buttons[i] && gp.buttons[i].pressed);
  padState.left = ax < -dead || pressed(14);
  padState.right = ax > dead || pressed(15);
  padState.up = ay < -dead || pressed(12);
  padState.down = ay > dead || pressed(13);
  padState.a = pressed(0);
  padState.b = pressed(1);
  padState.start = pressed(9);
  padState.ax = Math.abs(ax) > dead ? ax : 0;
  padState.ay = Math.abs(ay) > dead ? ay : 0;
}

/* touch / pointer: pulsanti */
function bindHoldButton(el, onDown, onUp){
  let pointerId = null;
  const down = e => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    if (pointerId !== null) return;
    pointerId = e.pointerId;
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    el.classList.add('is-pressed');
    onDown();
  };
  const up = e => {
    if (pointerId === null) return;
    if (e && e.pointerId !== undefined && e.pointerId !== pointerId) return;
    if (e && e.preventDefault) e.preventDefault();
    pointerId = null;
    el.classList.remove('is-pressed');
    onUp();
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('lostpointercapture', () => {
    if (pointerId !== null) {
      pointerId = null;
      el.classList.remove('is-pressed');
      onUp();
    }
  });
  el.addEventListener('contextmenu', e => e.preventDefault());
}

let touchBound = false;
function initTouch(){
  if (touchBound) return;
  touchBound = true;

  document.querySelectorAll('.dbtn').forEach(el => {
    const dir = el.dataset.dir;
    if (!dir) return;
    bindHoldButton(el,
      () => { touchState[dir] = true; },
      () => { touchState[dir] = false; }
    );
  });

  document.querySelectorAll('.abtn').forEach(el => {
    const key = el.dataset.key;
    if (!key) return;
    bindHoldButton(el,
      () => {
        touchState[key] = true;
        if (key === 'a') pendingA = true;
        if (key === 'b') pendingB = true;
        if (key === 'start') pendingStart = true;
      },
      () => { touchState[key] = false; }
    );
  });

  const canvas = document.getElementById('c');
  if (canvas){
    let touchId = null;
    let tapMode = false;
    const updateDir = t => {
      const r = canvas.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = t.clientX - cx, dy = t.clientY - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 14){
        touchState.ax = dx / Math.max(dist, 40);
        touchState.ay = dy / Math.max(dist, 40);
      } else {
        touchState.ax = 0;
        touchState.ay = 0;
      }
    };
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' || touchId !== null) return;
      e.preventDefault();
      touchId = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      const r = canvas.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
      if (dist <= 14){
        tapMode = true;
        touchState.a = true;
        pendingA = true;
      } else {
        tapMode = false;
        updateDir(e);
      }
    });
    canvas.addEventListener('pointermove', e => {
      if (e.pointerId !== touchId || tapMode) return;
      e.preventDefault();
      updateDir(e);
    });
    const endCanvasTouch = e => {
      if (e && e.pointerId !== undefined && e.pointerId !== touchId) return;
      touchId = null;
      touchState.ax = 0;
      touchState.ay = 0;
      if (tapMode){ touchState.a = false; tapMode = false; }
    };
    canvas.addEventListener('pointerup', endCanvasTouch);
    canvas.addEventListener('pointercancel', endCanvasTouch);
    canvas.addEventListener('lostpointercapture', endCanvasTouch);
  }
}

/* merge input sources */
function updateInput(){
  pollGamepad();
  INPUT.up = keyState.up || touchState.up || padState.up;
  INPUT.down = keyState.down || touchState.down || padState.down;
  INPUT.left = keyState.left || touchState.left || padState.left;
  INPUT.right = keyState.right || touchState.right || padState.right;
  INPUT.a = keyState.a || touchState.a || padState.a;
  INPUT.b = keyState.b || touchState.b || padState.b;
  INPUT.start = keyState.start || touchState.start || padState.start;

  let ax = 0, ay = 0;
  if (keyState.left || touchState.left) ax = -1;
  if (keyState.right || touchState.right) ax = 1;
  if (keyState.up || touchState.up) ay = -1;
  if (keyState.down || touchState.down) ay = 1;
  if (ax === 0 && ay === 0){
    if (Math.abs(padState.ax) > 0.15 || Math.abs(padState.ay) > 0.15){
      ax = padState.ax;
      ay = padState.ay;
    } else if (Math.abs(touchState.ax) > 0.15 || Math.abs(touchState.ay) > 0.15){
      ax = touchState.ax;
      ay = touchState.ay;
    }
  }
  INPUT.ax = ax;
  INPUT.ay = ay;
}

function justPressedA(){
  const v = pendingA || (INPUT.a && !prevA);
  prevA = INPUT.a;
  pendingA = false;
  return v;
}

function justPressedB(){
  const v = pendingB || (INPUT.b && !prevB);
  prevB = INPUT.b;
  pendingB = false;
  return v;
}

function justPressedStart(){
  const v = pendingStart || (INPUT.start && !prevStart);
  prevStart = INPUT.start;
  pendingStart = false;
  return v;
}

function clearPendingInput(){
  pendingA = pendingB = pendingStart = false;
  prevA = INPUT.a;
  prevB = INPUT.b;
  prevStart = INPUT.start;
}

function releaseAllInputs(){
  Object.keys(keyState).forEach(k => { keyState[k] = false; });
  Object.keys(touchState).forEach(k => {
    if (typeof touchState[k] === 'boolean') touchState[k] = false;
  });
  touchState.ax = 0;
  touchState.ay = 0;
  pendingA = pendingB = pendingStart = false;
  prevA = prevB = prevStart = false;
  INPUT.up = INPUT.down = INPUT.left = INPUT.right = false;
  INPUT.a = INPUT.b = INPUT.start = false;
  INPUT.ax = 0;
  INPUT.ay = 0;
}

window.addEventListener('blur', releaseAllInputs);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) releaseAllInputs();
});
