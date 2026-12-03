/* Pointer fallback: a swipe / mouse flick produces the same body-space samples as the wrist, so it goes
   through the SAME swing detector. The screen is mapped to body space with the player's "chest" at 65%
   of the screen height. Pure helpers + a tiny DOM binder. */

/** Converts a pointer position to a body-space sample. */
export function pointerToSample(px, py, t, w, h, hand = 'right') {
  const unit = 0.7 * Math.min(w, h);        // pixels per shoulder width
  const cy = 0.65 * h;
  const x = (px - w / 2) / unit;
  return { t, x, y: (cy - py) / unit, vis: 1, noseY: (cy - 0.28 * h) / unit };
}

/** Binds pointer events on an element. `onSample(sample)` is called for every move while pressed. */
export function bindPointer(el, onSample, now = () => performance.now()) {
  let down = false;
  const rect = () => el.getBoundingClientRect();
  const emit = (e) => { const r = rect(); onSample(pointerToSample(e.clientX - r.left, e.clientY - r.top, now(), r.width, r.height)); };
  const d = (e) => { down = true; emit(e); };
  const m = (e) => { if (down) emit(e); };
  const u = (e) => { if (down) { emit(e); down = false; onSample({ flush: true, t: now() }); } };
  el.addEventListener('pointerdown', d); el.addEventListener('pointermove', m);
  el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u);
  return () => { el.removeEventListener('pointerdown', d); el.removeEventListener('pointermove', m); el.removeEventListener('pointerup', u); el.removeEventListener('pointercancel', u); };
}
