/* Audio Editor PWA — Blender Audio Prism turntable stage with state stills */

export const FRAME_COUNT = 24;
const frameSrc = i => `./assets/audio/turntable/audio-prism-${String(i).padStart(2, '0')}.webp`;
export const STILLS = {
  idle: './assets/audio/state-idle.webp',
  playing: './assets/audio/state-playing.webp',
  rendering: './assets/audio/state-rendering.webp',
  error: './assets/audio/state-error.webp'
};

export function stillFor(state) {
  return STILLS[state] || STILLS.idle;
}

export function createStage(root, options = {}) {
  const img = root?.querySelector('#stageModel');
  const frameEl = root?.querySelector('#stageFrame');
  const hint = root?.querySelector('#stageHint');
  const api = {
    setState() {},
    setActive() {},
    destroy() {},
    isEnabled: () => false,
    getFrame: () => 0
  };
  if (!root || !img || !frameEl) return api;

  const reducedMotion = !!options.reducedMotion
    || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const finePointer = typeof matchMedia === 'function' ? matchMedia('(pointer: fine)').matches : true;
  const saveData = !!navigator.connection?.saveData;
  const allowTurntable = !reducedMotion && finePointer && !saveData && window.innerWidth >= 860;

  let loaded = 0;
  let enabled = false;
  let failed = false;
  let active = true;
  let currentFrame = 0;
  let dragging = false;
  let dragPointer = null;
  let dragStartX = 0;
  let dragStartFrame = 0;
  let raf = 0;
  let lastStep = 0;
  let visible = true;
  let destroyed = false;

  function updateHint() {
    if (hint) hint.hidden = !(enabled && active && !dragging);
    root.dataset.turntable = enabled ? 'on' : 'off';
  }

  function show(src) {
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
    img.dataset.kind = src.includes('/turntable/') ? 'turntable' : 'still';
  }

  function applyVisual() {
    if (destroyed) return;
    if (enabled && active && !failed) show(frameSrc(currentFrame));
    else show(STILLS.idle);
    updateHint();
  }

  function stepFrame(delta) {
    currentFrame = ((currentFrame + delta) % FRAME_COUNT + FRAME_COUNT) % FRAME_COUNT;
    if (enabled && active && !failed) show(frameSrc(currentFrame));
  }

  function canAutoRotate() {
    return enabled && active && visible && !dragging && !reducedMotion && !document.hidden;
  }

  function tick(now) {
    if (destroyed) return;
    raf = requestAnimationFrame(tick);
    if (!canAutoRotate()) return;
    if (!lastStep) lastStep = now;
    if (now - lastStep >= 340) {
      lastStep = now;
      stepFrame(1);
    }
  }

  function onPointerDown(e) {
    if (!enabled || !active || e.button > 0) return;
    dragging = true;
    dragPointer = e.pointerId;
    dragStartX = e.clientX;
    dragStartFrame = currentFrame;
    try { frameEl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    frameEl.classList.add('is-dragging');
    lastStep = 0;
    updateHint();
  }

  function onPointerMove(e) {
    if (!dragging || e.pointerId !== dragPointer) return;
    const delta = Math.round((e.clientX - dragStartX) / 11);
    const next = ((dragStartFrame - delta) % FRAME_COUNT + FRAME_COUNT) % FRAME_COUNT;
    if (next !== currentFrame) {
      currentFrame = next;
      show(frameSrc(currentFrame));
    }
  }

  function endDrag(e) {
    if (!dragging || (e && dragPointer != null && e.pointerId !== dragPointer)) return;
    dragging = false;
    dragPointer = null;
    frameEl.classList.remove('is-dragging');
    lastStep = 0;
    updateHint();
  }

  function onKeyDown(e) {
    if (!enabled || !active) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      lastStep = 0;
      stepFrame(e.key === 'ArrowRight' ? 1 : -1);
    }
  }

  function onVisibility() { lastStep = 0; }

  frameEl.addEventListener('pointerdown', onPointerDown);
  frameEl.addEventListener('pointermove', onPointerMove);
  frameEl.addEventListener('pointerup', endDrag);
  frameEl.addEventListener('pointercancel', endDrag);
  frameEl.addEventListener('lostpointercapture', endDrag);
  frameEl.addEventListener('keydown', onKeyDown);
  document.addEventListener('visibilitychange', onVisibility);

  let observer = null;
  if (typeof IntersectionObserver === 'function') {
    observer = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      lastStep = 0;
    }, { threshold: 0.05 });
    observer.observe(root);
  }

  function preload() {
    if (!allowTurntable || destroyed || failed) return;
    for (let i = 0; i < FRAME_COUNT; i++) {
      const im = new Image();
      im.onload = () => {
        loaded += 1;
        if (!enabled && !failed && !destroyed && loaded >= 8) {
          enabled = true;
          lastStep = 0;
          applyVisual();
        }
      };
      im.onerror = () => {
        failed = true;
        enabled = false;
        applyVisual();
      };
      im.src = frameSrc(i);
    }
  }

  const preloadTimer = setTimeout(() => {
    if (failed || destroyed) return;
    if ('requestIdleCallback' in window) requestIdleCallback(preload, { timeout: 1400 });
    else preload();
  }, 420);

  applyVisual();
  raf = requestAnimationFrame(tick);

  return {
    setState() { applyVisual(); },
    setActive(value) {
      active = !!value;
      lastStep = 0;
      if (!active) endDrag();
      applyVisual();
    },
    getFrame() { return currentFrame; },
    isEnabled() { return enabled; },
    destroy() {
      destroyed = true;
      clearTimeout(preloadTimer);
      cancelAnimationFrame(raf);
      if (observer) observer.disconnect();
      frameEl.removeEventListener('pointerdown', onPointerDown);
      frameEl.removeEventListener('pointermove', onPointerMove);
      frameEl.removeEventListener('pointerup', endDrag);
      frameEl.removeEventListener('pointercancel', endDrag);
      frameEl.removeEventListener('lostpointercapture', endDrag);
      frameEl.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('visibilitychange', onVisibility);
      if (frameEl._lg) {
        try { frameEl._lg.ro.disconnect(); } catch (err) { /* ignore */ }
      }
    }
  };
}
