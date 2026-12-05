/* A tiny 3D portrait stage inside the dialogue card: the cat, a cushion,
   a rainy window, a cup of tea and the softest light in the house. */
import * as T from '../../vendor/three.js';
import { loadAnimatedCat, loadLibrary } from './assets.js';

const MOOD_CLIP = {
  cozy: 'idle', wise: 'sit', gentle: 'sit', patient: 'sit', reading: 'reading',
  curious: 'curious', happy: 'happy', excited: 'happy', playful: 'happy',
  proud: 'happy', sleepy: 'sleep', sleep: 'sleep', melancholic: 'sit',
  dreamy: 'curious', mysterious: 'curious',
};

function isWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

export async function createPortrait() {
  if (!isWebGL()) throw new Error('WebGL unavailable');
  const stage = document.getElementById('portrait-stage');
  if (!stage) throw new Error('portrait stage missing');
  const canvas = document.createElement('canvas');
  canvas.className = 'portrait-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  stage.appendChild(canvas);

  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new T.Scene();
  scene.background = new T.Color(0xf3e8d8);
  const camera = new T.PerspectiveCamera(31, 1.4, 0.1, 20);
  camera.position.set(0, 1.02, 2.55);
  camera.lookAt(0, 0.82, 0.12);

  const hemi = new T.HemisphereLight(0xf7ead7, 0x9db89b, 1.15);
  scene.add(hemi);
  const key = new T.DirectionalLight(0xffe0b0, 1.9);
  key.position.set(3, 5, 4);
  scene.add(key);
  const fill = new T.DirectionalLight(0xcfe3e8, 0.45);
  fill.position.set(-4, 2, 2);
  scene.add(fill);
  const lamp = new T.PointLight(0xffc36b, 1.1, 4.5, 2);
  lamp.position.set(1.2, 1.1, 0.5);
  scene.add(lamp);

  let propsLib = null;
  try { propsLib = await loadLibrary('props'); } catch (e) { console.warn('[portrait] props', e); }
  if (propsLib) {
    const nook = propsLib.clone('portrait_nook');
    if (nook) scene.add(nook);
  }

  const rigs = new Map();
  const loading = new Map();
  let current = null;
  let token = 0;
  let active = false;
  let last = performance.now();
  let blinkAt = 2 + Math.random() * 3;

  async function getRig(id) {
    const catId = (id === 'gatta' || id === 'leopardi') ? 'gatta' : id;
    if (rigs.has(catId)) return rigs.get(catId);
    if (!loading.has(catId)) loading.set(catId, loadAnimatedCat(catId, { castShadow: true, receiveShadow: true }));
    let rig;
    try {
      rig = await loading.get(catId);
    } catch (e) {
      loading.delete(catId);
      throw e;
    }
    loading.delete(catId);
    rig.root.scale.setScalar(0.94);
    rig.root.position.set(0, 0.01, 0.28);
    rig.root.rotation.y = 0;
    rig.root.visible = false;
    scene.add(rig.root);
    rigs.set(catId, rig);
    return rig;
  }

  function resize() {
    const w = stage.clientWidth || 240;
    const h = stage.clientHeight || 140;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    canvas.style.width = '100%';
    canvas.style.height = '100%';
  }

  async function show(id, mood = 'idle') {
    const my = ++token;
    const rig = await getRig(id).catch(e => { console.warn('[portrait] cat', id, e); return null; });
    if (!rig || my !== token) {
      if (my === token) {
        for (const [, r] of rigs) r.root.visible = false;
        current = null;
        active = false;
        stage.classList.remove('on');
        document.body.classList.remove('has-portrait');
      }
      return;
    }
    for (const [, r] of rigs) r.root.visible = false;
    current = rig;
    rig.root.visible = true;
    const clip = MOOD_CLIP[mood] || 'idle';
    rig.play(rig.actions[clip] ? clip : 'idle', { fade: 0.25, timeScale: mood === 'melancholic' ? 0.72 : 0.92 });
    blinkAt = 1.4 + Math.random() * 2.2;
    active = true;
    stage.classList.add('on');
    document.body.classList.add('has-portrait');
    resize();
  }

  function hide() {
    token++;
    active = false;
    stage.classList.remove('on');
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (!active || !current) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    current.update(dt);
    blinkAt -= dt;
    if (blinkAt <= 0) {
      blinkAt = 4 + Math.random() * 4;
      if (!current.busy) current.play('blink', { once: true });
    }
    lamp.intensity = 1.05 + Math.sin(now * 0.004) * 0.06;
    renderer.render(scene, camera);
  }

  window.addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);
  resize();
  requestAnimationFrame(loop);

  return {
    show, hide,
    setQuality(q) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'low' ? 1.1 : 1.7));
      resize();
    },
  };
}
