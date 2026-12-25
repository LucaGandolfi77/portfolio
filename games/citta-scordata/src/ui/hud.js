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
    const p = sim.player; if (this.bossK && !sim.boss?.on) this.boss(null); if (this.bossK) this.bossBar(sim.boss.m); this.set('hp', Math.ceil(p.hp / p.hpMax * 40), (v) => { this.pipes.forEach((e, i) => { e.style.height = `${Math.max(0, Math.min(1, (v - i * 4) / 4)) * 100}%`; }); this.el.classList.toggle('low', v <= 12); });
    this.set('foc', Math.round(p.focus / 2), (v) => { this.breath.style.width = `${v * 2}%`; });
    this.set('tool', `${p.tool}|${sim.ammo[TOOLS[p.tool].ammo] ?? ''}|${p.essence}|${sim.ammo[p.essence]}|${sim.ammo.tisana}|${dev}`, () => {
      const n = p.tool === 'mantice' ? sim.ammo[p.essence] : sim.ammo[TOOLS[p.tool].ammo]; this.b.fire.innerHTML = ICON[p.tool]; this.b.tool.innerHTML = `${ICON[p.tool]}<em>${n}</em>`; const e = p.tool === 'mantice' || p.tool === 'argano'; this.b.ess.style.display = e ? '' : 'none'; this.b.ess.innerHTML = `${ICON[p.essence]}<em>${sim.ammo[p.essence]}</em>`; this.b.ess.style.setProperty('--e', `#${ESSENCES[p.essence].color.toString(16).padStart(6, '0')}`); this.b.heal.innerHTML = `${ICON.heal}<em>${sim.ammo.tisana}</em>`; document.body.dataset.dev = dev; });
    this.set('crouch', p.crouch, (v) => this.b.crouch.classList.toggle('on', v)); this.set('listen', p.listenCd > 0, (v) => this.b.listen.classList.toggle('on', v)); this.set('dodge', p.dodges, (v) => this.b.dodge.classList.toggle('off', v < 1));
    const list = sim.tune ? [{ k: 'strike' }] : sim.prompts; this.set('pr', list.slice(0, 2).map((q) => q.k + (q.label || '') + (q.hot ? 1 : 0)).join('|') + dev, () => { this.prompts.innerHTML = list.slice(0, 2).map((q, i) => `<button type="button" data-k="${i ? 'act2' : 'act'}" class="${q.hot ? 'hot' : ''}">${dev === 'touch' ? '' : `<kbd>${dev === 'pad' ? (i ? 'Y' : 'A') : i ? 'R' : 'E'}</kbd>`}${t(`act.${q.k === 'use' ? q.label : q.k}`)}</button>`).join(''); });
  }
  /** Materials that arrive together become one line. */
  gain(k, n) { const g = this.g ??= new Map(); g.set(k, (g.get(k) || 0) + n); clearTimeout(this.gt); this.gt = setTimeout(() => { this.feed([...g].map(([a, b]) => `+${b} ${t('i.' + a)}`).slice(0, 6).join(' · ')); g.clear(); }, 160); }
  banner(a, b, c) { const e = $('#banner'); e.innerHTML = ''; for (const [n, s] of [['small', a], ['b', b], ['small', c]]) if (s) { const q = document.createElement(n); q.textContent = s; e.append(q); } e.hidden = false; this.bannerOn = true; this.el.classList.add('quiet'); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); clearTimeout(this.bt); this.bt = setTimeout(() => { e.hidden = true; this.bannerOn = false; this.el.classList.remove('quiet'); }, 3200); }
  boss(k) { this.bossK = k; const e = $('#boss'); e.hidden = !k; if (k) { e.innerHTML = `<b></b><canvas width="520" height="44"></canvas>`; e.firstChild.textContent = t('m.' + k); } }
  bossBar(m) { const c = $('#boss canvas'); if (!c) return; const g = c.getContext('2d'), v = this.bv = (this.bv ?? 50) + (m.gauge - (this.bv ?? 50)) * 0.2; g.clearRect(0, 0, 520, 44); g.fillStyle = 'rgba(12,18,20,.75)'; g.fillRect(0, 6, 520, 20); g.fillStyle = '#7fc4e8'; g.fillRect(2, 8, 125, 16); g.fillStyle = '#e2513d'; g.fillRect(393, 8, 125, 16); g.fillStyle = 'rgba(243,231,205,.25)'; g.fillRect(127, 8, 266, 16); const x = 8 + v * 5.04; g.fillStyle = '#fff6dd'; g.beginPath(); g.moveTo(x, 4); g.lineTo(x + 8, 28); g.lineTo(x - 8, 28); g.fill(); for (let i = 0; i < m.def.phases; i++) { g.beginPath(); g.arc(260 + (i - (m.def.phases - 1) / 2) * 18, 37, 5, 0, 7); g.fillStyle = i < m.def.phases - (m.phase || 0) ? '#d2a45a' : 'rgba(210,164,90,.25)'; g.fill(); } }
  feed(text, cls = '') { const f = $('#feed'), d = document.createElement('p'); d.textContent = text; d.className = cls; f.append(d); while (f.children.length > 2) f.firstChild.remove(); setTimeout(() => d.remove(), 3600); }
}
