/* Coloring Studio — Blender glass art desk: idle turntable on desktop, state stills everywhere. */

export const FRAME_COUNT = 24;
const frameSrc = (i) => `./assets/blender/turntable/colorstudio-${String(i).padStart(2, '0')}.webp`;
export const STILLS = {
  idle: './assets/blender/state-idle.webp',
  active: './assets/blender/state-active.webp',
  saved: './assets/blender/state-saved.webp',
  error: './assets/blender/state-error.webp'
};

export function createScene(stage, options = {}) {
  const root = stage || null;
  const art = root?.querySelector('#sceneArt');
  const img = root?.querySelector('#sceneModel');
  const hint = root?.querySelector('#sceneHint');
  if (!root || !art || !img) {
    return { setState() {}, setActive() {}, destroy() {}, isEnabled: () => false, getFrame: () => 0 };
  }

  const reducedMotion = !!options.reducedMotion;
  const fine = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
  const saveData = !!navigator.connection?.saveData;
  const allowTurntable = !reducedMotion && fine && !saveData && (window.innerWidth || 0) >= 900;

  let enabled = false;
  let failed = false;
  let loaded = 0;
  let active = true;
  let state = 'idle';
  let current = 0;
  let dragging = false;
  let dragId = null;
  let dragX = 0;
  let dragFrame = 0;
  let destroyed = false;

  function updateHint() {
    if (hint) hint.hidden = !(enabled && active && state === 'idle' && !dragging);
    root.dataset.turntable = enabled ? 'on' : 'off';
  }

  function show(src) {
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
    img.dataset.kind = src.includes('/turntable/') ? 'turntable' : 'still';
  }

  function apply() {
    if (destroyed) return;
    if (enabled && active && state === 'idle' && !failed) show(frameSrc(current));
    else show(STILLS[state] || STILLS.idle);
    updateHint();
  }

  function step(delta) {
    current = ((current + delta) % FRAME_COUNT + FRAME_COUNT) % FRAME_COUNT;
    if (enabled && active && state === 'idle' && !failed) show(frameSrc(current));
  }

  function onDown(e) {
    if (!enabled || !active || state !== 'idle' || e.button > 0) return;
    dragging = true;
    dragId = e.pointerId;
    dragX = e.clientX;
    dragFrame = current;
    try { art.setPointerCapture(e.pointerId); } catch (error) {}
    art.classList.add('is-dragging');
    updateHint();
  }

  function onMove(e) {
    if (!dragging || e.pointerId !== dragId) return;
    const delta = Math.round((e.clientX - dragX) / 11);
    const next = ((dragFrame - delta) % FRAME_COUNT + FRAME_COUNT) % FRAME_COUNT;
    if (next !== current) { current = next; show(frameSrc(current)); }
  }

  function endDrag(e) {
    if (!dragging || (e && dragId != null && e.pointerId !== dragId)) return;
    dragging = false;
    dragId = null;
    art.classList.remove('is-dragging');
    updateHint();
  }

  function onKey(e) {
    if (!enabled || !active || state !== 'idle') return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      step(e.key === 'ArrowRight' ? 1 : -1);
    }
  }

  art.addEventListener('pointerdown', onDown);
  art.addEventListener('pointermove', onMove);
  art.addEventListener('pointerup', endDrag);
  art.addEventListener('pointercancel', endDrag);
  art.addEventListener('lostpointercapture', endDrag);
  art.addEventListener('keydown', onKey);

  function preload() {
    if (!allowTurntable) return;
    for (let i = 0; i < FRAME_COUNT; i += 1) {
      const im = new Image();
      im.onload = () => {
        loaded += 1;
        if (!enabled && !failed && !destroyed && loaded >= 8) {
          enabled = true;
          apply();
        }
      };
      im.onerror = () => {
        failed = true;
        enabled = false;
        apply();
      };
      im.src = frameSrc(i);
    }
  }

  const preloadTimer = setTimeout(() => {
    if ('requestIdleCallback' in window) requestIdleCallback(preload, { timeout: 1400 });
    else preload();
  }, 450);

  apply();

  return {
    setState(next) {
      state = ['idle', 'active', 'saved', 'error'].includes(next) ? next : 'idle';
      apply();
    },
    setActive(value) {
      active = !!value;
      if (!active) endDrag();
      apply();
    },
    getFrame() { return current; },
    isEnabled() { return enabled; },
    destroy() {
      destroyed = true;
      clearTimeout(preloadTimer);
      art.removeEventListener('pointerdown', onDown);
      art.removeEventListener('pointermove', onMove);
      art.removeEventListener('pointerup', endDrag);
      art.removeEventListener('pointercancel', endDrag);
      art.removeEventListener('lostpointercapture', endDrag);
      art.removeEventListener('keydown', onKey);
    }
  };
}
