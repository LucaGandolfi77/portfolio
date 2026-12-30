/* Streaming — Cinema Prism stage: live Three.js viewer with 36-frame turntable and still fallback */
import { Turntable } from './cinema.js';
import { STATE_ART, TURNTABLE_COUNT } from './config.js';

function hasHardwareWebGL() {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext?.();
    return !/swiftshader|llvmpipe|software/i.test(name);
  } catch (e) {
    return false;
  }
}

export function createCinemaStage({ stageEl, imgEl, hintEl, onMode, onState } = {}) {
  const root = stageEl || document.querySelector('#cinemaStage');
  const img = imgEl || document.querySelector('#cinemaFrame');
  const hint = hintEl || document.getElementById('stageHint');
  if (!root || !img) return { setState() {}, setActive() {}, mode: () => 'still', destroy() {} };

  let reducedMotion = false;
  let finePointer = false;
  let saveData = false;
  try { reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  try { finePointer = window.matchMedia('(pointer: fine)').matches; } catch (e) {}
  saveData = !!navigator.connection?.saveData;

  const allowMotion = !reducedMotion && !saveData;
  const allowViewer = allowMotion && finePointer && (window.innerWidth || 0) >= 900;
  let state = 'idle';
  let active = true;
  let destroyed = false;
  let viewer = null;
  let viewerReady = false;
  let viewerTried = false;
  let turntable = null;
  let dragId = null;
  let dragX = 0;

  if (allowMotion) {
    turntable = new Turntable(root, { count: TURNTABLE_COUNT }).mount();
  }

  function mode() {
    if (viewerReady) return 'webgl';
    return allowMotion ? 'frames' : 'still';
  }

  function report() {
    const m = mode();
    root.dataset.engine = m;
    if (typeof onMode === 'function') onMode(m);
  }

  function updateHint() {
    if (!hint) return;
    hint.hidden = !(active && state === 'idle' && (viewerReady || turntable));
  }

  function applyViewerState() {
    if (!viewer) return;
    try {
      viewer.setState(state);
      viewer.setActive(active && !document.hidden);
    } catch (e) {}
  }

  function setState(next) {
    state = STATE_ART[next] ? next : 'idle';
    root.dataset.state = state;
    if (viewerReady) {
      applyViewerState();
      updateHint();
      return;
    }
    if (state === 'idle') {
      root.classList.remove('is-snapshot');
      if (img) img.dataset.kind = 'turntable';
      if (turntable) {
        turntable.resumeAuto();
        turntable.show(turntable.index);
      }
    } else {
      turntable?.pauseAuto();
      root.classList.add('is-snapshot');
      if (img) {
        img.src = STATE_ART[state];
        img.dataset.kind = 'still';
      }
    }
    updateHint();
    if (typeof onState === 'function') onState(state);
  }

  function onDown(e) {
    if (!viewerReady || !active || state !== 'idle' || e.button > 0) return;
    dragId = e.pointerId;
    dragX = e.clientX;
    try { root.setPointerCapture(e.pointerId); } catch (err) {}
    root.classList.add('is-dragging');
    viewer?.setDragging(true);
  }

  function onMove(e) {
    if (!viewerReady || dragId === null || e.pointerId !== dragId) return;
    const dx = e.clientX - dragX;
    dragX = e.clientX;
    viewer?.rotateBy(-dx * 0.008);
  }

  function endDrag(e) {
    if (dragId === null || (e && e.pointerId !== undefined && e.pointerId !== dragId)) return;
    dragId = null;
    root.classList.remove('is-dragging');
    viewer?.setDragging(false);
  }

  function onKey(e) {
    if (!viewerReady || !active || state !== 'idle') return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      viewer?.rotateBy(e.key === 'ArrowRight' ? 0.22 : -0.22);
    } else if (e.key === 'Home') {
      e.preventDefault();
      viewer?.reset?.();
    }
  }

  function onVisibility() { if (viewerReady) viewer?.setActive(active && !document.hidden); }

  function bindViewer() {
    root.addEventListener('pointerdown', onDown);
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerup', endDrag);
    root.addEventListener('pointercancel', endDrag);
    root.addEventListener('lostpointercapture', endDrag);
    root.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisibility);
  }

  function tryViewer() {
    if (!allowViewer || viewerTried || destroyed || viewerReady) return;
    viewerTried = true;
    if (!hasHardwareWebGL()) return;
    import('./viewer3d.js')
      .then(({ createViewer }) => createViewer({
        container: root,
        modelUrl: './models3d/cinema-prism.glb',
        onReady: () => {
          if (destroyed) return;
          viewerReady = true;
          root.classList.add('has-viewer');
          root.classList.remove('is-snapshot');
          if (turntable) { turntable.destroy(); turntable = null; }
          bindViewer();
          applyViewerState();
          report();
          updateHint();
        }
      }))
      .then((instance) => {
        if (destroyed) { instance.dispose(); return; }
        viewer = instance;
        applyViewerState();
      })
      .catch(() => {
        viewerReady = false;
        viewer = null;
        root.classList.remove('has-viewer');
        report();
      });
  }

  const timer = setTimeout(() => {
    if (destroyed) return;
    const start = () => { if (!destroyed) tryViewer(); };
    if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1400 });
    else start();
  }, 420);

  setState('idle');
  report();
  updateHint();

  return {
    setState,
    setActive(value) {
      active = !!value;
      if (!active) endDrag();
      if (viewerReady) viewer?.setActive(active && !document.hidden);
      else if (turntable) {
        if (!active) turntable.stop();
        else if (state === 'idle' && allowMotion) turntable.resumeAuto();
      }
      updateHint();
    },
    mode,
    state: () => state,
    viewer: () => viewer,
    destroy() {
      destroyed = true;
      clearTimeout(timer);
      try { viewer?.dispose?.(); } catch (e) {}
      viewer = null;
      root.removeEventListener('pointerdown', onDown);
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerup', endDrag);
      root.removeEventListener('pointercancel', endDrag);
      root.removeEventListener('lostpointercapture', endDrag);
      root.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
      try { turntable?.destroy?.(); } catch (e) {}
      turntable = null;
    }
  };
}
