/* Walkie Talkie — Blender turntable stage with state stills and graceful fallback */

export const FRAME_COUNT = 24;
const frameSrc = i => `./assets/walkie/turntable/walkie-${String(i).padStart(2, '0')}.webp`;
const STILLS = {
  listening: './assets/walkie/state-listening.webp',
  tx: './assets/walkie/state-tx.webp',
  rx: './assets/walkie/state-rx.webp'
};
const IDLE_STATES = new Set(['offline', 'listening', 'connected']);

export function createStage(el, options = {}) {
  const img = el.querySelector('#stageModel');
  const frameEl = el.querySelector('#stageFrame');
  const hint = el.querySelector('#stageHint');
  if (!el || !img || !frameEl) return { setState() {}, destroy() {} };

  const reducedMotion = !!options.reducedMotion;
  const finePointer = typeof matchMedia === 'function' ? matchMedia('(pointer: fine)').matches : true;
  const saveData = !!navigator.connection?.saveData;
  const allowTurntable = !reducedMotion && finePointer && !saveData && window.innerWidth >= 760;

  const frames = [];
  let loaded = 0, framesReady = false, enabled = false, failed = false;
  let currentFrame = 0, desiredState = 'offline';
  let dragging = false, dragPointer = null, dragStartX = 0, dragStartFrame = 0;
  let raf = 0, lastStep = 0, visible = true, destroyed = false;

  function updateHint() {
    if (hint) hint.hidden = !enabled || dragging;
    el.dataset.turntable = enabled ? 'on' : 'off';
  }

  function show(src) {
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
    img.dataset.kind = src.includes('turntable') ? 'turntable' : 'still';
  }

  function applyVisual() {
    if (destroyed) return;
    let key = 'listening';
    if (desiredState === 'transmitting' || desiredState === 'tx') key = 'tx';
    else if (desiredState === 'receiving' || desiredState === 'rx') key = 'rx';
    if (enabled && IDLE_STATES.has(desiredState) && !failed) {
      show(frameSrc(currentFrame));
    } else {
      show(STILLS[key]);
    }
    updateHint();
  }

  function stepFrame(delta) {
    currentFrame = ((currentFrame + delta) % FRAME_COUNT + FRAME_COUNT) % FRAME_COUNT;
    if (enabled && IDLE_STATES.has(desiredState) && !failed) show(frameSrc(currentFrame));
  }

  function canAutoRotate() {
    return enabled && visible && !dragging && !reducedMotion && IDLE_STATES.has(desiredState) && !document.hidden;
  }

  function tick(now) {
    if (destroyed) return;
    raf = requestAnimationFrame(tick);
    if (!canAutoRotate()) return;
    if (!lastStep) lastStep = now;
    if (now - lastStep >= 320) {
      lastStep = now;
      stepFrame(1);
    }
  }

  function onPointerDown(e) {
    if (!enabled || e.button > 0) return;
    dragging = true;
    dragPointer = e.pointerId;
    dragStartX = e.clientX;
    dragStartFrame = currentFrame;
    try { frameEl.setPointerCapture(e.pointerId); } catch (err) {}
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
    if (!enabled) return;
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
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      visible = entries.some(x => x.isIntersecting);
      lastStep = 0;
    }, { threshold: 0.05 });
    observer.observe(el);
  }

  function preload() {
    if (!allowTurntable) return;
    for (let i = 0; i < FRAME_COUNT; i++) {
      const im = new Image();
      im.onload = () => {
        loaded++;
        frames[i] = true;
        if (!enabled && !destroyed && !failed && loaded >= 8) {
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

  function startPreload() {
    if (reducedMotion) return;
    if ('requestIdleCallback' in window) requestIdleCallback(preload, { timeout: 1200 });
    else setTimeout(preload, 500);
  }

  applyVisual();
  raf = requestAnimationFrame(tick);
  const preloadTimer = setTimeout(startPreload, 350);

  return {
    setState(state) {
      desiredState = state || 'offline';
      lastStep = 0;
      applyVisual();
    },
    getFrame() { return currentFrame; },
    isEnabled() { return enabled; },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      clearTimeout(preloadTimer);
      observer?.disconnect();
      frameEl.removeEventListener('pointerdown', onPointerDown);
      frameEl.removeEventListener('pointermove', onPointerMove);
      frameEl.removeEventListener('pointerup', endDrag);
      frameEl.removeEventListener('pointercancel', endDrag);
      frameEl.removeEventListener('lostpointercapture', endDrag);
      frameEl.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('visibilitychange', onVisibility);
    }
  };
}
