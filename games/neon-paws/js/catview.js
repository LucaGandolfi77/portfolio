/* The little stage in the "My cat" screen: its own small renderer (the game world does not exist yet at the title), Pip on a soft
   pedestal, turning slowly; drag to turn her yourself. Everything it draws comes from look.js, the same as in the game. */
import * as THREE from '../../_vendor/three.module.js';
import { createActor, setHat } from './world.js';
import { applyLook } from './look.js';

export async function createCatView(canvas, { reduce = () => false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  scene.add(new THREE.HemisphereLight(0xfff1e2, 0xf0bccb, 1.5));
  const sun = new THREE.DirectionalLight(0xffe0b8, 1.7); sun.position.set(-2, 4, -3); scene.add(sun);
  const rim = new THREE.DirectionalLight(0xffc4dc, 0.7); rim.position.set(3, 2, 3); scene.add(rim);
  const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(120,70,90,.45)'); gr.addColorStop(1, 'rgba(120,70,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.003; scene.add(shadow);
  const actor = await createActor('models/pip.glb'); actor.play('idle'); scene.add(actor.root);
  let yaw = -0.55, drag = null, raf = 0, last = 0, look = null, meowT = 0, spin = true, idleT = 0;
  actor.root.rotation.y = yaw;

  function resize() {
    const w = canvas.clientWidth || 320, h = canvas.clientHeight || 320; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = w / h < 0.9 ? 36 : 30; camera.updateProjectionMatrix();
    camera.position.set(0, 0.55, -1.8); camera.lookAt(0, 0.33, 0);
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (!drag && spin && !reduce()) yaw += dt * 0.35;
    actor.root.rotation.y = yaw; actor.update(dt);
    if (meowT > 0) { meowT -= dt; if (meowT <= 0) actor.play('idle', { fade: 0.2 }); }
    else { idleT += dt; if (idleT > 6) { idleT = 0; actor.play('idle_look', { restart: true }); meowT = 3; } }
    renderer.render(scene, camera);
  }
  const down = (e) => { drag = { x: e.clientX, yaw }; canvas.setPointerCapture?.(e.pointerId); };
  const move = (e) => { if (drag) yaw = drag.yaw + (e.clientX - drag.x) * 0.012; };
  const up = () => { drag = null; };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  addEventListener('resize', () => { if (raf) resize(); });

  return {
    setHat(id) { setHat(actor.root, id || null); },
    setLook(l) { look = applyLook(actor.root, l); return look; },
    start() { if (raf) return; resize(); last = 0; raf = requestAnimationFrame(frame); },
    stop() { cancelAnimationFrame(raf); raf = 0; },
    meow() { actor.play('meow', { restart: true, fade: 0.1 }); meowT = 1.3; idleT = 0; },
    face() { yaw = 0; },
    get yaw() { return yaw; },
    dispose() { cancelAnimationFrame(raf); raf = 0; renderer.dispose(); },
  };
}
