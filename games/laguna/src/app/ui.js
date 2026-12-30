// Everything drawn over the lagoon. Talks to the game through `g` (see main.js).
import { t, l, fill, code } from './i18n.js';
import { svg } from './icons.js';
import { BELL, SEASON_DAYS } from '../sim/sim.js';
import * as W from '../sim/world.js';
import { MATERIALS, OBJECTS } from '../data/items.js';
import { SPECIES, PLANTS, entry } from '../data/species.js';
import { PEOPLE, SIX, FOLK, OUTER, LINES } from '../data/people.js';
import { QUESTS, QSCENES, OPTIONS, MAIN, MAIN3, SIDE, SUBS, CHAPTER1 } from '../data/quests.js';
import { FEASTS, NOTES, POINTS as SPOTS } from '../data/feasts.js';
import { EVENTS } from '../data/events.js';
import { BONDS, BOND_SCENES } from '../data/bonds.js';
import { WORKS, WORK_SCENES } from '../data/works.js';
import { SCENES, THREAD, OBJECTIONS, ARCS, ERRANDS, STEPS } from '../data/story.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const LV = ['low', 'mid', 'high'];
const lvl = (n) => `<i class="lv ${LV[n]}" aria-hidden="true"><b></b></i>`;
const thing = (e) => (e.kind === 'draw' ? t('sketchOf', { x: l(entry(e.x)) }) : `${l(MATERIALS[e.x]).toLowerCase()} (${e.n})`);

export class UI {
  constructor(g) {
    this.g = g; this.root = $('#ui'); this.panel = null; this.talk = null; this.toasts = []; this.hudKey = '';
    this.root.innerHTML = `
      <div id="hud" hidden>
        <div class="top"><button id="clock" class="clock"><svg viewBox="0 0 120 58" aria-hidden="true"><path class="arc" d="M12 50A48 48 0 0 1 108 50"/><g id="ticks"></g><circle id="sun" r="7"/></svg><span id="when"></span><small id="sky"></small></button>
          <button id="cord" class="cord"><svg viewBox="0 0 30 20" aria-hidden="true"><path d="M1 10c6 0 7-7 13-7s8 7 3 9-9 1-8-3 7-6 12-1 4 2 8 2"/></svg><b id="knots">0</b><span class="sr" id="knotsL"></span></button>
          <button id="menu" class="round small">${svg('menu')}</button></div>
        <button id="thread" class="thread"><i id="needle">${svg('arrow')}</i><span></span></button>
        <button id="gauge" class="gaugeb"><span class="gauge"><i class="fill"></i><i class="mk a"></i><i class="mk b"></i><i class="mk c"></i></span></button>
        <button id="pic" class="round small">${svg('camera')}</button><div class="dock"><button id="bag" class="round">${svg('bag')}<span></span></button><button id="book" class="round">${svg('book')}<span></span></button></div>
        <button id="act" class="act" hidden><i></i><b></b><small></small><svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/></svg></button>
      </div>
      <div id="stick" hidden><i></i></div>
      <div id="coach" class="coach" hidden></div>
      <div id="toasts" role="status" aria-live="polite"></div>
      <div id="say" class="say" hidden></div>
      <div id="edit" class="edit" hidden></div><div id="photo" class="photo" hidden></div>
      <div id="shade" hidden></div><div id="sheet" class="sheet" role="dialog" aria-modal="true" tabindex="-1" hidden></div>`;
    const on = (id, f) => $(id).addEventListener('click', () => { g.audio.unlock(); g.audio.play('tick'); f(); });
    on('#clock', () => this.waitPanel()); on('#gauge', () => this.wheel()); on('#cord', () => this.board()); on('#menu', () => this.menu()); on('#thread', () => this.book('missioni'));
    on('#bag', () => this.bag()); on('#book', () => this.book()); on('#pic', () => g.photo()); $('#act').addEventListener('click', () => { g.audio.unlock(); g.act(); });
    $('#shade').addEventListener('click', () => { if (!this.sticky) this.close(); });
    this.say = $('#say'); this.sheet = $('#sheet'); this.labels();
  }
  labels() {
    $('#bag span').textContent = t('bag'); $('#book span').textContent = t('book'); $('#menu').setAttribute('aria-label', t('menu')); $('#pic').setAttribute('aria-label', t('photo.open')); $('#knotsL').textContent = t('knots'); document.documentElement.lang = code(); this.hudKey = ''; this.actKey = ''; if (this.g.coachK) this.coach(this.g.coachK);
  }
  get busy() { return !!(this.panel || this.talk); }

  /* ---------- hud ---------- */
  hud(show) { $('#hud').hidden = !show; }
  frame(f) {
    const g = this.g, s = g.sim.s, q = (s.phase + s.t / BELL) / 4, a = Math.PI * (1 - q);
    $('#sun').setAttribute('cx', (60 + 48 * Math.cos(a)).toFixed(1)); $('#sun').setAttribute('cy', (50 - 48 * Math.sin(a)).toFixed(1));
    $('#gauge .fill').style.height = `${((g.sim.waterY + 1.9) / 3.2 * 100).toFixed(1)}%`;
    const key = [s.day, s.phase, s.weather, s.season, s.knots, s.level, s.step, s.wheel, code(), s.bottles.length, s.step >= 5 ? this.thread() : ''].join();
    if (key !== this.hudKey) {
      this.hudKey = key; $('#when').textContent = t(`phases.${s.phase}`); $('#sky').textContent = `${t(`seasons.${s.season}`)}, ${t(`weather.${s.weather}`)}`; $('#clock').setAttribute('aria-label', `${t('day', { n: s.day })}, ${t(`phases.${s.phase}`)}. ${t('wait')}`);
      $('#ticks').innerHTML = [0, 1, 2, 3, 4].map((i) => { const b = Math.PI * (1 - i / 4), c = Math.cos(b), d = Math.sin(b); return `<path d="M${60 + 43 * c} ${50 - 43 * d}L${60 + 53 * c} ${50 - 53 * d}"/>`; }).join('');
      $('#sun').setAttribute('class', s.phase === 3 ? 'moon' : ''); $('#knots').textContent = s.knots; $('#cord').hidden = s.step < STEPS.indexOf('bottiglie'); $('#gauge').dataset.l = s.level; $('#gauge').setAttribute('aria-label', t('callW', { x: t(`levels.${s.level}`) })); $('#gauge').classList.toggle('ready', s.step > STEPS.indexOf('ruota'));
      $('#thread span').textContent = this.thread(); $('#thread').hidden = !this.thread();
    }
    const to = g.target(), nd = $('#needle'); nd.style.visibility = to ? '' : 'hidden'; if (to) nd.style.transform = `rotate(${(Math.atan2(to[0] - s.player.x, -(to[1] - s.player.z)) + (g.view.cy || 0)).toFixed(2)}rad)`;
    const act = g.sim.act, b = $('#act'); b.hidden = !f && !act; b.classList.toggle('busy', !!act);
    if (act) $('.ring circle', b).style.strokeDashoffset = 289 * (1 - act.t / act.dur);
    if (f) { const k = f.type === 'door' ? (s.player.in ? 'doorOut' : 'doorIn') : f.type, name = f.type === 'talk' ? PEOPLE[f.id].name : f.type === 'gather' ? l(MATERIALS[f.mat]) : f.type === 'draw' ? l(entry(f.sp)) : f.type === 'seat' ? '' : f.type === 'spot' ? l(SPOTS[f.id]) : f.type === 'dock' ? t(`docks.${f.id}`) : f.type === 'door' && s.player.in ? '' : t(`objects.${f.type}`), ak = k + name + code(); if (ak !== this.actKey) { this.actKey = ak; $('b', b).textContent = t(`verbs.${f.type === 'spot' ? SPOTS[f.id].verb : k}`); $('small', b).textContent = name; $('i', b).innerHTML = svg({ talk: 'talk', gather: 'hand', draw: 'pencil', wheel: 'wheel', board: 'board', bed: 'moon', seat: 'seat', bottle: 'bottle', spot: 'spark', dock: 'boat' }[SPOTS[f.id]?.verb === 'give' ? 'gather' : f.type] || 'door'); b.dataset.k = f.type; } }
  }
  thread() { // the letters hunt has several open ends: name the people, best news first
    const S = this.g.sim; if (S.feastFirst()) { const F = FEASTS[S.feastNow()], n = S.feastLeft().length; return n ? `${l(F.do)} ${3 - n}/3` : t('leads.new', { x: PEOPLE[F.host].name }); }
    if (S.eventFirst()) return this.eventLine();
    const q = S.current();
    if (q) return this.questLine(q);
    if (S.visitNow()) return t('bonds.visit', { x: PEOPLE[S.visitNow()].name });
    if (S.step === 'dopo') { const o = S.offered()[0], w = this.workLine(); if (w && (S.s.works.on || !o)) return w; return o ? t('leads.new', { x: PEOPLE[QUESTS[o].who].name }) : S.tideTarget() ? t('tide.go', { x: l(SPOTS[S.s.tide]) }) : S.worksOpen() && !S.s.works.night && S.worksLeft().length ? t('works.choose') : ''; }
    if (S.step !== 'bottiglie') return l(THREAD[S.step]); const by = { ready: [], new: [], water: [], wait: [] }, head = `${t('bottleN', { n: S.s.bottles.length })}. `;
    for (const w of SIX) { const k = S.lead(w); if (by[k] && (ARCS[w] && S.s.arcs[w] !== 2 || S.peace())) by[k].push(w); }
    const out = (w) => !S.spotFor(w), nm = (L) => L.slice(0, 2).map((w) => PEOPLE[w].name).join(t('leads.and'));
    for (const k of ['ready', 'new']) { const near = by[k].filter((w) => !out(w)); if (near.length) return head + t(`leads.${k}`, { x: nm(near) }); }
    if (by.water.length) { const w = by.water[0]; return head + t('leads.water', { x: PEOPLE[w].name, l: ARCS[w].level.map((n) => t(`levels.${n}`).toLowerCase()).join(t('or')) }); }
    if (by.wait.length) { const w = by.wait[0], a = ARCS[w]; if (a.spot && !S.s.flags[`spot_${a.spot}`] && (!a.bring || S.has(a.bring))) return head + l(SPOTS[a.spot].do); return head + t('leads.wait', { x: nm(by.wait) }); }
    const w = by.ready[0] || by.new[0]; if (w) { const p = S.nextSeen(w); return head + (p === null ? t('leads.new', { x: PEOPLE[w].name }) : t('leads.away', { x: PEOPLE[w].name, p: t(`at.${p}`) })); }
    return head + t('leads.rest');
  }
  mats(o) { return Object.entries(o).map(([m, n]) => `${l(MATERIALS[m]).toLowerCase()} ${n}`).join(', '); }
  /** The work in progress, or who is waiting to say thank you. */
  workLine() {
    const S = this.g.sim; if (!S.worksOpen()) return ''; const w = S.s.works, id = w.on; if (id) return S.workCarry(id) ? t('works.bring', { x: l(WORKS[id]) }) : t('works.need', { x: l(WORKS[id]), y: this.mats(S.workNeeds(id)) });
    const k = Object.keys(w.done).find((q) => !w.said.includes(q)); return k ? t('works.thanks', { x: PEOPLE[WORKS[k].who].name }) : '';
  }
  /** The long project, after the story: what is being done in full, the rest as a list to choose from. */
  worksPage() {
    const S = this.g.sim, w = S.s.works; if (!S.worksOpen()) return ''; const ks = Object.keys(WORKS), end = ks.filter((k) => S.workDone(k)), now = w.night || w.on, ord = [...ks.filter((k) => k === now), ...ks.filter((k) => k !== now && !S.workDone(k)), ...end];
    const row = (k) => { const E = WORKS[k], P = PEOPLE[E.who], d = S.workDone(k), need = S.workNeeds(k), can = S.workReady(k) && !w.night, begun = !!w.given[k] && Object.keys(w.given[k]).length > 0;
      const list = `<p class="ask">${Object.entries(E.cost).map(([m, n]) => `${l(MATERIALS[m]).toLowerCase()} ${n - (need[m] || 0)}/${n}`).join(', ')}</p>`;
      const foot = d ? `<p class="mute">${t('works.done', { d: w.done[k] })}</p>` : `<p>${l(E.about)}</p>${k === w.night ? `<p class="ask">${t('works.night')}</p>` : `${list}${k === w.on ? `<p class="mute">${t('works.on')}</p>` : can ? `<button class="btn soft wk" data-w="${k}">${t(begun ? 'works.back' : 'works.pick')}</button>` : E.last && S.worksLeft().length > 1 ? `<p class="mute">${t('works.last')}</p>` : ''}`}`;
      return `<div class="who quest ${d ? 'end' : ''}" style="--c:${P.colour}"><i class="face" data-i="p:${E.who}"></i><div><b>${l(E)}</b> <small>${P.name}</small>${d ? ` <span class="ok">${svg('check')}</span>` : ''}${foot}</div></div>`; };
    return `<h3 id="works">${t('works.title')} <small>${end.length}/${ks.length}</small></h3><p class="note">${t(end.length === ks.length ? 'works.all' : 'works.note')}</p>${ord.map(row).join('')}`;
  }
  eventLine() { const S = this.g.sim, k = S.eventNow(), n = EVENTS[k].list.length; return `${l(EVENTS[k].do)} ${n - S.eventLeft().length}/${n}`; }
  /** One line for a mission: what to do now and how far along it is. */
  questLine(id) {
    const S = this.g.sim; if (!S.questOn(id)) { const w = QUESTS[id].who, p = S.spotFor(w) ? null : S.nextSeen(w); return p === null ? t('leads.new', { x: PEOPLE[w].name }) : t('leads.away', { x: PEOPLE[w].name, p: t(`at.${p}`) }); }
    const g = S.stage(id), n = S.progress(id); return `${l(g.do)}${n ? ` ${n[0]}/${n[1]}` : ''}`;
  }
  questCard(id) {
    const S = this.g.sim, s = S.s, Q = QUESTS[id], P = PEOPLE[Q.who], on = S.questOn(id), end = S.questDone(id), q = s.q[id];
    const bring = on && S.stage(id).bring ? `<p class="ask">${Object.entries(S.stage(id).bring).map(([m, n]) => `${l(MATERIALS[m]).toLowerCase()} ${Math.min(n, s.inv[m] || 0)}/${n}`).join(', ')}</p>` : '';
    const steps = on ? `<ol class="steps">${Q.stages.map((g, i) => (i > q.st ? '' : `<li class="${i < q.st ? 'ok' : ''}">${i < q.st ? svg('check') : ''}<span>${i < q.st ? l(g.do) : this.questLine(id)}</span></li>`)).join('')}</ol>${bring}` : '';
    return `<div class="who quest ${Q.main ? 'main' : ''} ${end ? 'end' : ''}" style="--c:${P.colour}"><i class="face" data-i="p:${Q.who}"></i><div><b>${l(Q)}</b> <small>${P.name}</small>${end ? `<p class="mute">${t('questEnd', { d: q.end })}</p>` : `<p>${l(Q.about)}</p>${on ? steps : `<p class="ask">${this.questLine(id)}</p>`}${on ? `<button class="btn soft fol" data-q="${id}" aria-pressed="${s.track === id}">${t(s.track === id ? 'following' : 'follow')}</button>` : ''}`}${this.subs(id)}</div></div>`;
  }
  /** The small jobs of a mission, inside its card: open ones first with what to do, finished ones as a tick. */
  subs(id) {
    const S = this.g.sim, L = (SUBS[id] || []).filter((k) => S.questOn(k) || S.questDone(k)); if (!L.length) return '';
    return `<div class="subs"><b>${t('subs')} ${L.filter((k) => S.questDone(k)).length}/${SUBS[id].length}</b><ul>${L.map((k) => { const end = S.questDone(k), g = !end && S.stage(k), br = g?.bring ? `<small>${Object.entries(g.bring).map(([m, n]) => `${l(MATERIALS[m]).toLowerCase()} ${Math.min(n, S.s.inv[m] || 0)}/${n}`).join(', ')}</small>` : ''; return `<li class="${end ? 'ok' : ''}">${end ? svg('check') : ''}<span><b>${l(QUESTS[k])}</b>${end ? '' : `<br>${this.questLine(k)}${br}`}</span>${end ? '' : `<button class="fol" data-q="${k}" aria-pressed="${S.s.track === k}">${t(S.s.track === k ? 'following' : 'follow')}</button>`}</li>`; }).join('')}</ul></div>`;
  }
  /** What happens by itself: the one going on, and the ones seen so far. */
  happenings() {
    const S = this.g.sim, s = S.s, seen = Object.keys(EVENTS).filter((k) => s.evs[k]); if (!seen.length) return '';
    return `<h3>${t('event.list')} <small>${seen.length}/${Object.keys(EVENTS).length}</small></h3><p class="note">${t('event.note')}</p><ol class="steps">${Object.entries(EVENTS).map(([k, E]) => { const e = s.evs[k]; return `<li class="${e?.done ? 'ok' : ''}">${e?.done ? svg('check') : ''}<span>${e ? `<b>${l(E)}</b>` : `<span class="mute">${t('event.unseen')}</span>`}</span></li>`; }).join('')}</ol>`;
  }
  missions() {
    const S = this.g.sim, s = S.s, at = (k) => STEPS.indexOf(k), kn = (L) => L.filter((id) => s.q[id] || S.questOpen(id)), ord = (id) => (S.questOn(id) ? 0 : S.questOpen(id) ? 1 : 2), by = (a, b) => ord(a) - ord(b);
    const one = CHAPTER1.map((c) => { const done = s.step >= at(c.to), on = !done && s.step >= at(c.from); return done || on ? `<li class="${done ? 'ok' : ''}">${done ? svg('check') : ''}<span><b>${l(c)}</b>${on ? `<br>${S.step === 'bottiglie' && s.track ? t('bottleN', { n: s.bottles.length }) : this.storyLine()}` : ''}</span></li>` : ''; }).join('');
    const now = S.eventNow() ? `<div class="step"><small>${t('event.now')}</small><p><b>${l(EVENTS[S.eventNow()])}</b><br>${this.eventLine()}</p></div>` : '', three = kn(MAIN3), two = kn(MAIN), side = kn(SIDE).sort(by), n = SIDE.filter((id) => S.questDone(id)).length;
    const cards = (L) => L.map((id) => this.questCard(id)).join(''), open = side.filter((id) => !S.questDone(id)), old = side.filter((id) => S.questDone(id)), over = (L) => L.length && L.every((id) => S.questDone(id));
    const ch = (k, L) => (L.length ? `<h3>${t(k)}</h3>${cards(L)}` : ''), first = `<h3>${t('chapter1')}</h3><ol class="steps">${one}</ol>`, done1 = s.step >= at('dopo'), d2 = over(two), d3 = over(three); // what is open comes first, what is finished goes to the bottom
    return `${now}${s.works.on || s.works.night || d3 ? this.worksPage() : ''}${d3 ? '' : ch('chapter3', three)}${d2 ? '' : ch('chapter2', two)}${done1 ? '' : first}<h3>${t('side')} <small>${n}/${SIDE.length}</small></h3>${open.length ? cards(open) : side.length ? '' : `<p class="mute">${t('noSide')}</p>`}${side.length < SIDE.length && side.length ? `<p class="note">${t('moreSide')}</p>` : ''}${s.works.on || s.works.night || d3 ? '' : this.worksPage()}${this.happenings()}${d3 ? ch('chapter3', three) : ''}${d2 ? ch('chapter2', two) : ''}${done1 ? first : ''}${old.length ? `<h3>${t('sideDone')}</h3>${cards(old)}` : ''}${s.flags.fine ? this.yearly() : ''}`;
  }
  /** What comes back every year, and the notes found in bottles. */
  yearly() {
    const s = this.g.sim.s, en = code() === 'en' ? 1 : 0;
    return `<h3>${t('feast.year')}</h3><ol class="steps">${Object.entries(FEASTS).map(([k, F]) => { const n = s.feasts[k]?.n; return `<li class="${n ? 'ok' : ''}">${n ? svg('check') : ''}<span><b>${n || F.season === s.season ? l(F) : '…'}</b>, ${t(`seasons.${F.season}`).toLowerCase()}</span></li>`; }).join('')}</ol><h3>${t('tide.notes')} <small>${s.notes.length}/${NOTES.length}</small></h3>${s.notes.length ? s.notes.map((i) => `<p class="hand">${NOTES[i][en]}</p>`).join('') : `<p class="mute">${t('tide.none')}</p>`}`;
  }
  feastLine() { const S = this.g.sim; if (!S.s.flags.fine) return ''; const F = Object.values(FEASTS).find((q) => q.season === S.s.season), n = S.daysToFeast(), x = l(F); if (!n) return S.feastToday() ? `<p class="lead"><b>${x}</b>. ${l(F.invite)}</p>` : ''; return `<p class="note">${t(n === 1 ? 'feast.tomorrow' : 'feast.in', { x, n })}</p>`; }
  storyLine() { const s = this.g.sim.s, k = s.track; s.track = null; const r = this.thread(); s.track = k; return r; }
  toast(msg, icon = '') {
    const e = document.createElement('div'); e.className = 'toast'; e.innerHTML = `${icon ? `<img alt="" src="${icon}">` : ''}<span></span>`; $('span', e).textContent = msg; const box = $('#toasts'), th = $('.thread'); box.style.top = ''; if (th) { const y = th.getBoundingClientRect(); if (y.height && y.right > box.getBoundingClientRect().left && y.bottom + 8 > box.getBoundingClientRect().top) box.style.top = `${y.bottom + 8}px`; } /* under a long task, never over it */ while (box.children.length > 2) box.firstChild.remove(); box.append(e); const T = Math.max(2600, Math.min(7000, msg.length * 62)); setTimeout(() => e.classList.add('out'), T); setTimeout(() => e.remove(), T + 400);
  }
  coach(k) { const c = $('#coach'); c.hidden = !k; if (k) { c.textContent = t(`coach.${k}`); c.dataset.k = k; } }

  /* ---------- panels ---------- */
  open(title, html, { cls = '', sticky = false } = {}) {
    this.panel = title; this.sticky = sticky; this.back ??= document.activeElement; const e = this.sheet;
    e.className = `sheet ${cls}`; e.setAttribute('aria-label', title); e.innerHTML = `<header><h2>${title}</h2>${sticky ? '' : `<button class="x" aria-label="${t('close')}">${svg('close')}</button>`}</header><div class="in">${html}</div>`;
    e.hidden = false; $('#shade').hidden = false; $('.x', e)?.addEventListener('click', () => { this.g.audio.play('tick'); this.close(); }); this.icons(e); e.focus({ preventScroll: true }); $('.in', e).scrollTop = 0; return e;
  }
  close() { this.panel = null; this.sticky = false; this.sheet.hidden = true; $('#shade').hidden = true; this.back?.focus?.({ preventScroll: true }); this.back = null; const f = this.onClose; this.onClose = null; f?.(); }
  icons(r) { for (const e of $$('[data-i]', r)) this.g.view.icon(e.dataset.i, +e.dataset.s || 0).then((u) => { if (u) e.style.backgroundImage = `url(${u})`; }); }
  click(sel, f, r = this.sheet) { for (const e of $$(sel, r)) e.addEventListener('click', () => { this.g.audio.play('tick'); f(e); }); }

  waitPanel() {
    const s = this.g.sim.s, r = BELL - s.t, e = this.open(`${t(`phases.${s.phase}`)}, ${t('day', { n: s.day }).toLowerCase()}`, `<p class="lead">${t(`seasons.${s.season}`)} ${1 + (s.day - 1) % SEASON_DAYS}/${SEASON_DAYS}, ${t(`weather.${s.weather}`)}.</p><p>${t('waitNote', { n: r > 90 ? t('almost') : r > 45 ? t('oneMin') : t('less') })}</p>${this.feastLine()}<button class="btn" id="w">${t('wait')}</button>`, { cls: 'low' });
    this.click('#w', () => { this.close(); this.g.wait(); }, e);
  }
  bag() {
    const s = this.g.sim.s, sim = this.g.sim, mats = Object.keys(MATERIALS);
    const cost = (k) => Object.entries(OBJECTS[k].cost || {}).map(([m, n]) => `<span class="c ${(s.inv[m] || 0) >= n ? '' : 'no'}"><i data-i="g:${m}"></i>${n}</span>`).join('');
    const card = (k, st) => `<button class="card ${sim.affordable(k) ? '' : 'dim'}" data-k="${k}"><i class="pic" data-i="o:${k}"></i><b>${l(OBJECTS[k])}</b>${st ? `<em>×${s.store[k]}</em>` : `<span class="cost">${cost(k)}</span>`}</button>`;
    const st = Object.keys(s.store).filter((k) => s.store[k] > 0);
    const e = this.open(t('bag'), `<h3>${t('materials')}</h3><div class="mats">${mats.map((k) => `<button class="mat ${s.inv[k] ? '' : 'zero'}" data-m="${k}"><i data-i="g:${k}"></i><b>${s.inv[k] || 0}</b><span>${l(MATERIALS[k])}</span></button>`).join('')}</div><p id="tip" class="tip" aria-live="polite"></p>
      ${st.length ? `<h3>${t('stored')}</h3><div class="cards">${st.map((k) => card(k, 1)).join('')}</div>` : ''}<h3>${t('build')}</h3><p class="note">${t('buildHint')}</p><div class="cards">${s.known.map((k) => card(k)).join('')}</div>${s.placed.length ? `<button class="btn soft" id="arr">${t('arrange')}</button>` : ''}`);
    this.click('.mat', (b) => { const m = MATERIALS[b.dataset.m]; $('#tip', e).textContent = `${l(m)}: ${l(m.tip)}`; $$('.mat', e).forEach((q) => q.classList.toggle('on', q === b)); });
    this.click('.card', (b) => { const k = b.dataset.k; if (sim.affordable(k)) { this.close(); this.g.build(k); } else { const miss = Object.entries(OBJECTS[k].cost).filter(([m, n]) => (s.inv[m] || 0) < n).map(([m, n]) => `${l(MATERIALS[m]).toLowerCase()} (${n - (s.inv[m] || 0)})`).join(', '); this.toast(t('missing', { x: miss })); } });
    this.click('#arr', () => { this.close(); this.g.arrange(); });
  }
  book(tab = this.tab || 'missioni') {
    this.tab = tab; const s = this.g.sim.s; let h = '';
    if (tab === 'missioni') h = this.missions();
    const page = (k, E) => { const j = s.journal[k]; const cond = `${t(`homes.${E.home || { canna: 'canneto', tamerice: 'basso' }[k] || (k === 'zostera' ? 'secca' : 'barena')}`)}`;
      return `<button class="page ${j ? '' : 'blank'}" data-k="${k}">${j ? `<i class="pic" data-i="${k}" data-s="${j.strokes}"></i>` : '<i class="pic q">?</i>'}<b>${j ? l(E) : t('unseen')}</b>${j ? `<em>${'<u></u>'.repeat(j.strokes)}</em>` : `<small>${cond}</small>`}</button>`; };
    if (tab === 'animali') h = `<p class="note">${t('strokes')}</p><div class="pages">${Object.entries(SPECIES).map(([k, E]) => page(k, E)).join('')}</div>`;
    if (tab === 'piante') h = `<div class="pages">${Object.entries(PLANTS).map(([k, E]) => page(k, { ...E, home: k === 'tamerice' ? 'barena' : undefined })).join('')}</div>`;
    if (tab === 'paese') h = SIX.concat(s.flags.nives ? ['nives'] : [], OUTER.filter((w) => s.aff[w])).map((w) => { const P = PEOPLE[w], a = s.arcs[w] === 1 ? ARCS[w] : null; return `<div class="who" style="--c:${P.colour}"><i class="face" data-i="p:${w}"></i><div><b>${P.name}</b> <small>${l(P.role)}</small><p class="bond" role="img" aria-label="${t('bond')} ${this.g.sim.hearts(w)}/5">${[0, 1, 2, 3, 4].map((i) => `<u class="${i < this.g.sim.hearts(w) ? 'on' : ''}"></u>`).join('')}</p>${this.closeness(w)}${P.need ? `<p>${s.flags[`need_${w}`] ? l(P.need) : `<span class="mute">${t('asks')}: ${t('asksNo').toLowerCase()}</span>`}</p>` : ''}${a ? `<p class="ask">${t('wants')}: ${a.draw ? `${t('drawN', { n: `${Math.min(a.draw, this.g.sim.drawn())}/${a.draw}` })}, ${l(entry(a.must)).toLowerCase()} ${s.journal[a.must] ? 1 : 0}/1` : Object.entries(a.bring).map(([m, n]) => `${l(MATERIALS[m]).toLowerCase()} ${Math.min(n, s.inv[m] || 0)}/${n}`).join(', ')}${a.spot && !s.flags[`spot_${a.spot}`] ? `. ${l(SPOTS[a.spot].do)}` : ''}</p>` : ''}</div></div>`; }).join('');
    if (tab === 'paese' && s.step >= STEPS.indexOf('bottiglie')) h = `<p class="note">${t('bonds.note')}</p>${h}`;
    if (tab === 'mappa') h = `${this.thread() ? `<div class="step"><small>${t('step')}</small><p>${this.thread()}</p></div>` : ''}<canvas id="map" width="864" height="864"></canvas><p class="legend">${lvl(s.level)} ${t(`levels.${s.level}`)}</p>`;
    const e = this.open(t('book'), `<nav class="tabs">${Object.keys({ missioni: 1, animali: 1, piante: 1, paese: 1, mappa: 1 }).map((k) => `<button data-t="${k}" aria-pressed="${k === tab}">${t(`tabs.${k}`)}</button>`).join('')}</nav>${h}`, { cls: 'book' });
    this.click('.tabs button', (b) => this.book(b.dataset.t)); this.click('.page', (b) => this.pageView(b.dataset.k)); this.click('.wk', (b) => { if (this.g.sim.chooseWork(b.dataset.w)) { this.hudKey = ''; this.g.save(); this.close(); } }, e); this.click('.fol', (b) => { this.g.sim.follow(b.dataset.q); this.hudKey = ''; const y = $('.in', e).scrollTop; this.book('missioni'); $('.in', this.sheet).scrollTop = y; }, e); if (tab === 'mappa') this.map($('#map', e));
  }
  /** What two people have come to know of each other. */
  closeness(w) {
    const S = this.g.sim, b = S.bondOf(w), B = BONDS[w]; if (S.s.step < STEPS.indexOf('bottiglie') || !S.hearts(w)) return '';
    return `<p class="close">${b.gift ? `${t('bonds.likes')}: ${l(MATERIALS[B.gift]).toLowerCase()}. ` : ''}${b.n ? `${t('bonds.told')}: ${b.n}/2. ` : ''}${S.bondLead(w) ? `<b>${t('bonds.today')}</b>` : ''}</p>`;
  }
  pageView(k) {
    const j = this.g.sim.s.journal[k], E = entry(k), hint = E.phases ? `${E.levels.map((n) => t(`levels.${n}`)).join(', ')}. ${E.phases.map((n) => t(`phases.${n}`)).join(', ')}.${E.seasons ? ` ${E.seasons.map((n) => t(`seasons.${n}`)).join(', ')}.` : ''}` : E.levels.map((n) => t(`levels.${n}`)).join(', ');
    const e = this.open(j ? l(E) : t('unseen'), `<div class="big">${j ? `<i class="pic" data-i="${k}" data-s="${j.strokes}"></i><p class="hand">${l(E.note)}</p><p class="note">${t('seenOn', { d: j.day })}. ${t('strokes')}</p>` : '<i class="pic q">?</i>'}<h3>${t('when')}</h3><p>${E.home ? `${t(`homes.${E.home}`)}. ` : ''}${hint}</p></div><button class="btn soft" id="b">${t('book')}</button>`, { cls: 'book' }); this.click('#b', () => this.book(), e);
  }
  map(c) {
    const x = c.getContext('2d'), n = W.N, im = x.createImageData(n, n), s = this.g.sim.s, Y = W.LEVEL_Y[s.level];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, h = W.cellH[k], d = Y - h; let r; if (d > 0.95) r = [98, 143, 150]; else if (d > 0.45) r = [126, 168, 170]; else if (d > 0) r = [166, 194, 184]; else r = h > 1 ? [176, 178, 112] : h > 0.1 ? [178, 160, 104] : [214, 196, 158]; if (W.deck[k]) r = [140, 98, 66]; const e = Math.abs(d) < 0.08 ? 24 : 0; im.data.set([r[0] + e, r[1] + e, r[2] + e, 255], k * 4); }
    const o = document.createElement('canvas'); o.width = o.height = n; o.getContext('2d').putImageData(im, 0, 0); x.imageSmoothingEnabled = true; x.drawImage(o, 0, 0, c.width, c.width); const K = c.width / n, P = (a) => (a + W.HALF) * K;
    for (const b of W.BUILDINGS) { x.save(); x.translate(P(b.x), P(b.z)); x.rotate(-b.r); x.fillStyle = b.id === 'casa' ? '#a5412c' : '#6b4b35'; x.fillRect(-b.w * K / 2, -b.d * K / 2, b.w * K, b.d * K); x.restore(); }
    const label = (txt, X, Z, col = '#2b3438', w = 5) => { x.lineWidth = w; x.lineJoin = 'round'; x.strokeStyle = '#f7f1e2'; x.strokeText(txt, X, Z); x.fillStyle = col; x.fillText(txt, X, Z); };
    x.textAlign = 'center'; x.font = 'italic 28px Palatino, serif'; for (const [k, X, Z] of [['paese', 0, -15], ['chiusa', -19, -34.5], ['saline', 28, 3.4], ['canneto', -30, 17], ['barena', 1, 42], ['forno', 34, 31], ['faro', 58, -61], ['lido', 22, -64], ['convento', -53, -28.5], ['aironi', -57, 34], ['squero', 3, 68.4], ['valle', 50, 65], ['borgo', 58, 31], ['mulino', 82, -31], ['teatro', -81, -23.6], ['bosco', -73, 68], ['nuvole', -50, -86], ['vapori', 78, 91]]) label(t(`zones.${k}`), P(X), P(Z), '#1f5b62');
    if (s.flags.posta) for (const d of W.DOCKS) if (s.docks.includes(d.id)) { x.fillStyle = '#c98f2e'; x.strokeStyle = '#2b3438'; x.lineWidth = 2; x.beginPath(); x.moveTo(P(d.x), P(d.z)); x.lineTo(P(d.x), P(d.z) - 26); x.lineTo(P(d.x) + 18, P(d.z) - 19); x.lineTo(P(d.x), P(d.z) - 12); x.fill(); x.stroke(); }
    for (const [k, id] of Object.entries(this.g.sim.spotsOpen())) if (id[0] === '#') { x.fillStyle = id === '#tide' ? '#2f8f96' : '#a5412c'; x.strokeStyle = '#f7f1e2'; x.lineWidth = 4; x.beginPath(); x.moveTo(P(SPOTS[k].x), P(SPOTS[k].z) - 14); x.lineTo(P(SPOTS[k].x) + 12, P(SPOTS[k].z)); x.lineTo(P(SPOTS[k].x), P(SPOTS[k].z) + 14); x.lineTo(P(SPOTS[k].x) - 12, P(SPOTS[k].z)); x.closePath(); x.fill(); x.stroke(); }
    const to = this.g.target(); if (to) { x.strokeStyle = '#a5412c'; x.lineWidth = 6; x.beginPath(); x.arc(P(to[0]), P(to[1]), 23, 0, 7); x.stroke(); }
    x.font = '600 31px Palatino, serif'; const put = []; /* names that would cover each other are written once */
    const near = (id) => { const f = this.g.sim.folk[id]; return to ? Math.hypot(f.x - to[0], f.z - to[1]) : 0; }; /* the one you are looking for keeps the name */
    for (const id of [...FOLK].sort((a, b) => near(a) - near(b))) { const f = this.g.sim.folk[id]; if (f.hidden || (id === 'nives' && !s.flags.nives) || (OUTER.includes(id) && !s.aff[id])) continue; x.fillStyle = PEOPLE[id].colour; x.strokeStyle = '#f7f1e2'; x.lineWidth = 3; x.beginPath(); x.arc(P(f.x), P(f.z), 10, 0, 7); x.fill(); x.stroke(); const X = P(f.x), Y = P(f.z) - 16; if (!put.some(([a, b]) => Math.abs(a - X) < 96 && Math.abs(b - Y) < 30)) { put.push([X, Y]); label(PEOPLE[id].name, X, Y); } }
    const p = s.player.in ? { x: W.PLACES.casa[0], z: W.PLACES.casa[1], dir: 0 } : s.player; x.save(); x.translate(P(p.x), P(p.z)); x.rotate(Math.PI - p.dir); x.scale(1.9, 1.9); x.fillStyle = '#fff'; x.strokeStyle = '#2b3438'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -10); x.lineTo(7, 7); x.lineTo(0, 3); x.lineTo(-7, 7); x.closePath(); x.fill(); x.stroke(); x.restore();
  }
  board() {
    const g = this.g, s = g.sim.s, step = g.sim.step; let h = '';
    if (step === 'patto') h += `<h3>${t('pact')}</h3><p class="note">${t('pactNote')}</p><div class="pact">${[0, 1, 2, 3].map((p) => `<div><b>${t(`phases.${p}`)}</b>${[2, 1, 0].map((n) => `<button data-p="${p}" data-n="${n}" aria-pressed="${(this.draft ||= [1, 1, 1, 1])[p] === n}">${lvl(n)}${t(`levels.${n}`)}</button>`).join('')}</div>`).join('')}</div><ul class="needs">${SIX.map((w) => `<li><i class="face" data-i="p:${w}"></i><span>${l(PEOPLE[w].need)}</span></li>`).join('')}</ul><div id="no" class="no" aria-live="polite"></div><button class="btn" id="sign">${t('sign')}</button>`;
    else {
      if (s.pact) h += `<h3>${t('pact')}</h3><div class="wishes">${s.pact.map((n, p) => `<div class="wish"><b>${t(`phases.${p}`)}</b>${lvl(n)}<span>${t(`levels.${n}`)}</span></div>`).join('')}</div><p class="note">${t('kept')}</p>`;
      h += `<h3>${t('wishes')}</h3>`; h += s.wishes.length ? `<div class="wishes">${s.wishes.map((w, p) => `<div class="wish ${w.met ? 'met' : p < s.phase ? 'past' : p === s.phase ? 'now' : ''}"><b>${t(`phases.${p}`)}</b><i class="face" data-i="p:${w.who}"></i><span>${PEOPLE[w.who].name}</span>${lvl(w.level)}<span>${t(`levels.${w.level}`)}</span><small>${w.met ? t('granted') : p < s.phase ? t('gone') : p === s.phase ? t('now') : ''}</small></div>`).join('')}</div><p class="note">${t('wishNote')}</p>` : `<p>${t('none')}</p>`;
      if (s.step >= STEPS.indexOf('bottiglie')) h += `<h3>${t('errands')}</h3>${s.errands.length ? s.errands.map((e) => `<div class="who" style="--c:${PEOPLE[e.who].colour}"><i class="face" data-i="p:${e.who}"></i><div><b>${PEOPLE[e.who].name}</b><p>${thing(e)}${g.sim.errandReady(e) ? ` <span class="ok">${svg('check')}</span>` : ''}</p></div></div>`).join('') : `<p>${t('noErrands')}</p>`}`;
    }
    const e = this.open(t('board'), h, { cls: 'boardp' });
    this.click('.pact button', (b) => { this.draft[+b.dataset.p] = +b.dataset.n; $$(`.pact [data-p="${b.dataset.p}"]`, e).forEach((q) => q.setAttribute('aria-pressed', q === b)); });
    this.click('#sign', () => { const no = g.sim.signPact(this.draft); if (no && no.length) { $('#no', e).innerHTML = no.map((w) => `<p>${l(OBJECTIONS[w])}</p>`).join(''); g.audio.play('no'); $('#no', e).scrollIntoView({ block: 'nearest' }); } else this.close(); });
  }
  wheel() {
    const g = this.g, sim = g.sim, s = sim.s; if (s.step < STEPS.indexOf('ruota')) { this.open(t('wheel'), `<p class="lead">${t('locked')}</p>`, { cls: 'low' }); return; }
    if (!sim.canCall()) { this.open(t('wheel'), `<p class="lead">${t('byHand')}</p>`, { cls: 'low' }); return; }
    const can = true; let pick = s.level, ang = (s.level - 1) * 120, drag = null, notch = 0;
    const spokes = Array.from({ length: 8 }, (_, i) => `<g transform="rotate(${i * 45})"><path d="M0-22V-96" class="sp"/><path d="M0-92V-116" class="gr"/></g>`).join('');
    const e = this.open(t('wheel'), `<div class="wh"><svg id="wheelS" viewBox="-124 -124 248 248"><g id="rot">${spokes}<circle r="84" class="rim"/><circle r="66" class="rim2"/><circle r="24" class="hub"/><circle r="7" class="pin"/></g></svg><div class="lvls">${[2, 1, 0].map((n) => `<button data-n="${n}">${lvl(n)}<b>${t(`levels.${n}`)}</b></button>`).join('')}</div></div><p id="eff" aria-live="polite"></p><p id="wsh" class="ask"></p><p class="note">${t(sim.step === 'ruota' ? 'first' : 'anywhere')}</p><button class="btn" id="go"></button>${s.held && s.pact ? `<button class="btn soft" id="pk">${t('toPact')}</button>` : ''}`, { cls: 'wheelp' });
    const show = () => { $('#rot', e).setAttribute('transform', `rotate(${ang})`); $$('.lvls button', e).forEach((b) => b.setAttribute('aria-pressed', +b.dataset.n === pick)); $('#eff', e).textContent = t(`effect.${pick}`); const w = s.wishes[s.phase], ww = w && !w.met && w.level === pick; $('#wsh', e).textContent = ww ? t('wishHere', { x: PEOPLE[w.who].name }) : ''; const go = $('#go', e); go.disabled = !can || pick === s.level || (sim.step === 'ruota' && pick !== 0); go.textContent = pick === s.level ? t('same') : t('turn'); };
    const set = (n) => { pick = n; const to = (n - 1) * 120, from = ang, t0 = performance.now(); const an = (now) => { const k = Math.min(1, (now - t0) / 260); ang = from + (to - from) * (1 - (1 - k) ** 3); show(); if (k < 1 && !drag) requestAnimationFrame(an); }; requestAnimationFrame(an); };
    const S = $('#wheelS', e), at = (ev) => { const r = S.getBoundingClientRect(); return Math.atan2(ev.clientY - r.top - r.height / 2, ev.clientX - r.left - r.width / 2) * 57.2958; };
    if (can) { S.addEventListener('pointerdown', (ev) => { drag = at(ev); S.setPointerCapture(ev.pointerId); }); S.addEventListener('pointermove', (ev) => { if (drag === null) return; const a = at(ev); let d = a - drag; if (d > 180) d -= 360; if (d < -180) d += 360; drag = a; ang = Math.max(-140, Math.min(140, ang + d)); const nn = Math.round(ang / 20); if (nn !== notch) { notch = nn; g.audio.play('click', Math.abs(nn)); } pick = Math.max(0, Math.min(2, Math.round(ang / 120) + 1)); show(); });
      const up = () => { if (drag === null) return; drag = null; set(pick); }; S.addEventListener('pointerup', up); S.addEventListener('pointercancel', up); this.click('.lvls button', (b) => set(+b.dataset.n)); }
    this.click('#go', () => { this.close(); g.turn(pick); }); this.click('#pk', () => { this.close(); sim.backToPact(); g.save(); }); show();
  }
  sleepAsk() { const e = this.open(t('objects.bed'), `<p class="lead">${t('sleepQ')}</p><div class="two"><button class="btn soft" id="n">${t('notYet')}</button><button class="btn" id="y">${t('sleep')}</button></div>`, { cls: 'low' }); this.click('#n', () => this.close(), e); this.click('#y', () => { this.close(); this.g.sleep(); }, e); }
  summary(log, day) {
    const s = this.g.sim.s, k = Object.keys(log).filter((q) => log[q]), e = this.open(t('morning'), `<p class="lead">${t('day', { n: s.day })}. ${t(`seasons.${s.season}`)}, ${t(`weather.${s.weather}`)}.</p><h3>${t('summary')}</h3>${k.length ? `<ul class="sum">${k.map((q) => `<li><b>${log[q]}</b> ${t(`logs.${q}`)}</li>`).join('')}</ul>` : `<p>${t('quiet')}</p>`}<button class="btn" id="o">${t('next')}</button>`, { cls: 'low' }); this.click('#o', () => this.close(), e);
  }
  settings(o = {}) {
    const S = this.g.set, seg = (k, opts, v) => `<div class="seg" role="group" aria-label="${t(k === 'lang' ? 'lang' : k)}">${opts.map(([a, b]) => `<button data-k="${k}" data-v="${a}" aria-pressed="${String(v) === String(a)}">${b}</button>`).join('')}</div>`, yn = [[1, t('on')], [0, t('off')]];
    return `<div class="set"><label>${t('lang')}</label>${seg('lang', [['it', 'Italiano'], ['en', 'English']], S.lang)}<label>${t('text')}</label>${seg('text', [0, 1, 2].map((i) => [i, t(`sizes.${i}`)]), S.text)}<label for="vm">${t('music')}</label><input id="vm" type="range" min="0" max="100" data-k="music" value="${S.music}"><label for="vs">${t('sounds')}</label><input id="vs" type="range" min="0" max="100" data-k="sound" value="${S.sound}"><label>${t('motion')}</label>${seg('motion', yn, S.motion)}<label>${t('left')}</label>${seg('left', yn, S.left)}<label>${t('quality')}</label>${seg('quality', [0, 1, 2].map((i) => [i, t(`q.${i}`)]), S.quality)}</div>`;
  }
  bindSettings(e, again) { this.click('.seg button', (b) => { const v = b.dataset.v; this.g.setting(b.dataset.k, b.dataset.k === 'lang' ? v : +v); again(); }, e); for (const r of $$('input[type=range]', e)) r.addEventListener('input', () => this.g.setting(r.dataset.k, +r.value)); }
  menu() {
    const before = this.g.aside();
    const e = this.open(t('menu'), `${this.settings()}<h3>${t('copy.title')}</h3><p class="note">${t('copy.note')}</p><div class="two"><button class="btn soft" id="cs">${t('copy.save')}</button><button class="btn soft" id="cl">${t('copy.load')}</button></div>${before ? `<button class="btn soft" id="cb">${t('copy.back', { n: before.day })}</button>` : ''}<h3>${t('how')}</h3><button class="btn soft" id="fl">${t('film.again')}</button><ul class="how">${t('howT').split('|').map((q) => `<li>${q}</li>`).join('')}</ul><h3>${t('credits')}</h3><p class="note">${t('creditsT')}</p><p class="note" id="off">${this.g.offline ? t('offline') : ''}</p><div class="two"><a class="btn soft" href="../../index.html">${t('home')}</a><button class="btn soft warn" id="rs">${t('reset')}</button></div>`);
    this.bindSettings(e, () => { const y = $('.in', e).scrollTop; this.menu(); $('.in', this.sheet).scrollTop = y; });
    this.click('#fl', () => { this.close(); this.g.film(); }, e); this.click('#cs', () => this.g.saveCopy(), e); this.click('#cl', () => this.g.pickCopy((r) => (r.error ? this.toast(t(`copy.${r.error}`)) : this.copyAsk(r))), e); this.click('#cb', () => this.copyAsk({ save: before }), e);
    this.click('#rs', () => { const q = this.open(t('reset'), `<p class="lead">${t('resetQ')}</p><div class="two"><button class="btn" id="k">${t('keep')}</button><button class="btn soft warn" id="y">${t('resetY')}</button></div>`, { cls: 'low' }); this.click('#k', () => this.close(), q); this.click('#y', () => this.g.reset(), q); }, e);
  }

  /** Which game is about to take the place of which. */
  copyAsk({ save: s, at }) {
    const now = this.g.sim.s, one = (d) => `${t('day', { n: d.day })}, ${t(`seasons.${d.season}`).toLowerCase()}. ${d.knots} ${t(d.knots === 1 ? 'knot' : 'knots')}, ${t('drawN', { n: Object.keys(d.journal).length })}.`;
    const e = this.open(t('copy.load'), `<h3>${t('copy.that')}</h3><p class="lead" id="cn">${one(s)}</p>${at ? `<p class="note">${t('copy.made', { x: new Date(at).toLocaleString(code(), { dateStyle: 'long', timeStyle: 'short' }) })}</p>` : ''}<h3>${t('copy.this')}</h3><p>${one(now)}</p><p class="note">${t('copy.ask')}</p><div class="two"><button class="btn soft" id="k">${t('keep')}</button><button class="btn" id="y">${t('copy.go')}</button></div>`, { cls: 'low' });
    this.click('#k', () => this.close(), e); this.click('#y', () => { if (!this.g.swap(s)) this.toast(t('copy.full')); }, e);
  }

  /* ---------- talking ---------- */
  speak(who, s) { return new Promise((ok) => this.run([{ w: who, s }], who, ok, { ask: 1 })); }
  note(i, last) { const en = code() === 'en' ? 1 : 0, L = [{ w: 'tu', s: t('tide.read') }, { w: 'tu', s: NOTES[i][en], letter: 1 }]; if (last) L.push({ w: 'tu', s: t('tide.all') }); return new Promise((ok) => this.run(L, null, ok)); }
  scene(id, who) { return new Promise((ok) => { const L = (SCENES[id] || QSCENES[id] || BOND_SCENES[id] || WORK_SCENES[id] || FEASTS[id.slice(2)].scene).map(([w, it, en]) => ({ w, s: code() === 'en' ? en : it })); this.run(L, who, ok, { letters: !['isola', 'festa', 'dono'].includes(id), still: /^v_/.test(id), ask: /2$/.test(id) && !!ARCS[who] && !!SCENES[id] }); }); }
  line(who, i) { return new Promise((ok) => this.run([{ w: who, s: l(LINES[who][i]) }], who, ok, { ask: 1 })); }
  said(who, todo) { return new Promise((ok) => this.run([{ w: who, s: ARCS[who][todo ? 'todo' : 'say'][code() === 'en' ? 1 : 0] }], who, ok)); }
  hint(who, quest, st) { return new Promise((ok) => this.run([{ w: who, s: QUESTS[quest].stages[st].wait[code() === 'en' ? 1 : 0] }], who, ok, { ask: 1 })); }
  /** A decision taken with somebody: it can be put off, and says so. */
  decide(who, quest) {
    const g = this.g.sim.stage(quest), e = this.open(l(QUESTS[quest]), `<p class="lead">${g.ask[code() === 'en' ? 1 : 0]}</p>${g.options.map((k) => `<button class="btn soft opt" data-o="${k}">${l(OPTIONS[k])}</button>`).join('')}<button class="btn soft" id="n">${t('notYet')}</button>`, { cls: 'low' });
    this.click('.opt', (b) => { this.close(); this.g.sim.choose(quest, b.dataset.o); }, e); this.click('#n', () => this.close(), e);
  }
  ferry(from) {
    const s = this.g.sim.s, e = this.open(t('ferry'), `<p class="lead">${t('ferryT')}</p>${W.DOCKS.filter((d) => s.docks.includes(d.id) && d.id !== from).map((d) => `<button class="btn soft opt" data-d="${d.id}">${t(`docks.${d.id}`)}</button>`).join('')}${s.docks.length < W.DOCKS.length ? `<p class="note">${t('ferryMore')}</p>` : ''}`, { cls: 'low' });
    this.click('.opt', (b) => { this.close(); this.g.sail(b.dataset.d); }, e);
  }
  errand(who, e, done) { const pick = (o) => o[who][code() === 'en' ? 1 : 0]; return new Promise((ok) => this.run([{ w: who, s: done ? pick(ERRANDS.thanks) : fill(pick(ERRANDS[e.kind]), { x: e.kind === 'draw' ? l(entry(e.x)).toLowerCase() : thing(e) }).replace(/^./, (c) => c.toUpperCase()) }], who, ok, { ask: 1 })); }
  run(lines, who, ok, o = {}) {
    let i = -1, typed = 0, tm = 0; const e = this.say; this.talk = who || 'tu';
    const end = () => { clearInterval(tm); e.hidden = true; e.onclick = null; this.talk = null; this.g.speaking(null, null); this.skip = null; ok(); };
    const next = () => {
      const cur = $('.tx', e); if (i >= 0 && typed < lines[i].s.length) { typed = lines[i].s.length; cur.textContent = lines[i].s; return; }
      i++; if (i >= lines.length) { const pats = o.ask && who && this.g.sim.s.step >= STEPS.indexOf('bottiglie') ? this.g.sim.patterns(who) : []; if (pats.length && !this.asked) { this.asked = 1; return choices(); } this.asked = 0; return end(); }
      const { w, s } = lines[i], letter = lines[i].letter || (w === 'nives' && o.letters), nar = w === 'tu' && !letter, P = PEOPLE[w]; typed = 0;
      e.className = `say ${letter ? 'letter' : nar ? 'nar' : ''}`; e.style.setProperty('--c', P?.colour || '#4a5a60'); e.innerHTML = `${nar || letter ? '' : `<b class="nm">${P.name}<small>${l(P.role)}</small></b>`}<p class="tx"></p><p class="sr" aria-live="polite"></p><button class="nx" aria-label="${t('next')}">${svg('arrow')}</button>`; e.hidden = false; $('.sr', e).textContent = s; const m = i === lines.length - 1 && o.ask && who && w === who && this.g.sim.giftFor(who); if (m) { const q = document.createElement('button'); q.className = 'gift'; q.innerHTML = `${svg('gift')}<span>${t('bonds.give', { x: l(MATERIALS[m]).toLowerCase() })}</span>`; e.append(q); q.onclick = () => { if (!this.g.sim.give(who)) return; lines.push({ w: who, s: BONDS[who].thanks[code() === 'en' ? 1 : 0] }); typed = lines[i].s.length; next(); }; }
      this.g.speaking(nar || letter ? null : w, nar || letter ? this.lastWho || who : w); if (!nar && !letter) this.lastWho = w; this.g.audio.motif(letter ? 'nives' : w);
      clearInterval(tm); const tx = $('.tx', e); if (this.g.set.motion) { typed = s.length; tx.textContent = s; } else tm = setInterval(() => { typed = Math.min(s.length, typed + 2); tx.textContent = s.slice(0, typed); if (typed >= s.length) { clearInterval(tm); this.g.speaking(null, undefined); } }, 34);
      $('.nx', e).focus({ preventScroll: true });
    };
    const choices = () => {
      const S = this.g.sim, list = S.patterns(who), P = PEOPLE[who]; e.className = 'say pick'; e.innerHTML = `<b class="nm">${P.name}<small>${S.s.knots} ${S.s.knots === 1 ? t('knot') : t('knots')}</small></b><p class="tx">${t('teachT', { x: P.name })}:</p><div class="cards">${list.map((k) => `<button class="card ${S.s.knots >= OBJECTS[k].knots ? '' : 'dim'}" data-k="${k}"><i class="pic" data-i="o:${k}"></i><b>${l(OBJECTS[k])}</b><em>${svg('knot')}${OBJECTS[k].knots}</em></button>`).join('')}</div><button class="btn soft" id="bye">${t('bye')}</button>`;
      this.icons(e); this.click('.card', (b) => { if (S.learn(b.dataset.k)) { if (S.patterns(who).length) choices(); else { this.asked = 0; end(); } } else { this.g.audio.play('no'); this.toast(`${OBJECTS[b.dataset.k].knots} ${t('knots')}`); } }, e); this.click('#bye', () => { this.asked = 0; end(); }, e); e.onclick = null;
    };
    this.asked = 0; this.skip = next; e.onclick = (ev) => { if (!ev.target.closest('.card,#bye,.gift')) next(); }; next();
  }

  /* ---------- placing ---------- */
  editBar(st) {
    const e = $('#edit'); e.hidden = !st; if (!st) { this.editKey = ''; return; }
    const key = `${st.k}|${st.id || ''}|${st.why || ''}|${this.g.sim.undoStack.length > 0}|${code()}`; if (key === this.editKey) return; this.editKey = key;
    e.innerHTML = `<p>${st.k ? (st.why ? t(`why.${st.why}`) : l(OBJECTS[st.k])) : t('arrangeHint')}</p><div>${`<button class="round" data-a="end" aria-label="${t('done')}">${svg('close')}<span>${t('done')}</span></button>`}${this.g.sim.undoStack.length ? `<button class="round" data-a="undo">${svg('undo')}<span>${t('undo')}</span></button>` : ''}${st.k ? `${st.id ? `<button class="round" data-a="store">${svg('store')}<span>${t('store')}</span></button>` : ''}<button class="round" data-a="rot">${svg('rotate')}<span>${t('rotate')}</span></button><button class="round main" data-a="ok" ${st.why ? 'disabled' : ''}>${svg('check')}<span>${t('place')}</span></button>` : ''}</div>`; e.classList.toggle('bad', !!st.why);
    this.click('button', (b) => this.g.editAct(b.dataset.a), e);
  }

  /* ---------- photo ---------- */
  photoBar(f, { pose, touch } = {}) {
    const e = $('#photo'); e.hidden = !f; if (!f) { e.classList.remove('used'); return; } const had = document.activeElement?.dataset?.a;
    e.innerHTML = `<p>${t(touch ? 'photo.hint' : 'photo.hintKeys')}</p><div class="lights" role="group" aria-label="${t('photo.light')}">${[null, 0.5, 1.4, 2.55, 3.5].map((h, i) => `<button data-a="h" data-h="${h ?? ''}" aria-pressed="${f.hour === h}">${i ? t(`phases.${i - 1}`) : t('photo.now')}</button>`).join('')}</div><div class="tools"><button class="round" data-a="end">${svg('close')}<span>${t('photo.end')}</span></button><button class="round main" data-a="shoot" aria-label="${t('photo.shoot')}">${svg('camera')}</button>${pose ? `<button class="round" data-a="pose" aria-label="${t('photo.pose')}: ${t(`photo.poses.${f.pose || 'no'}`)}">${svg('person')}<span>${t(`photo.poses.${f.pose || 'no'}`)}</span></button>` : '<i class="round none"></i>'}</div>`;
    this.click('button', (b) => this.g.photoAct(b.dataset.a, b.dataset.h), e); if (had) $(`[data-a="${had}"]`, e)?.focus({ preventScroll: true });
  }
  photoView(url, save) {
    const e = this.open(t('photo.yours'), `<img class="shot" src="${url}" alt="${t('photo.alt')}"><div class="two"><button class="btn soft" id="n">${t('photo.again')}</button><button class="btn" id="y">${t('photo.save')}</button></div>`, { cls: 'low' }); this.click('#n', () => this.close(), e); this.click('#y', save, e);
  }
}
