/** The few things that stay on screen: buttons, health as organ pipes, tool in hand, actions within reach. */
import { ICON } from './icons.js';
import { t } from '../data/text.js';
import { TOOLS, ESSENCES } from '../data/tools.js';

const $ = (s) => document.querySelector(s);
export class Hud {
  constructor(opt) {
    this.opt = opt; this.el = $('#hud'); this.b = {}; for (const k of ['fire', 'dodge', 'melee', 'crouch', 'listen', 'tool', 'ess', 'heal', 'pause']) this.b[k] = $(`#b-${k}`);
    for (const k of ['dodge', 'melee', 'crouch', 'listen', 'heal', 'pause']) this.b[k].innerHTML = ICON[k];
    $('#vitals').innerHTML = `<div class="pipes">${Array.from({ length: 10 }, (_, i) => `<i style="height:${[34, 38, 42, 46, 50, 50, 46, 42, 38, 34][i]}px"><b></b></i>`).join('')}</div><div class="breath"><b></b></div>`;
    this.pipes = [...document.querySelectorAll('#vitals .pipes b')]; this.breath = $('#vitals .breath b'); this.prompts = $('#prompts'); this.last = {}; this.label();
  }
  label() { for (const [k, n] of Object.entries({ fire: 'fire', dodge: 'dodge', melee: 'melee', crouch: 'crouch', listen: 'listen', tool: 'tool', ess: 'cycleEss', heal: 'heal', pause: 'pause' })) this.b[k].setAttribute('aria-label', t(`btn.${n}`)); this.last = {}; }
  show(on) { this.el.hidden = !on; }
  set(k, v, f) { if (this.last[k] !== v) { this.last[k] = v; f(v); } }
  update(sim, dev) {
    const p = sim.player; this.set('hp', Math.ceil(p.hp / p.hpMax * 40), (v) => { this.pipes.forEach((e, i) => { e.style.height = `${Math.max(0, Math.min(1, (v - i * 4) / 4)) * 100}%`; }); this.el.classList.toggle('low', v <= 12); });
    this.set('foc', Math.round(p.focus / 2), (v) => { this.breath.style.width = `${v * 2}%`; });
    this.set('tool', `${p.tool}|${sim.ammo[TOOLS[p.tool].ammo] ?? ''}|${p.essence}|${sim.ammo[p.essence]}|${sim.ammo.tisana}|${dev}`, () => {
      const n = p.tool === 'mantice' ? sim.ammo[p.essence] : sim.ammo[TOOLS[p.tool].ammo]; this.b.fire.innerHTML = ICON[p.tool]; this.b.tool.innerHTML = `${ICON[p.tool]}<em>${n}</em>`; const e = p.tool === 'mantice' || p.tool === 'argano'; this.b.ess.style.display = e ? '' : 'none'; this.b.ess.innerHTML = `${ICON[p.essence]}<em>${sim.ammo[p.essence]}</em>`; this.b.ess.style.setProperty('--e', `#${ESSENCES[p.essence].color.toString(16).padStart(6, '0')}`); this.b.heal.innerHTML = `${ICON.heal}<em>${sim.ammo.tisana}</em>`; document.body.dataset.dev = dev; });
    this.set('crouch', p.crouch, (v) => this.b.crouch.classList.toggle('on', v)); this.set('listen', p.listenCd > 0, (v) => this.b.listen.classList.toggle('on', v)); this.set('dodge', p.dodges, (v) => this.b.dodge.classList.toggle('off', v < 1));
    const list = sim.tune ? [{ k: 'strike' }] : sim.prompts; this.set('pr', list.map((q) => q.k + (q.label || '')).join('|') + dev, () => { this.prompts.innerHTML = list.map((q, i) => `<button type="button" data-k="${i ? 'act2' : 'act'}">${dev === 'touch' ? '' : `<kbd>${dev === 'pad' ? (i ? 'Y' : 'A') : i ? 'R' : 'E'}</kbd>`}${q.label || t(`act.${q.k}`)}</button>`).join(''); });
  }
  feed(text, cls = '') { const f = $('#feed'), d = document.createElement('p'); d.textContent = text; d.className = cls; f.append(d); while (f.children.length > 4) f.firstChild.remove(); setTimeout(() => d.remove(), 3600); }
}
