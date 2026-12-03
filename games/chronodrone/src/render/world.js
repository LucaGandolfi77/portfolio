/* The three.js hangar: the menu backdrop and the look-around preview. */
import level from '../worlds/hangar.js';
import { makeCrack, makeDrone, makeGate, makeHangar } from './fallback.js';
import { pickQuality } from './quality.js';

export async function createWorld(canvas) {
  const T = await import('../../vendor/three.js');
  const quality = pickQuality({
    width: innerWidth, height: innerHeight, dpr: devicePixelRatio || 1,
    coarse: matchMedia('(pointer: coarse)').matches, cores: navigator.hardwareConcurrency
  });
  const renderer = new T.WebGLRenderer({ canvas, antialias: quality.antialias });
  renderer.setPixelRatio(quality.pixelRatio);
  const scene = new T.Scene();
  scene.background = new T.Color(0x070b18);
  scene.fog = new T.Fog(0x070b18, 30, 90);
  const camera = new T.PerspectiveCamera(65, 1, 0.05, 200);

  scene.add(new T.HemisphereLight(0xbfd4ff, 0x1a1430, 1.6));
  const sun = new T.DirectionalLight(0xfff0d6, 1.4);
  sun.position.set(8, 18, 10);
  scene.add(sun);
  const portalLight = new T.PointLight(0x8fb8ff, 220, 45);
  portalLight.position.set(level.crack.x, level.crack.y, level.crack.z + 3);
  scene.add(portalLight);

  scene.add(makeHangar(T, level));
  for (const g of level.gates) {
    const gate = makeGate(T);
    gate.position.set(g.x, g.y, g.z);
    gate.rotation.y = g.yaw;
    scene.add(gate);
  }
  const { crack, rings, core } = makeCrack(T);
  crack.position.set(level.crack.x, level.crack.y, level.crack.z);
  scene.add(crack);
  const { drone, props } = makeDrone(T);
  drone.scale.setScalar(5);      // shown large: a hologram of your craft on the pad
  scene.add(drone);

  const look = { yaw: 0, pitch: 0.12, free: false };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }

  function frame(seconds) {
    const t = calm.matches ? 0 : seconds;
    const hover = level.spawn.y + 1.35 + Math.sin(t * 2.1) * 0.12;
    drone.position.set(level.spawn.x, hover, level.spawn.z - 3);
    drone.rotation.set(Math.sin(t * 1.3) * 0.08, t * 0.4 + 0.6, Math.sin(t * 1.7) * 0.07);
    for (const [i, p] of props.entries()) p.rotation.y = t * (i % 3 ? 41 : -37);
    for (const [i, r] of rings.entries()) r.rotation.z = t * (i % 2 ? -0.5 : 0.35) * (1 + i * 0.3);
    core.scale.y = 1 + Math.sin(t * 3) * 0.12;
    // a tall screen needs to stand further back to keep the room in view
    const back = camera.aspect < 1 ? 5 : 0;
    const yaw = look.free ? look.yaw : Math.sin(t * 0.12) * 0.35;
    camera.position.set(Math.sin(yaw) * (8 + back), 3.2 + (look.free ? look.pitch * 6 : 0), level.spawn.z - 3 + Math.cos(yaw) * (8 + back));
    camera.lookAt(0, 2.6, 0);
    renderer.render(scene, camera);
  }

  addEventListener('resize', resize);
  resize();
  return { frame, look, quality };
}
