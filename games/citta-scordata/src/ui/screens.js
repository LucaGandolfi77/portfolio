/** Everything that covers the street: title, pages of the notebook, camp, conversation, tool wheel, map, endings. Plain buttons, so keyboard, pad and screen readers all work. */
import { t, setLang, pick } from '../data/text.js';
import { ICON } from './icons.js';
import { QUESTS, MAIN, SIDE, SKILLS, UPGRADES, OUTFITS, CONTRACTS, need } from '../data/quests.js';
import { ITEMS, CRAFT } from '../data/items.js';
import { MACHINES } from '../data/machines.js';
import { ENDINGS } from '../data/story.js';
import { VOICE_COL } from './overlay.js';

const h = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const btn = (act, label, o = {}) => `<button type="button" data-a="${act}"${o.off ? ' disabled' : ''}${o.on !== undefined ? ` aria-pressed="${!!o.on}"` : ''} class="${o.c || 'b'}">${label}</button>`;
const SHAPE = ['<circle cx="8" cy="8" r="5.500"/>', '<path d="M8 1.500 14.500 8 8 14.500 1.500 8z"/>', '<path d="M8 2 14.500 13.500h-13z"/>'];
export const voice = (v) => `<svg class="v" viewBox="0 0 16 16" fill="${VOICE_COL[v]}" aria-hidden="true">${SHAPE[v]}</svg>`;
const PAGES = ['map', 'quests', 'skills', 'book', 'gear'], CAMP = ['workshop', 'trade', 'board', 'coats', 'rest'];

export class Screens {
  /** app: { opt, sim, audio, start(isNew), resume(), quit(), changed(k), device() } */
  constructor(app) {
    this.app = app; this.el = document.querySelector('#screens'); this.say = document.querySelector('#say'); this.page = null; this.tab = 'map';
    this.el.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) { app.audio.ui(); this.do(b.dataset.a, b); } });
    this.el.addEventListener('input', (e) => { const r = e.target.closest('[data-o]'); if (r) { app.opt[r.dataset.o] = +r.value; app.changed(r.dataset.o); } });
    this.say.addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (b) this.app.sim.quests.next(+b.dataset.c); else if (this.app.sim?.dialog?.lines[this.app.sim.dialog.i][0] !== 'choice') { this.app.sim?.quests.next(); } this.line(); });
    addEventListener('keydown', (e) => this.key(e));
  }
  get open() { return this.page !== null; }
  set(page, html, cls = '') { const was = this.page; this.page = page; this.el.className = `scr ${cls}`; const top = this.el.querySelector('.body')?.scrollTop; this.el.innerHTML = html; document.body.classList.toggle('menu', page !== null); document.body.classList.toggle('wheeling', page === 'wheel'); if (was === page && top) { const b = this.el.querySelector('.body'); if (b) b.scrollTop = top; } if (page && this.app.device() !== 'touch') (this.el.querySelector('[data-first]') || this.el.querySelector('button:not([disabled])'))?.focus({ preventScroll: true }); }
  close() { this.set(null, ''); }
  loading(k) { if (this.page !== 'load') this.set('load', `<div class="load"><h1>${t('title')}</h1><div class="bar" role="progressbar" aria-label="${t('ui.loading')}"><b></b></div><p>${t('ui.loading')}</p></div>`, 'dark'); this.el.querySelector('.bar b').style.width = `${Math.round(k * 100)}%`; }
  fail(k) { this.set('fail', `<div class="load"><h1>${t('title')}</h1><p>${t(k)}</p>${k === 'n.load' ? btn('reload', t('ui.retry'), { c: 'b big' }) : ''}</div>`, 'dark'); }

  title(save) {
    this.hasSave = save; this.set('title', `<div class="title"><h1>${t('title')}</h1><p class="tag">${t('tagline')}</p><nav>${save ? btn('continue', t('ui.continue'), { c: 'b big' }) : ''}${btn(save ? 'asknew' : 'new', t(save ? 'ui.new' : 'ui.play'), { c: save ? 'b' : 'b big' })}${btn('options', t('ui.options'))}${btn('credits', t('ui.credits'))}</nav><p class="small">${t('ui.headphones')}</p></div>`, 'over');
  }
  confirm(q, yes) { this.set('confirm', `<div class="card"><p>${t(q)}</p><div class="row">${btn(yes, t('ui.yes'))}${btn('totitle', t('ui.no'), { c: 'b big' })}</div></div>`, 'over dim'); }
  difficulty() { const o = this.app.opt; this.set('diff', `<div class="card wide"><h2>${t('op.diff')}</h2><div class="picks">${['storia', 'caccia', 'virtuosa'].map((d) => `<button type="button" data-a="begin:${d}" class="pick ${d === o.difficulty ? 'on' : ''}" ${d === 'caccia' ? 'data-first' : ''}><b>${t('op.' + d)}</b><span>${t('op.' + d + '.d')}</span></button>`).join('')}</div>${btn('totitle', t('ui.back'))}</div>`, 'over dim'); }
  credits() { this.set('credits', `<div class="card wide"><h2>${t('title')}</h2><p>${t('cr.1')}</p><p>${t('cr.2')}</p><p>${t('cr.3')}</p>${btn('totitle', t('ui.back'), { c: 'b big' })}</div>`, 'over dim'); }

  // ── the notebook ──────────────────────────────────────────────────────────
  book(tab = this.tab) {
    const camp = CAMP.includes(tab), S = this.app.sim, Q = S.quests; this.tab = tab; if (!camp) this.last = tab; const L = camp ? CAMP : PAGES;
    this.set('book', `<div class="book"><header><nav role="tablist">${L.map((p) => `<button type="button" role="tab" data-a="tab:${p}" aria-selected="${p === tab}">${t('ui.' + p)}${p === 'skills' && Q.points ? `<i>${Q.points}</i>` : ''}</button>`).join('')}</nav><span class="coins">${S.coins} ${t('coins')}</span>${camp ? '' : btn('options', t('ui.options'), { c: 'b flat' })}${btn('resume', t('ui.resume'), { c: 'b go' })}</header><div class="body ${tab}">${this[`p_${tab}`]()}</div></div>`, 'paper'); if (tab === 'map') this.drawMap();
  }
  cost(c) { const b = this.app.sim.bag; return `<span class="cost">${Object.entries(c).map(([k, n]) => `<span class="${(b[k] || 0) < n ? 'no' : ''}">${t('i.' + k)} ${b[k] || 0}/${n}</span>`).join('')}</span>`; }
  p_map() { return `<canvas id="map"></canvas><div id="pins"></div><p class="hint">${t(this.app.sim.quests.canTravel() ? 'ui.travel.hint' : 'ui.travel.no')}</p>`; }
  p_quests() {
    const Q = this.app.sim.quests, row = (id) => { const g = Q.goal(id); return `<li class="${Q.track === id ? 'on' : ''}"><div><b>${h(t('q.' + id))}</b><p>${g ? h(this.goalText(g)) : ''}</p></div>${Q.track === id ? `<em>${t('ui.tracked')}</em>` : btn(`track:${id}`, t('ui.track'))}</li>`; };
    const live = (l) => l.filter((q) => Q.stepOf(q)), done = [...MAIN, ...SIDE].filter((q) => Q.done(q)); return `<h3>${t('ui.main')}</h3><ul class="list">${live(MAIN).map(row).join('')}</ul>${live(SIDE).length ? `<h3>${t('ui.side')}</h3><ul class="list">${live(SIDE).map(row).join('')}</ul>` : ''}${done.length ? `<h3>${t('ui.doneq')}</h3><p class="done">${done.map((q) => h(t('q.' + q))).join(' · ')}</p>` : ''}`;
  }
  goalText(g) { return t(g.key) + (g.of > 1 ? ` (${g.n}/${g.of})` : ''); }
  p_skills() { const Q = this.app.sim.quests; return `<p class="lead">${t('ui.level', { n: Q.level })} · ${Q.xp}/${need(Q.level)} · <b>${t('ui.points', { n: Q.points })}</b></p><div class="strings">${Object.entries(SKILLS).map(([b, l], v) => `<section><h3>${voice(v)} ${t('sk.' + b)}</h3>${l.map(([id]) => { const has = Q.skills.has(id), can = Q.canLearn(id); return `<button type="button" class="skill ${has ? 'has' : can ? 'can' : ''}" data-a="learn:${id}" ${can ? '' : 'aria-disabled="true"'}><b>${t('sk.' + id)}</b><span>${t('sk.' + id + '.d')}</span></button>`; }).join('')}</section>`).join('')}</div>`; }
  p_book() {
    const S = this.app.sim, K = Object.keys(MACHINES).filter((k) => S.know[k]?.length || S.kills[k] || S.friends[k]); if (!K.length) return `<p class="lead">${t('ui.none')}</p>`;
    return `<p class="lead">${t('ui.accord', { n: Object.keys(S.friends).length })}</p>` + K.map((k) => { const D = MACHINES[k], ids = Object.keys(D.parts), kn = S.know[k] || []; return `<article><h3>${t('m.' + k)}</h3><p>${t('m.' + k + '.d')}</p><p class="small">${t('ui.known', { n: kn.length, of: ids.length })} · ${t('ui.kills', { n: S.kills[k] || 0 })}${S.friends[k] ? ' · ' + t('ui.friends', { n: S.friends[k] }) : ''}${D.rank && !S.keys[D.rank] ? ' · ' + t('ui.key') : ''}</p><ul class="parts">${ids.map((i) => (kn.includes(i) ? `<li>${voice(D.parts[i].voice)} ${t('p.' + i)}<small>${D.parts[i].push < 0 ? t('ui.left') : D.parts[i].push > 0 ? t('ui.right') : ''}</small></li>` : '<li class="q">?</li>')).join('')}</ul></article>`; }).join('');
  }
  p_gear() { const S = this.app.sim; return `<div class="two"><section>${Object.keys(CRAFT).map((k) => `<div class="mk"><span class="ic">${ICON[k] || ''}</span><div><b>${t('i.' + k)}</b> <em>${S.ammo[k] || 0}/${S.maxOf(k)}</em>${this.cost(CRAFT[k].cost)}</div>${btn(`craft:${k}`, `+${CRAFT[k].n}`, { off: !S.canCraft(k) })}</div>`).join('')}</section><section><ul class="bag">${Object.keys(ITEMS).filter((k) => S.bag[k]).map((k) => `<li>${t('i.' + k)} <b>${S.bag[k]}</b></li>`).join('')}</ul></section></div>`; }

  // ── the camp ──────────────────────────────────────────────────────────────
  p_workshop() { const S = this.app.sim, Q = S.quests; return `<div class="two"><section>${Object.keys(UPGRADES).map((k) => { const n = Q.up[k] || 0, u = UPGRADES[k][n]; return `<div class="mk"><span class="ic">${ICON[k] || ICON.melee}</span><div><b>${t('up.' + k)}</b> <em>${'●'.repeat(n)}${'○'.repeat(UPGRADES[k].length - n)}</em><small>${t('up.' + k + '.d')}</small>${u ? this.cost(u.cost) : ''}</div>${u ? btn(`up:${k}`, t('ui.improve'), { off: !Q.canUpgrade(k) }) : `<em>${t('ui.maxed')}</em>`}</div>`; }).join('')}</section>${this.p_gear().replace('<div class="two">', '').split('</section>')[0]}</section></div>`; }
  p_trade() { const S = this.app.sim, Q = S.quests; return `<table><tbody>${Object.keys(ITEMS).map((k) => `<tr class="${ITEMS[k].rare ? 'rare' : ''}"><th scope="row">${t('i.' + k)}</th><td>${S.bag[k] || 0}</td><td>${btn(`buy:${k}`, `${t('ui.buy')} ${Q.price(k, true)}`, { off: S.coins < Q.price(k, true) })}</td><td>${btn(`sell:${k}`, `${t('ui.sell')} ${Q.price(k)}`, { off: !S.bag[k] })}</td></tr>`).join('')}</tbody></table>`; }
  p_board() { const Q = this.app.sim.quests; return `<ul class="list">${Object.entries(CONTRACTS).filter(([, c]) => c.camp === Q.home).map(([id, c]) => { const K = Q.contracts[id], on = K && !K.done; return `<li class="${on ? 'on' : ''}"><div><b>${t('ui.stop', { n: c.n, k: t('m.' + c.kind), how: t('how.' + c.how) })}</b><p>${c.coins} ${t('coins')} · ${c.xp} xp</p></div>${on ? `<em>${t('ui.taken', { n: K.n, of: c.n })}</em>` : btn(`take:${id}`, t(K?.done ? 'ui.again' : 'ui.take'))}</li>`; }).join('')}</ul>`; }
  p_coats() { const S = this.app.sim, Q = S.quests; return `<ul class="list">${Object.keys(OUTFITS).map((k) => { const o = OUTFITS[k], has = Q.outfits.has(k); if (!has && !o.price) return ''; return `<li class="${Q.outfit === k ? 'on' : ''}"><div><b>${t('o.' + k)}</b><p>${t('o.' + k + '.d')}</p></div>${Q.outfit === k ? `<em>${t('ui.worn')}</em>` : has ? btn(`wear:${k}`, t('ui.wear')) : btn(`coat:${k}`, `${t('ui.buy')} ${o.price}`, { off: S.coins < o.price })}</li>`; }).join('')}</ul>`; }
  p_rest() { return `<p class="lead">${t('ui.rest.d')}</p><div class="picks">${[['dawn', 7], ['noon', 12], ['dusk', 18.6], ['night', 21.5]].map(([k, n]) => `<button type="button" class="pick" data-a="rest:${n}"><b>${t('ui.' + k)}</b></button>`).join('')}</div>`; }

  // ── options ───────────────────────────────────────────────────────────────
  options() {
    const o = this.app.opt;
    const tog = (k, l) => `<div class="opt"><span>${t(l)}</span>${btn(`tog:${k}`, t(o[k] ? 'op.on' : 'op.off'), { on: o[k], c: 'b sw' })}</div>`, many = (k, l, vs, f) => `<div class="opt"><span>${t(l)}</span><span class="seg">${vs.map((v) => btn(`set:${k}:${v}`, f(v), { on: o[k] === v, c: 'b' })).join('')}</span></div>`, slide = (k, l, a, b) => `<label class="opt"><span>${t(l)}</span><input type="range" data-o="${k}" min="${a}" max="${b}" step="0.05" value="${o[k]}"></label>`;
    this.set('options', `<div class="book"><header><h2>${t('ui.options')}</h2>${this.app.sim && this.app.playing ? btn('quit', t('ui.quit'), { c: 'b flat' }) : ''}${btn('optback', t('ui.back'), { c: 'b go' })}</header><div class="body opts">${many('lang', 'op.lang', ['it', 'en'], (v) => (v === 'it' ? 'Italiano' : 'English'))}${many('difficulty', 'op.diff', ['storia', 'caccia', 'virtuosa'], (v) => t('op.' + v))}${many('quality', 'op.quality', ['bassa', 'media', 'alta'], (v) => t('op.' + v))}${slide('music', 'op.music', 0, 1)}${slide('sound', 'op.sound', 0, 1)}${slide('sense', 'op.sense', 0.4, 2)}${slide('assist', 'op.assist', 0, 1)}${tog('focus', 'op.focus')}${tog('left', 'op.left')}${tog('invert', 'op.invert')}${tog('big', 'op.big')}${tog('calmFlash', 'op.flash')}${tog('calmCam', 'op.calm')}${tog('fps', 'op.fps')}<div class="opt keys"><span>${t('op.controls')}</span><p>${this.controls()}</p></div></div></div>`, 'paper');
  }
  controls() { const k = (a, b) => `<kbd>${a}</kbd> ${t('btn.' + b)}`; return [`<kbd>WASD</kbd> · <kbd>E</kbd> <kbd>R</kbd>`, k('Mouse', 'fire'), k('Space', 'dodge'), k('F', 'melee'), k('C', 'crouch'), k('Q', 'listen'), k('X 1-4 Tab', 'tool'), k('Z', 'cycleEss'), k('H', 'heal'), k('Esc', 'pause')].join(' &nbsp; '); }

  // ── the wheel: slow, not stopped ──────────────────────────────────────────
  wheel() {
    const S = this.app.sim, p = S.player, dot = (k, on, a) => `<button type="button" data-a="${a}" class="dot ${on ? 'on' : ''}">${ICON[k]}<b>${S.ammo[{ cannetta: 'spilli', argano: 'fili', carillon: 'carillon' }[k] || k] ?? ''}</b><span>${t(TEXTK(k))}</span></button>`;
    this.set('wheel', `<div class="wheel"><div class="tools">${['cannetta', 'mantice', 'argano', 'carillon'].map((k) => dot(k, p.tool === k, `tool:${k}`)).join('')}</div><p class="small">${t(`tool.${p.tool}.d`)}</p><div class="tools ess">${['gelo', 'olio', 'brace', 'scintilla'].map((k) => dot(k, p.essence === k, `ess:${k}`)).join('')}</div><div class="mkr">${Object.keys(CRAFT).map((k) => `<button type="button" data-a="craft:${k}" ${S.canCraft(k) ? '' : 'disabled'}><b>+${CRAFT[k].n} ${t('i.' + k)}</b><small>${S.ammo[k] || 0}/${S.maxOf(k)} · ${Object.entries(CRAFT[k].cost).map(([i, n]) => `${t('i.' + i)} ${S.bag[i] || 0}/${n}`).join(', ')}</small></button>`).join('')}</div>${btn('resume', t('ui.resume'), { c: 'b go' })}</div>`, 'over dim');
  }

  // ── conversation ──────────────────────────────────────────────────────────
  line() {
    const D = this.app.sim?.dialog; document.body.classList.toggle('talking', !!D); this.say.hidden = !D; if (!D) { this.shown = null; return; } const l = D.lines[D.i], key = `${D.d}${D.i}${this.app.opt.lang}`; if (this.shown === key) return; this.shown = key;
    if (l[0] === 'choice') this.say.innerHTML = `<div class="picks">${l.slice(1).map((c, i) => `<button type="button" class="pick" data-c="${i}"><b>${h(pick(c.slice(1)))}</b></button>`).join('')}</div>`; else this.say.innerHTML = `${l[0] ? `<b>${h(t('who.' + l[0]))}</b>` : ''}<p class="${l[0] ? '' : 'nar'}">${h(pick(l.slice(1)))}</p><button type="button" class="nx" aria-label="${t('ui.next')}">▸</button>`; if (this.app.device() !== 'touch') this.say.querySelector('button')?.focus({ preventScroll: true });
  }

  // ── endings ───────────────────────────────────────────────────────────────
  ending(n, of) { this.set('ending', `<div class="card wide"><h2>${t('end.title')}</h2><div class="picks col">${['la', 'silenzio', 'accordo'].map((k) => { const no = k === 'accordo' && n < of; return `<button type="button" class="pick" data-a="end:${k}" ${no ? 'disabled' : ''}><b>${t('end.' + k)}</b><span>${no ? t('end.accordo.no', { n, of }) : t('end.' + k + '.d')}</span></button>`; }).join('')}</div>${n < of ? btn('later', t('ui.resume')) : ''}</div>`, 'over dim'); }
  finale(which) { this.fin = { which, i: 0 }; this.finLine(); }
  finLine() { const F = this.fin, L = ENDINGS[F.which]; this.app.line(F.i); if (F.i >= L.length) { this.set('fin', `<div class="fin"><h1>${t('title')}</h1><p>${t('end.' + F.which)}</p><p class="small">${t('ui.after')}</p>${btn('after', t('ui.resume'), { c: 'b big' })}</div>`, 'over end'); return; } this.set('fin', `<div class="fin"><p class="sl">${h(pick(L[F.i]))}</p>${btn('finnext', t('ui.next'), { c: 'b big' })}</div>`, 'over end'); }
  down() { this.set('down', `<div class="fin"><h2>${t('ui.down')}</h2><p>${t('ui.down.d')}</p>${btn('revive', t('ui.retry'), { c: 'b big' })}</div>`, 'over red'); }

  // ── map ───────────────────────────────────────────────────────────────────
  drawMap() {
    const c = this.el.querySelector('#map'); if (!c) return; const S = this.app.sim, L = S.layout, Q = S.quests, p = S.player, R = c.parentElement.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2), H = Math.max(200, R.height - (R.width < 520 ? 56 : 34)), W = R.width - 8; c.width = W * k; c.height = H * k; c.style.width = `${W}px`; c.style.height = `${H}px`; const g = c.getContext('2d'); g.scale(k, k);
    const under = p.z > 236, A = under ? L.areas.find((a) => a.under && p.x >= a.x0 && p.x <= a.x1) : { x0: -75, x1: 225, z0: -75, z1: 226 }, sc = Math.min(W / (A.x1 - A.x0), H / (A.z1 - A.z0)) * 0.97, ox = (W - (A.x1 - A.x0) * sc) / 2, oy = (H - (A.z1 - A.z0) * sc) / 2;
    const X = (x) => W - ox - (x - A.x0) * sc, Y = (z) => H - oy - (z - A.z0) * sc; // north (+z) up, so +x falls on the left
    g.fillStyle = '#e4d3ad'; g.fillRect(X(A.x1), Y(A.z1), (A.x1 - A.x0) * sc, (A.z1 - A.z0) * sc); const rect = (q, w, d) => { g.save(); g.translate(X(q.x), Y(q.z)); g.rotate(-(q.yaw || 0)); g.fillRect(-w * sc / 2, -d * sc / 2, w * sc, d * sc); g.restore(); };
    for (const q of L.pits) { g.fillStyle = '#8fb3b0'; const x0 = q.x0 ?? q.x - q.hx, x1 = q.x1 ?? q.x + q.hx, z0 = q.z0 ?? q.z - q.hz, z1 = q.z1 ?? q.z + q.hz; g.fillRect(X(x1), Y(z1), (x1 - x0) * sc, (z1 - z0) * sc); } for (const s of L.solids) if ((s.z > 236) === under && s.y1 - s.y0 > 1.2 && s.hx < 40 && s.hz < 40 && !s.hidden) { g.fillStyle = s.y1 > 9 ? '#a98a5c' : '#c3a878'; rect(s, s.hx * 2, s.hz * 2); } g.fillStyle = '#7d6238'; for (const b of L.buildings) if ((b.z > 236) === under) { rect(b, b.w, b.d); }
    if (!under) { g.strokeStyle = '#5b4526'; g.lineWidth = 1; g.setLineDash([3, 3]); for (const z of L.zips) { g.beginPath(); g.moveTo(X(z.a.x), Y(z.a.z)); g.lineTo(X(z.b.x), Y(z.b.z)); g.stroke(); } g.setLineDash([]); for (const a of L.areas.slice(0, 4)) if (!Q.ears.has(a.id)) { g.fillStyle = 'rgba(38,48,46,.9)'; g.fillRect(X(a.x1), Y(a.z1), (a.x1 - a.x0) * sc + 0.5, (a.z1 - a.z0) * sc + 0.5); } g.textAlign = 'center'; for (const a of L.areas.slice(0, 4)) { g.font = '600 13px "Bodoni 72",Didot,Georgia,serif'; const seen = Q.ears.has(a.id); g.fillStyle = seen ? '#2a1e0c' : '#cbbf9f'; if (!seen) g.font = '600 30px Didot,Georgia,serif'; g.fillText(seen ? t('d.' + a.id) : '?', X((a.x0 + a.x1) / 2), Y(seen ? a.z1 : (a.z0 + a.z1) / 2) + 16); } }
    g.fillStyle = '#c4371f'; for (const q of Q.places()) if ((q.z > 236) === under) { g.beginPath(); g.arc(X(q.x), Y(q.z), 6, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
    g.save(); g.translate(X(p.x), Y(p.z)); g.rotate(-this.app.yaw()); g.fillStyle = '#123a5a'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.stroke(); g.fill(); g.restore();
    const pins = this.el.querySelector('#pins'), can = Q.canTravel(); pins.innerHTML = under ? '' : [...L.camps.filter((q) => Q.camps.has(q.id)).map((q) => ['camp', q]), ...L.ears.filter((q) => Q.ears.has(q.id)).map((q) => ['ear', q])].map(([w, q]) => `<button type="button" class="pin ${w}" style="left:${X(q.x)}px;top:${Y(q.z)}px" data-a="go:${w}:${q.id}" ${can ? '' : 'disabled'} aria-label="${t('ui.travel')}: ${t(w === 'camp' ? 'ui.camp' : 'act.ear')}, ${t('d.' + q.id)}">${w === 'camp' ? ICON.heal : ICON.listen}</button>`).join(''); this.map = { X, Y, sc };
  }

  // ── what the buttons do ───────────────────────────────────────────────────
  do(a, b) {
    const [k, x, y] = a.split(':'), A = this.app, S = A.sim, Q = S?.quests; switch (k) {
      case 'continue': A.start(false); break; case 'new': this.difficulty(); break; case 'asknew': this.confirm('ui.sure', 'new'); break; case 'begin': A.opt.difficulty = x; A.changed('difficulty'); A.start(true); break; case 'totitle': this.title(this.hasSave); break; case 'credits': this.credits(); break; case 'reload': location.reload(); break;
      case 'options': this.from = this.page; this.options(); break; case 'optback': if (this.from === 'book') this.book(this.last || 'map'); else this.title(this.hasSave); break; case 'quit': A.quit(); break;
      case 'tab': this.book(x); break; case 'resume': A.resume(); break; case 'track': Q.track = x; S.emit('goal'); this.book(); break; case 'learn': if (Q.learn(x)) { S.emit('upgrade', {}); this.book(); } break;
      case 'craft': S.craft(x); if (this.page === 'wheel') this.wheel(); else this.book(); break; case 'up': Q.upgrade(x); this.book(); break; case 'buy': Q.buy(x); this.book(); break; case 'sell': Q.sell(x); this.book(); break; case 'take': Q.take(x); this.book(); break; case 'wear': Q.wear(x); A.changed('outfit'); this.book(); break; case 'coat': Q.buyOutfit(x); A.changed('outfit'); this.book(); break;
      case 'rest': Q.rest(+x); A.resume(); break; case 'go': if (Q.travel(x, y)) A.resume(); break; case 'tool': S.player.tool = x; S.player.held = 0; A.resume(); break; case 'ess': S.player.essence = x; S.player.tool = S.player.tool === 'argano' ? 'argano' : 'mantice'; S.player.held = 0; A.resume(); break;
      case 'tog': A.opt[x] = !A.opt[x]; A.changed(x); this.options(); break; case 'set': A.opt[x] = y; if (x === 'lang') setLang(y); A.changed(x); this.options(); break;
      case 'end': Q.finale(x); break; case 'later': A.later(); break; case 'finnext': this.fin.i++; this.finLine(); break; case 'after': A.after(); break; case 'revive': A.revive(); break; } void b;
  }
  back() { const p = this.page; if (p === 'book' || p === 'wheel') this.app.resume(); else if (p === 'options') this.do('optback'); else if (['diff', 'confirm', 'credits'].includes(p)) this.title(this.hasSave); }
  key(e) { const box = this.open ? this.el : !this.say.hidden ? this.say : null; if (!box) return; if (e.code === 'Escape' || (this.page === 'wheel' && e.code === 'Tab') || (this.page === 'book' && e.code === 'KeyM')) { e.preventDefault(); if (this.open) { this.back(); e.stopImmediatePropagation(); } return; } const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.code]; if (d && e.target.type !== 'range') { e.preventDefault(); this.move(...d); } if (!this.open && ['KeyE', 'Space'].includes(e.code)) { e.preventDefault(); if (!e.repeat) (document.activeElement?.dataset?.c !== undefined ? document.activeElement : this.say.querySelector('.nx'))?.click(); } }
  /** Moves the focus towards the nearest button in a direction: arrows and pad. */
  move(dx, dy) { const box = this.open ? this.el : this.say, L = [...box.querySelectorAll('button:not([disabled]),input')], a = document.activeElement; if (!L.includes(a)) { L[0]?.focus(); return; } const c = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [x, y] = c(a); let b = null, bd = 1e9; for (const e of L) { if (e === a) continue; const [u, v] = c(e), al = (u - x) * dx + (v - y) * dy, ac = Math.abs((u - x) * dy) + Math.abs((v - y) * dx); if (al < 4) continue; const s = al + ac * 2.2; if (s < bd) { bd = s; b = e; } } if (b) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); } }
  /** The pad drives the same buttons. */
  pad(n) { if (n.up) this.move(0, -1); if (n.down) this.move(0, 1); if (n.left) this.move(-1, 0); if (n.right) this.move(1, 0); if (n.ok) document.activeElement?.click?.(); if (n.back) this.back(); if ((n.l || n.r) && this.page === 'book') { const L = CAMP.includes(this.tab) ? CAMP : PAGES; this.book(L[(L.indexOf(this.tab) + (n.r ? 1 : L.length - 1)) % L.length]); } }
}
const TEXTK = (k) => (['cannetta', 'mantice', 'argano', 'carillon'].includes(k) ? `tool.${k}` : `ess.${k}`);
