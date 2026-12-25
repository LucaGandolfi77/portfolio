/* What floats over the view: life, vigour, flasks, prompt, messages, the boss. Writes to the page
   only when a value changes. */
import * as T from '../../vendor/three.js';
import { $, el } from './dom.js';
const v = new T.Vector3();
export function createHud({ t, onPrompt }) {
  const last = {}, set = (k, val, fn) => { if (last[k] !== val) { last[k] = val; fn(val); } };
  let lag = 1, bossLag = 1, toastT = 0, cardT = 0, queue = [];
  $('prompt').addEventListener('click', e => { e.stopPropagation(); onPrompt(); });
  function toast(text, long = false, cls = '') { if (!text) return; if (toastT > 0.4 && last.toast === text) return; if (toastT > 0.9 && queue.length < 3) { if (!queue.some(q => q[0] === text)) queue.push([text, long, cls]); return; } last.toast = text; const o = $('toast'); o.textContent = text; o.className = `on ${cls}`; toastT = long ? 4.2 : 2.3; }
  function card(title, sub = '', sec = 4) { $('card').replaceChildren(...(sub ? [el('small', { text: sub })] : []), el('strong', { text: title })); $('card').className = 'on'; cardT = sec; }
  const nums = Array.from({ length: 10 }, () => $('marks').appendChild(el('i', { class: 'num' }))); let ni = 0;
  const live = [];
  function number(x, y, z, text, cls = '') { const e = nums[ni = (ni + 1) % nums.length]; e.textContent = text; e.className = `num ${cls}`; const o = live.find(q => q.e === e) || (live.push({ e }), live.at(-1)); Object.assign(o, { x: x + (Math.random() - 0.5) * 0.5, y, z, t: 0 }); }
  function project(cam, x, y, z) { v.set(x, y, z).project(cam); return v.z < 1 && v.z > -1 ? [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight] : null; }
  function update(J, cam, dt, actors, settings) {
    const p = J.p, s = J.state;
    set('hp', Math.round(p.hp / p.d.maxHp * 500), q => { $('hp').style.transform = `scaleX(${q / 500})`; });
    const hp = p.hp / p.d.maxHp; lag = hp > lag ? hp : Math.max(hp, lag - dt * 0.45); set('lag', Math.round(lag * 300), q => { $('hplag').style.transform = `scaleX(${q / 300})`; });
    set('hpw', Math.round(Math.min(1.7, p.d.maxHp / 100) * 100), q => { $('bar-hp').style.width = `${q * 0.6}%`; }); set('stw', Math.round(Math.min(1.7, p.d.maxStamina / 90) * 100), q => { $('bar-st').style.width = `${q * 0.55}%`; });
    set('st', Math.round(Math.max(0, p.stamina / p.d.maxStamina) * 300), q => { $('st').style.transform = `scaleX(${q / 300})`; $('bar-st').classList.toggle('empty', q <= 0); });
    set('low', hp < 0.3 && p.state !== 'dead', q => $('hurt').classList.toggle('low', q));
    set('fl', p.flasks, q => { for (const e of document.querySelectorAll('.flask-n')) e.textContent = q; }); set('ka', s.ka, q => { $('ka').textContent = q; }); set('tier', J.tier(), q => { $('heart').textContent = t(`tier.${q}`); $('heart').parentElement.dataset.tier = q; });
    set('spell', !!s.spell, q => document.body.classList.toggle('has-spell', q)); set('bow', s.weapon, q => { document.body.dataset.weapon = q; });
    const P = J.ui || J.mode !== 'play' ? null : J.prompt; set('prompt', P ? P.key + (P.name || '') : '', () => { const o = $('prompt'); o.hidden = !P; if (P) o.replaceChildren(el('kbd', { text: 'E' }), el('span', { text: t(`prompt.${P.key}`, { name: P.name }) })); });
    set('tip', J.tip?.key || '', k => { const o = $('tip'); o.classList.toggle('on', !!k); if (k) { const q = t(`tip.${k}`).split('|'); o.textContent = document.body.classList.contains('touch') ? q[0] : q[1] || q[0]; } });
    const b = J.boss; set('boss', b ? b.uid : 0, () => { $('boss').hidden = !b; if (b) { $('boss-name').textContent = b.def.name; bossLag = 1; } });
    if (b) { const k = Math.max(0, b.hp / b.maxHp); bossLag = Math.max(k, bossLag - dt * 0.2); set('bhp', Math.round(k * 500), q => { $('boss-hp').style.transform = `scaleX(${q / 500})`; }); set('blag', Math.round(bossLag * 300), q => { $('boss-lag').style.transform = `scaleX(${q / 300})`; }); }
    const hull = J.mech.find(m => m.kind === 'barque' && m.on); set('hull', hull ? Math.round(Math.max(0, hull.hp / hull.max) * 200) : -1, q => { $('hull').hidden = q < 0; $('hull-fill').style.transform = `scaleX(${Math.max(0, q) / 200})`; });
    /* over the heads */
    const L = p.lock, lm = $('lock-mark'); if (L && L.alive) { const q = project(cam, L.x, L.y + actors.height(L) * 0.6, L.z); lm.hidden = !q; if (q) { lm.style.transform = `translate(${q[0]}px,${q[1]}px)`; lm.classList.toggle('open', L.state === 'stagger'); lm.classList.toggle('boss', !!L.isBoss); lm.style.setProperty('--hp', L.hp / L.maxHp); } } else if (!lm.hidden) lm.hidden = true;
    for (const o of live) { if (o.t > 0.8) { if (o.on) { o.e.style.opacity = 0; o.on = false; } continue; } o.t += dt; o.on = true; const q = project(cam, o.x, o.y + o.t * 1.1, o.z); o.e.style.opacity = q ? Math.min(1, (0.8 - o.t) * 3) : 0; if (q) o.e.style.transform = `translate(${q[0]}px,${q[1]}px) scale(${1 + Math.max(0, 0.16 - o.t) * 3})`; }
    /* a dangerous blow from outside the picture: an arrow at the edge */
    let warn = null; for (const e of J.enemies) if (e.alive && e.state === 'windup' && Math.hypot(e.x - p.x, e.z - p.z) < 14) { const q = project(cam, e.x, e.y + 1.2, e.z); if (!q || q[0] < 0 || q[0] > innerWidth) { warn = e; break; } }
    set('edge', warn ? 1 : 0, q => { $('edge').hidden = !q; }); if (warn) { const c = Math.cos(J.viewYaw), k = Math.sin(J.viewYaw), dx = warn.x - p.x, dz = warn.z - p.z, right = -(dx * c - dz * k), fwd = dx * k + dz * c; $('edge').style.transform = `rotate(${Math.atan2(right, fwd)}rad)`; }
    void settings;
  }
  function tick(dt) { if (toastT > 0) { toastT -= dt; if (toastT <= 0) { $('toast').className = ''; const q = queue.shift(); if (q) { last.toast = ''; toast(...q); } } } if (cardT > 0) { cardT -= dt; if (cardT <= 0) $('card').className = ''; } }
  return { toast, card, number, update, tick, reset() { for (const k of Object.keys(last)) delete last[k]; queue = []; toastT = 0; $('toast').className = ''; } };
}
