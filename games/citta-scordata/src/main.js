import { buildCity } from './data/city.js';
import { Sim } from './sim/sim.js';
import { DT } from './data/rules.js';
import { Engine } from './render/engine.js';
import { loadPack } from './render/pack.js';
import { View } from './render/view.js';
import { Input } from './ui/input.js';
import { Hud } from './ui/hud.js';
import { Overlay } from './ui/overlay.js';

const q = new URLSearchParams(location.search), opt = { sense: 1, assist: 1, focus: true, invert: false, left: false, quality: q.get('q') || 'media', fixed: q.has('fixed') };
const canvas = document.querySelector('#view'), eng = new Engine(canvas, opt), hud = new Hud(opt), over = new Overlay(document.querySelector('#over')), input = new Input(document, canvas, opt);
const layout = buildCity(), sim = new Sim(layout, { hour: +(q.get('h') || 20.8) }); if (q.has('at')) { const [x, z] = q.get('at').split(',').map(Number); sim.player.x = x; sim.player.z = z; if (q.has('y')) sim.player.y = +q.get('y'); }
const PACKS = ['hero', 'city', 'people', 'lampionaia', 'lavandaia', 'strillona', 'staffetta', 'spazzacamino', 'serra', 'barberia', 'imperiale', 'melma', 'bordone', 'organo'], packs = {}; await Promise.all(PACKS.map(async (k) => { packs[k] = await loadPack(`models/${k}.csp`); }));
const view = new View(eng, sim, packs, opt); while (view.warm(sim.player.x, sim.player.z) < 1) await new Promise((f) => setTimeout(f));
let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame); const ms = now - last; last = now; const dt = Math.min(ms / 1000, 0.1); eng.adapt(ms); if (!document.hidden) { acc = Math.min(acc + dt, 0.1); const inp = input.read(sim, dt); let first = true; while (acc >= DT) { if (inp.cycle) { const L = ['cannetta', 'mantice', 'argano', 'carillon']; inp.tool = L[(L.indexOf(sim.player.tool) + 1) % 4]; inp.cycle = false; } if (inp.cycleEss) { const L = ['gelo', 'olio', 'brace', 'scintilla']; inp.essence = L[(L.indexOf(sim.player.essence) + 1) % 4]; inp.cycleEss = false; } sim.step(inp); acc -= DT; if (first) { first = false; for (const k of ['dodge', 'act', 'act2', 'melee', 'crouch', 'listen', 'heal', 'tool', 'essence', 'cancel']) delete inp[k]; } } if (first) for (const k in inp) if (inp[k] === true && k !== 'fire' && k !== 'aim' && k !== 'focus' || k === 'tool' || k === 'essence') input.taps[k] = inp[k]; }
  for (const e of sim.drain()) { over.event(e, sim); view.event(e); if (e.t === 'gain') hud.feed(`+${e.n} ${e.k}`); if (e.t === 'down') setTimeout(() => sim.revive(), 1500); }
  view.frame(input, dt); over.draw(sim, eng.cam, dt, { yaw: input.yaw }); hud.update(sim, input.device);
}
const resize = () => { eng.resize(); over.resize(); }; addEventListener('resize', resize); resize(); hud.show(true); input.enabled = true; document.body.dataset.dev = input.device;
window.__cs = { sim, eng, input, layout, over, view, ready: true }; requestAnimationFrame(frame);
