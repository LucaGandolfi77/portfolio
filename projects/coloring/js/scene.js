/* Coloring Studio — Color Atelier Mk II: live Three.js GLB, 36-frame turntable, still fallback */

export const FRAME_COUNT = 36;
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
  const api = {
    setState() {}, setActive() {}, setColor() {}, setPalette() {},
    destroy() {}, isEnabled: () => false, getFrame: () => 0, mode: () => 'still'
  };
  if (!root || !art || !img) return api;

  const reducedMotion = !!options.reducedMotion;
  const fine = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
  const saveData = !!navigator.connection?.saveData;
  const allowTurntable = !reducedMotion && fine && !saveData && (window.innerWidth || 0) >= 900;
  const allowViewer = allowTurntable && typeof WebGLRenderingContext !== 'undefined';

  let enabled = false;
  let failed = false;
  let loaded = 0;
  let active = true;
  let state = 'idle';
  let current = 0;
  let color = '#e63946';
  let palette = [];
  let dragging = false;
  let dragId = null;
  let dragX = 0;
  let dragLastX = 0;
  let dragFrame = 0;
  let destroyed = false;
  let viewer = null;
  let viewerReady = false;
  let viewerTried = false;

  root.dataset.engine = 'still';

  function updateHint() {
    const drivable = active && state === 'idle' && (viewerReady || enabled);
    if (hint) hint.hidden = !(drivable && !dragging);
    root.dataset.turntable = (viewerReady || enabled) ? 'on' : 'off';
  }

  function show(src) {
    if (viewerReady) return;
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
    img.dataset.kind = src.includes('/turntable/') ? 'turntable' : 'still';
  }

  function apply() {
    if (destroyed) return;
    if (viewerReady) {
      art.classList.add('has-viewer');
      img.hidden = true;
      root.dataset.engine = 'webgl';
      updateHint();
      return;
    }
    art.classList.remove('has-viewer');
    img.hidden = false;
    root.dataset.engine = enabled && !failed ? 'frames' : 'still';
    if (enabled && active && state === 'idle' && !failed) show(frameSrc(current));
    else show(STILLS[state] || STILLS.idle);
    updateHint();
  }

  function step(delta) {
    current = ((current + delta) % FRAME_COUNT + FRAME_COUNT) % FRAME_COUNT;
    if (enabled && active && state === 'idle' && !failed && !viewerReady) show(frameSrc(current));
  }

  function onDown(e) {
    if (!(viewerReady || (enabled && !failed)) || !active || state !== 'idle' || e.button > 0) return;
    dragging = true;
    dragId = e.pointerId;
    dragX = e.clientX;
    dragLastX = e.clientX;
    dragFrame = current;
    try { art.setPointerCapture(e.pointerId); } catch (error) {}
    art.classList.add('is-dragging');
    viewer?.setDragging(true);
    updateHint();
  }

  function onMove(e) {
    if (!dragging || e.pointerId !== dragId) return;
    if (viewerReady) {
      const dx = e.clientX - dragLastX;
      dragLastX = e.clientX;
      viewer?.rotateBy(-dx * 0.008);
      return;
    }
    const delta = Math.round((e.clientX - dragX) / 11);
    const next = ((dragFrame - delta) % FRAME_COUNT + FRAME_COUNT) % FRAME_COUNT;
    if (next !== current) { current = next; show(frameSrc(current)); }
  }

  function endDrag(e) {
    if (!dragging || (e && dragId != null && e.pointerId !== dragId)) return;
    dragging = false;
    dragId = null;
    art.classList.remove('is-dragging');
    viewer?.setDragging(false);
    updateHint();
  }

  function onKey(e) {
    if (!(viewerReady || enabled) || !active || state !== 'idle') return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      if (viewerReady) viewer?.rotateBy(dir * 0.2);
      else step(dir);
    }
  }

  function onVisibility() {
    viewer?.setActive(active && !document.hidden);
  }

  art.addEventListener('pointerdown', onDown);
  art.addEventListener('pointermove', onMove);
  art.addEventListener('pointerup', endDrag);
  art.addEventListener('pointercancel', endDrag);
  art.addEventListener('lostpointercapture', endDrag);
  art.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisibility);

  function preloadFrames() {
    if (!allowTurntable || destroyed || failed || viewerReady) return;
    for (let i = 0; i < FRAME_COUNT; i += 1) {
      const im = new Image();
      im.onload = () => {
        loaded += 1;
        if (!enabled && !failed && !destroyed && !viewerReady && loaded >= 8) {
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

  function hasHardwareWebGL() {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return false;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
      gl.getExtension('WEBGL_lose_context')?.loseContext?.();
      return !/swiftshader|llvmpipe|software/i.test(name);
    } catch (error) {
      return false;
    }
  }

  function loadViewer() {
    if (!allowViewer || viewerTried || destroyed) return;
    viewerTried = true;
    if (!hasHardwareWebGL()) return;
    import('./viewer3d.js')
      .then(({ createViewer }) => createViewer({
        container: art,
        modelUrl: './models3d/coloring-studio.glb',
        onReady: () => {
          if (destroyed) return;
          viewerReady = true;
          apply();
        }
      }))
      .then((instance) => {
        if (destroyed) { instance.dispose(); return; }
        viewer = instance;
        viewer.setState(state);
        viewer.setColor(color);
        if (palette.length) viewer.setPalette(palette);
        viewer.setActive(active && !document.hidden);
        viewer.setDragging(false);
      })
      .catch(() => {
        viewerReady = false;
        viewer = null;
        art.classList.remove('has-viewer');
        img.hidden = false;
        apply();
      });
  }

  const preloadTimer = setTimeout(() => {
    if (destroyed) return;
    const start = () => {
      if (destroyed) return;
      preloadFrames();
      loadViewer();
    };
    if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1300 });
    else start();
  }, 420);

  apply();

  return {
    setState(next) {
      state = ['idle', 'active', 'saved', 'error'].includes(next) ? next : 'idle';
      viewer?.setState(state);
      apply();
    },
    setActive(value) {
      active = !!value;
      if (!active) endDrag();
      viewer?.setActive(active && !document.hidden);
      apply();
    },
    setColor(next) {
      if (typeof next === 'string' && /^#[0-9a-f]{6}$/i.test(next)) {
        color = next;
        viewer?.setColor(color);
      }
    },
    setPalette(list) {
      if (!Array.isArray(list)) return;
      palette = list.slice();
      viewer?.setPalette(palette);
    },
    getFrame() { return current; },
    isEnabled() { return viewerReady || (enabled && !failed); },
    mode() { return viewerReady ? 'webgl' : (enabled && !failed ? 'frames' : 'still'); },
    destroy() {
      destroyed = true;
      clearTimeout(preloadTimer);
      art.removeEventListener('pointerdown', onDown);
      art.removeEventListener('pointermove', onMove);
      art.removeEventListener('pointerup', endDrag);
      art.removeEventListener('pointercancel', endDrag);
      art.removeEventListener('lostpointercapture', endDrag);
      art.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
      try { viewer?.dispose(); } catch (error) {}
      viewer = null;
    }
  };
}
