export function createInput(canvas, joyEl, knobEl, onDash) {
  const keys = new Set();
  const vec = { x: 0, y: 0 };
  let touchId = null;
  let originX = 0;
  let originY = 0;
  const maxDist = 42;

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    keys.add(k);
    if (k === ' ') {
      e.preventDefault();
      onDash?.();
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

  function updateKnob(dx, dy) {
    const d = Math.hypot(dx, dy);
    const clamped = Math.min(maxDist, d);
    const ang = Math.atan2(dy, dx);
    const kx = d > 0 ? Math.cos(ang) * clamped : 0;
    const ky = d > 0 ? Math.sin(ang) * clamped : 0;
    knobEl.style.transform = `translate(${kx}px, ${ky}px)`;
    vec.x = kx / maxDist;
    vec.y = ky / maxDist;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (touchId !== null) return;
    touchId = e.pointerId;
    originX = e.clientX;
    originY = e.clientY;
    joyEl.classList.add('active');
    updateKnob(0, 0);
  });

  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== touchId) return;
    updateKnob(e.clientX - originX, e.clientY - originY);
  });

  function endPointer(e) {
    if (e.pointerId !== touchId) return;
    touchId = null;
    joyEl.classList.remove('active');
    updateKnob(0, 0);
  }
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);

  return {
    getVector() {
      if (touchId !== null) return { x: vec.x, y: vec.y };
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      if (keys.has('w') || keys.has('arrowup')) y -= 1;
      if (keys.has('s') || keys.has('arrowdown')) y += 1;
      return { x, y };
    }
  };
}
