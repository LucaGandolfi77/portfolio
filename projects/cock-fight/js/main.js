/* Prototype bootstrap: one exhibition fight. Replaced by the full app once the fight feels right. */
import { fightScreen } from './ui/fight-screen.js';
import { makeAI } from './sim/ai.js';
import { byId } from './content/roosters.js';
import { Stage3D } from './view/stage3d.js';
import { Stage2D } from './view/stage2d.js';
import { setLang } from './content/strings.js';

const q = new URLSearchParams(location.search);
setLang(window.ProjectShell?.getLang?.() || 'it');
document.getElementById('boot')?.remove();
document.body.classList.add('fighting');
const a = q.get('a') || 'pepe', b = q.get('b') || 'bruno';
const auto = q.has('autoplay');
const ctl = fightScreen({
  host: document.getElementById('app'),
  cfg: { seed: 5, a: { id: a, name: byId(a).name }, b: { id: b, name: byId(b).name } },
  sources: [auto ? makeAI({ skill: 'hard', seed: 3 }) : 'human', makeAI({ skill: 'normal', seed: 9 })],
  speed: Number(q.get('speed') || 1),
  makeStage: (c) => {
    if (q.has('2d')) return new Stage2D(c);
    const s = new Stage3D(c, {}); s.setFighter(0, s.procFighter(byId(a))); s.setFighter(1, s.procFighter(byId(b))); return s;
  },
  onEnd: (r) => { window.__result = r; },
});
window.__arena = ctl;
