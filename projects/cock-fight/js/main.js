/* Prototype bootstrap: one exhibition fight. Replaced by the full app once the fight feels right. */
import { fightScreen } from './ui/fight-screen.js';
import { makeAI } from './sim/ai.js';
import { byId } from './content/roosters.js';
import { Stage3D } from './view/stage3d.js';
import { Stage2D } from './view/stage2d.js';
import { setLang } from './content/strings.js';
import { loadRooster, loadArena } from './view/rooster-glb.js';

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
    const s = new Stage3D(c, {}); s.setFighter(0, s.procFighter(byId(a))); s.setFighter(1, s.procFighter(byId(b)));
    if (!q.has('proc')) [a, b].forEach((id, i) => loadRooster(byId(id)).then((v) => s.setFighter(i, v)).catch((e) => console.warn('model', e)));
    const venue = q.get('v') || 'barn'; const TH = { barn: {}, square: { sky: '#4a3a6a', hemi: 1.0, sun: 1.4, sunColor: 0xffc890 }, hill: { sky: '#ffd6a0', hemi: 1.6, sun: 2.6 } };
    loadArena(venue).then((o) => s.setArena(o, TH[venue]));
    return s;
  },
  onEnd: (r) => { window.__result = r; },
});
window.__arena = ctl;
