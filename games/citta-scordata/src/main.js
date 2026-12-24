import { buildCity } from './data/city.js';
import { Sim } from './sim/sim.js';
import { aimCamera } from './sim/player.js';
import { DT } from './data/rules.js';
import { clamp, damp, lerp } from './core/math.js';
import { Engine } from './render/engine.js';
import { greyCity, GreyActors } from './render/grey.js';
import { Input } from './ui/input.js';
import { Hud } from './ui/hud.js';
import { Overlay } from './ui/overlay.js';

const q = new URLSearchParams(location.search), opt = { sense: 1, assist: 1, focus: true, invert: false, left: false, quality: q.get('q') || 'media', fixed: q.has('fixed') };
const canvas = document.querySelector('#view'), eng = new Engine(canvas, opt), hud = new Hud(opt), over = new Overlay(document.querySelector('#over')), input = new Input(document, canvas, opt);
const layout = buildCity(), sim = new Sim(layout, { hour: +(q.get('h') || 20.8) }); if (q.has('at')) { const [x, z] = q.get('at').split(',').map(Number); sim.player.x = x; sim.player.z = z; }
greyCity(eng, layout); const actors = new GreyActors(eng);
const cam = { x: 0, y: 0, z: 0, dist: 4.3, k: 0, fov: 58 }; const A = {};
function camera(dt) {
  const p = sim.player, aim = p.aiming ? 1 : 0; cam.k = damp(cam.k, aim, 13, dt); const k = cam.k, tall = innerHeight > innerWidth;
  aimCamera(p, input.yaw, input.pitch, Object.assign(A, { side: lerp(0.35, 0.62, k), back: lerp(4.4, 2.3, k), up: lerp(p.crouch ? 1.25 : 1.75, p.crouch ? 1.15 : 1.62, k) }));
  cam.py = damp(cam.py ?? A.y, A.y, k > 0.5 ? 30 : 12, dt);
  const o = { x: p.x, y: p.y + 1.45, z: p.z }, dx = A.x - o.x, dy = cam.py - o.y, dz = A.z - o.z, l = Math.hypot(dx, dy, dz), d = { x: dx / l, y: dy / l, z: dz / l }, hit = sim.world.ray(o, d, l + 0.25); const want = clamp(hit - 0.25, 0.5, l); cam.dist = want < cam.dist ? want : damp(cam.dist, want, 5, dt); const u = Math.min(cam.dist, l);
  eng.cam.position.set(o.x + d.x * u, o.y + d.y * u, o.z + d.z * u); eng.cam.lookAt(eng.cam.position.x + A.dx, eng.cam.position.y + A.dy, eng.cam.position.z + A.dz);
  const f = (tall ? 74 : 58) - 9 * k; if (Math.abs(f - eng.cam.fov) > 0.05) { eng.cam.fov = f; eng.cam.updateProjectionMatrix(); }
}
let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame); const ms = now - last; last = now; const dt = Math.min(ms / 1000, 0.1); eng.adapt(ms); if (!document.hidden) { acc = Math.min(acc + dt, 0.1); const inp = input.read(sim, dt); let first = true; while (acc >= DT) { if (inp.cycle) { const L = ['cannetta', 'mantice', 'argano', 'carillon']; inp.tool = L[(L.indexOf(sim.player.tool) + 1) % 4]; inp.cycle = false; } if (inp.cycleEss) { const L = ['gelo', 'olio', 'brace', 'scintilla']; inp.essence = L[(L.indexOf(sim.player.essence) + 1) % 4]; inp.cycleEss = false; } sim.step(inp); acc -= DT; if (first) { first = false; for (const k of ['dodge', 'act', 'act2', 'melee', 'crouch', 'listen', 'heal', 'tool', 'essence', 'cancel']) delete inp[k]; } } if (first) for (const k in inp) if (inp[k] === true && k !== 'fire' && k !== 'aim' && k !== 'focus' || k === 'tool' || k === 'essence') input.taps[k] = inp[k]; }
  let lamps = !eng.lampTex; for (const e of sim.drain()) { over.event(e, sim); if (e.t === 'lamp') lamps = true; if (e.t === 'gain') hud.feed(`+${e.n} ${e.k}`); if (e.t === 'down') setTimeout(() => sim.revive(), 1500); } if (lamps) eng.paintLamps(sim.lamps, layout.bounds);
  camera(dt); eng.setHour(sim.hour, { fog: sim.fog, rain: sim.rain, night: sim.night, wet: 0.6 }); actors.update(sim); eng.render(sim.player, dt); over.draw(sim, eng.cam, dt, { yaw: input.yaw }); hud.update(sim, input.device);
}
const resize = () => { eng.resize(); over.resize(); }; addEventListener('resize', resize); resize(); hud.show(true); input.enabled = true; document.body.dataset.dev = input.device;
window.__cs = { sim, eng, input, layout, over }; requestAnimationFrame(frame);
