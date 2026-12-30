/* Audio Editor PWA — Audio Prism Mk II stage: live Three.js GLB, 36-frame turntable, still fallback */

export const FRAME_COUNT = 36;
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
    setState() {}, setActive() {}, setEnergy() {}, setDragging() {},
    destroy() {}, isEnabled: () => false, getFrame: () => 0, mode: () => 'still'
  };
  if (!root || !img || !frameEl) return api;

  const reducedMotion = !!options.reducedMotion
    || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const finePointer = typeof matchMedia === 'function' ? matchMedia('(pointer: fine)').matches : true;
  const saveData = !!navigator.connection?.saveData;
  const allowFrames = !reducedMotion && finePointer && !saveData && window.innerWidth >= 860;
  const allowViewer = allowFrames && typeof WebGLRenderingContext !== 'undefined';

  let enabled = false;
  let failed = false;
  let active = true;
  let currentFrame = 0;
  let stateName = 'idle';
  let dragging = false;
  let dragPointer = null;
  let dragStartX = 0;
  let dragStartFrame = 0;
  let dragLastX = 0;
  let raf = 0;
  let lastStep = 0;
  let visible = true;
  let destroyed = false;
  let viewer = null;
  let viewerReady = false;
  let viewerTried = false;
  let energy = 0;

  root.dataset.engine = 'still';

  function updateHint() {
    const drivable = active && (viewerReady || enabled);
    if (hint) hint.hidden = !(drivable && !dragging);
    root.dataset.turntable = drivable ? 'on' : 'off';
  }

  function show(src) {
    if (viewerReady) return;
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
    img.dataset.kind = src.includes('/turntable/') ? 'turntable' : 'still';
  }

  function applyVisual() {
    if (destroyed) return;
    if (viewerReady) {
      frameEl.classList.add('has-viewer');
      img.hidden = true;
      root.dataset.engine = 'webgl';
      updateHint();
      return;
    }
    frameEl.classList.remove('has-viewer');
    img.hidden = false;
    root.dataset.engine = enabled && !failed ? 'frames' : 'still';
    if (enabled && active && !failed) show(frameSrc(currentFrame));
    else show(STILLS[stateName] || STILLS.idle);
    updateHint();
  }

  function stepFrame(delta) {
    currentFrame = ((currentFrame + delta) % FRAME_COUNT + FRAME_COUNT) % FRAME_COUNT;
    if (enabled && active && !failed && !viewerReady) show(frameSrc(currentFrame));
  }

  function canAutoRotateFrames() {
    return enabled && !viewerReady && active && visible && !dragging && !reducedMotion && !document.hidden;
  }

  function tick(now) {
    if (destroyed) return;
    raf = requestAnimationFrame(tick);
    if (!canAutoRotateFrames()) return;
    if (!lastStep) lastStep = now;
    if (now - lastStep >= 360) {
      lastStep = now;
      stepFrame(1);
    }
  }

  function onPointerDown(e) {
    if (!(viewerReady || (enabled && !failed)) || !active || e.button > 0) return;
    dragging = true;
    dragPointer = e.pointerId;
    dragStartX = e.clientX;
    dragLastX = e.clientX;
    dragStartFrame = currentFrame;
    try { frameEl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    frameEl.classList.add('is-dragging');
    viewer?.setDragging(true);
    lastStep = 0;
    updateHint();
  }

  function onPointerMove(e) {
    if (!dragging || e.pointerId !== dragPointer) return;
    if (viewerReady) {
      const dx = e.clientX - dragLastX;
      dragLastX = e.clientX;
      viewer?.rotateBy(-dx * 0.008);
      return;
    }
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
    viewer?.setDragging(false);
    lastStep = 0;
    updateHint();
  }

  function onKeyDown(e) {
    if (!(viewerReady || enabled) || !active) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      lastStep = 0;
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      if (viewerReady) viewer?.rotateBy(dir * 0.22);
      else stepFrame(dir);
    }
  }

  function onVisibility() {
    lastStep = 0;
    viewer?.setActive(active && visible && !document.hidden);
  }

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
      viewer?.setActive(active && visible && !document.hidden);
    }, { threshold: 0.05 });
    observer.observe(root);
  }

  function preloadFrames() {
    if (!allowFrames || destroyed || failed || viewerReady) return;
    let done = 0;
    for (let i = 0; i < FRAME_COUNT; i++) {
      const im = new Image();
      im.onload = () => {
        done += 1;
        if (!enabled && !failed && !destroyed && !viewerReady && done >= 8) {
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

  function loadViewer() {
    if (!allowViewer || viewerTried || destroyed) return;
    viewerTried = true;
    import('./viewer3d.js')
      .then(({ createViewer }) => createViewer({
        container: frameEl,
        modelUrl: './models3d/audio-prism.glb',
        onReady: () => {
          if (destroyed) return;
          viewerReady = true;
          applyVisual();
        }
      }))
      .then(instance => {
        if (destroyed) { instance.dispose(); return; }
        viewer = instance;
        viewer.setState(stateName);
        viewer.setEnergy(energy);
        viewer.setActive(active && visible && !document.hidden);
        viewer.setDragging(false);
      })
      .catch(() => {
        viewerReady = false;
        viewer = null;
        frameEl.classList.remove('has-viewer');
        img.hidden = false;
        applyVisual();
      });
  }

  const startTimer = setTimeout(() => {
    if (failed || destroyed) return;
    const start = () => {
      if (destroyed) return;
      preloadFrames();
      loadViewer();
    };
    if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1200 });
    else start();
  }, 380);

  applyVisual();
  raf = requestAnimationFrame(tick);

  return {
    setState(next) {
      stateName = STILLS[next] ? next : 'idle';
      viewer?.setState(stateName);
      applyVisual();
    },
    setActive(value) {
      active = !!value;
      lastStep = 0;
      if (!active) endDrag();
      viewer?.setActive(active && visible && !document.hidden);
      applyVisual();
    },
    setEnergy(value) {
      energy = Math.max(0, Math.min(1, Number(value) || 0));
      viewer?.setEnergy(energy);
    },
    getFrame() { return currentFrame; },
    isEnabled() { return viewerReady || (enabled && !failed); },
    mode() { return viewerReady ? 'webgl' : (enabled && !failed ? 'frames' : 'still'); },
    destroy() {
      destroyed = true;
      clearTimeout(startTimer);
      cancelAnimationFrame(raf);
      if (observer) observer.disconnect();
      frameEl.removeEventListener('pointerdown', onPointerDown);
      frameEl.removeEventListener('pointermove', onPointerMove);
      frameEl.removeEventListener('pointerup', endDrag);
      frameEl.removeEventListener('pointercancel', endDrag);
      frameEl.removeEventListener('lostpointercapture', endDrag);
      frameEl.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('visibilitychange', onVisibility);
      try { viewer?.dispose(); } catch (err) { /* ignore */ }
      viewer = null;
      if (frameEl._lg) {
        try { frameEl._lg.ro.disconnect(); } catch (err) { /* ignore */ }
      }
    }
  };
}
