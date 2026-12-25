// The match interface: a scoreboard, a dock, a few words. Everything here is
// drawn by the browser on top of the pitch and driven by Play.
import { t, esc, num, pick } from '../ui/i18n.js';
import { crest } from '../ui/crest.js';
import { h, sheet, icon, toast, ask } from '../ui/sheet.js';
import { boardHTML, wireBoard, edgeKey, edgeTag, manRow, slotOf } from '../ui/tactics.js';
import { roleFit } from '../engine/tactics.js';
import { overall } from '../engine/people.js';
import { polish } from '../ui/glass.js';
import { analyse } from './story.js';

export class Hud {
  constructor(root) { this.root = root; }
  $(s) { return this.root.querySelector(s); }
  start(P) {
    this.P = P; const [a, b] = P.clubs;
    this.root.innerHTML = `<div class="hud" data-phase="intro">
      <section class="score glass lens" aria-label="${esc(a.name)} - ${esc(b.name)}"><div class="row">${crest(a, 30)}<b class="n">${esc(a.name)}</b><output class="sc" aria-live="polite">0-0</output><b class="n r">${esc(b.name)}</b>${crest(b, 30)}</div><div class="row2"><span class="min">0'</span><span class="mo"><i></i></span></div></section>
      <div class="think" hidden><span>${t('think')}</span><i><b></b></i></div>
      <div class="loft glass" hidden role="group" aria-label="${esc(t('loft.label'))}">${['auto', 'bassa', 'alta'].map((k) => `<button class="btn" data-loft="${k}" aria-pressed="${k === 'auto'}">${t('loft.' + k)}</button>`).join('')}</div>
      <div class="mates" aria-hidden="true"></div><p class="aimtag" hidden></p><div class="glove" hidden>${icon('hand')}</div>
      <div class="kcard glass" hidden></div><div class="result" hidden role="status"></div><div class="banner" hidden></div>
      <p class="say glass" aria-live="polite"></p><p class="hint" role="status"></p>
      <button class="btn round stop" data-do="pause" hidden aria-label="${esc(t('ui.pause'))}">${icon('pause')}</button><button class="btn skip" data-do="hand" hidden>${t('ui.auto')}</button>
      <nav class="dock glass lens" aria-label="${esc(t('ui.tactics'))}"><button class="btn" data-do="tactics"><span class="pl"></span><small class="ed"></small></button><button class="btn" data-do="subs">${icon('subs')}<small>${t('ui.subs')}</small></button><button class="btn" data-do="speed" aria-pressed="false">${icon('fast')}<small>${t('ui.speed')}</small></button><button class="btn" data-do="pause">${icon('pause')}<small>${t('ui.pause')}</small></button></nav></div>`;
    this.el = this.$('.hud'); this.click = (e) => { const l = e.target.closest('[data-loft]'), d = e.target.closest('[data-do]'); if (l) { P.loft = l.dataset.loft; this.root.querySelectorAll('[data-loft]').forEach((q) => q.setAttribute('aria-pressed', q === l)); P.sound.play('tap'); } else if (d) this[d.dataset.do]?.(); }; this.root.addEventListener('click', this.click);
    this.dock(); this.score(P); polish(this.root); this.say(pick('say.kickoff', P.match.seed));
  }
  stop() { this.root.removeEventListener('click', this.click); this.root.innerHTML = ''; }
  phase(P, p) { this.el.dataset.phase = p; const m = p === 'moment'; this.$('.think').hidden = !m || !P.hands; this.$('.loft').hidden = !m || !P.hands || !P.att || P.m.kind === 'rigore'; this.$('[data-do=hand]').hidden = !m || !P.hands; this.$('.stop').hidden = !m; this.$('.kcard').hidden = p !== 'card'; if (!m) { this.aim(null); this.tackle(null); this.glove(null); } if (p === 'flow') { this.$('.banner').hidden = true; this.dock(); } }
  score(P) { const s = P.match.score, sc = this.$('.sc'); const v = `${s[0]}-${s[1]}`; if (sc.textContent !== v) sc.textContent = v; this.$('.min').textContent = Math.floor(P.match.minute) + "'"; const k = P.match.momentum; const i = this.$('.mo i'); i.style.transform = `translateX(${k > 0 ? -50 : 0}%) scaleX(1)`; i.style.width = Math.abs(k) * 50 + '%'; i.style.left = k > 0 ? 50 - k * 50 + '%' : '50%'; i.style.transform = ''; i.style.background = P.kits[k > 0 ? 0 : 1].a; }
  dock() { const { match, me } = this.P, s = match.sides[me], e = match.edge(me); this.$('.pl').textContent = t('plan.' + (s.next?.plan || s.plan)); this.$('.ed').innerHTML = edgeTag(s.next ? 0 : e); this.$('.ed').className = 'ed ' + edgeKey(e); }
  tick(P) { if (P.phase !== 'moment' || !P.hands) return; const v = P.free ? 1 : P.think / P.thinkMax, b = this.$('.think b'); b.style.transform = `scaleX(${Math.max(0, v)})`; this.$('.think').classList.toggle('low', v < 0.3); }
  say(txt, kind) { const e = this.$('.say'); if (!e || !txt) return; e.textContent = txt; e.dataset.k = kind || ''; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); }
  hint(txt) { const e = this.$('.hint'); if (e && e.textContent !== txt) e.textContent = txt; }
  pulse(k) { this.$(`[data-do=${k}]`)?.classList.add('pulse'); }
  aim(a) { const e = this.$('.aimtag'); if (!e) return; if (!a) { e.hidden = true; return; } e.hidden = false; const s = a.offside ? 'bad' : a.kind === 'run' || a.kind === 'carry' ? '' : a.sure > 0.72 ? 'good' : a.sure > 0.45 ? 'fair' : 'bad', x = a.chance != null ? ` ${Math.round(a.chance * 100)}%` : ''; const v = (a.offside ? t('aim.offside') : t('aim.' + (a.loft ? 'loft' : a.kind))) + (a.offside ? '' : x); if (e.textContent !== v) e.textContent = v; e.dataset.s = s; e.classList.toggle('under', a.kind === 'shot'); }
  mates(l, P) { const b = this.$('.mates'); if (!b) return; while (b.children.length < l.length) b.append(h('<i><b></b></i>')); [...b.children].forEach((e, i) => { const q = l[i]; e.hidden = !q; if (!q) return; e.style.transform = `translate(${q.x}px,${q.y}px)`; e.style.setProperty('--a', q.a + 'rad'); const n = P.match.player(P.me, q.id)?.num ?? ''; if (e.firstChild.textContent !== String(n)) e.firstChild.textContent = n; e.style.setProperty('--k', P.kits[P.me].a); }); }
  glove(q, on) { const e = this.$('.glove'); if (!e) return; e.hidden = !q; if (q) { e.style.transform = `translate(${q.x}px,${q.y}px)`; e.classList.toggle('on', !!on); } }
  tackle(s) { if (this.tk === s) return; this.tk = s; if (s) this.hint(s === 'go' ? t('tackle.go') : t('tackle.wait')); this.el.dataset.tk = s || ''; }
  card(P, n) { const at = P.clubs[n.side], c = this.$('.kcard'), pl = n.plans, v = { p: t('plan.' + pl[n.side]), q: t('plan.' + pl[1 - n.side]).toLowerCase(), o: P.clubs[1 - n.side].name }; c.hidden = false; c.innerHTML = `${crest(at, 54)}<div><small>${P.hands ? t(P.att ? 'card.att' : 'card.def') : t('card.hands')} · ${Math.floor(P.match.minute)}'</small><h2>${t('kind.' + n.kind)}</h2><p>${n.text ? t(n.text) : n.why === 'despite' ? t('why.despite', { p: v.p.toLowerCase(), q: t('plan.' + pl[1 - n.side]) }) : t('why.' + n.why, v)}</p></div>`; c.dataset.side = P.att ? 'att' : 'def'; }
  result(txt, why, good) { const e = this.$('.result'); if (!e) return; e.hidden = !txt; if (txt) { e.innerHTML = `<b class="glass">${esc(txt)}</b>${why ? `<span>${esc(why)}</span>` : ''}`; e.dataset.g = good ? 1 : 0; this.hint(''); } }
  goal(P, d) { const i = P.n.side, e = this.$('.banner'), man = P.M.man(i, d.shooter), as = d.assist && P.M.man(i, d.assist); this.hint(''); e.hidden = false; e.dataset.us = i === P.me ? 1 : 0; e.innerHTML = `${crest(P.clubs[i], 64)}<strong>${t('res.goal')}</strong><p>${t('goal.by', { n: esc(man), m: Math.floor(P.match.minute) })}${P.n.kind === 'rigore' ? ` (${t('goal.pen')})` : ''}</p><small>${as ? t('goal.assist', { n: esc(as) }) + '. ' : ''}${t('goal.chance', { x: Math.round(d.xg * 100) })}</small>`; }
  replay(on) { const e = this.$('.banner'); if (!e) return; if (on) { e.innerHTML = `<span class="rep glass">${t('replay')}</span>`; e.hidden = false; e.dataset.us = 2; this.hint(t('replay.skip')); } else { e.hidden = true; } }
  pens(S, P) { let e = this.$('.pens'); if (!e) { e = h('<div class="pens glass"></div>'); this.el.append(e); } e.innerHTML = [0, 1].map((i) => `<div>${crest(P.clubs[i], 22)}<span>${S.marks[i].map((g) => `<i class="${g ? 'g' : 'm'}">${g ? '●' : '×'}</i>`).join('')}</span><b>${S.s[i]}</b></div>`).join(''); }
  // ------------------------------------------------------------ buttons
  hand() { this.P.handOver(); this.$('[data-do=hand]').hidden = true; this.$('.think').hidden = this.$('.loft').hidden = true; }
  speed() { const P = this.P; P.fast = P.fast === 1 ? 2.4 : 1; this.$('[data-do=speed]').setAttribute('aria-pressed', P.fast > 1); }
  async tactics() {
    const P = this.P, m = P.match, s = m.sides[P.me], o = m.sides[P.opp]; if (P.phase === 'end') return; P.pause(true); this.$('[data-do=tactics]').classList.remove('pulse');
    await sheet({ title: t('ui.tactics'), sub: `${esc(P.clubs[P.opp].name)}: ${t('plan.' + o.plan)}, ${t('ment.' + o.mentality).toLowerCase()}, ${o.shape}`, html: `<p class="note"></p>${boardHTML(s, o.plan)}`, actions: [{ id: 'ok', label: t('ui.resume'), kind: 'main' }], onMount: (el) => { const note = () => { el.querySelector('.note').textContent = s.next ? t('plan.wait', { m: Math.floor(s.next.at) }) : t('edge.' + edgeKey(m.edge(P.me))); }; note(); wireBoard(el, (c) => { m.order(P.me, c); P.sound.play('tap'); note(); }); } });
    P.recast(); P.amb.set(m.sides.map((q) => q.lineup), m.sides.map((q) => q.shape)); this.dock(); P.pause(false);
  }
  async subs() { const P = this.P; if (P.phase === 'end') return; P.pause(true); this.$('[data-do=subs]').classList.remove('pulse'); await subSheet(P); P.recast(); P.amb.set(P.match.sides.map((q) => q.lineup), P.match.sides.map((q) => q.shape)); P.pause(false); }
  async pause() {
    const P = this.P; if (P.phase === 'end' || document.querySelector('dialog[open]')) return; P.pause(true); const v = await sheet({ title: t('pause.title'), html: `<div class="stack">${P.drills ? '' : `<button class="btn" data-a="assist">${t('pause.assist')}</button>`}<button class="btn" data-a="settings">${t('set.title')}</button><button class="btn" data-a="quit">${t('pause.quit')}</button></div>`, actions: [{ id: 'ok', label: t('ui.resume'), kind: 'main' }] });
    if (v === 'assist') { P.pause(false); return P.assist(); } if (v === 'settings') { await P.onSettings?.(); } if (v === 'quit' && await ask(t('pause.quit'), t(P.drills ? 'tut.quit' : 'pause.quit.sure'), t('pause.quit'))) { P.dispose(); return P.onQuit?.(); } P.pause(false);
  }
  async half(P) {
    const m = P.match, me = P.me, f = await sheet({ cls: 'tall', closable: false, title: t('half.title'), sub: line(P), html: `${statsHTML(P)}<h3>${t('full.why')}</h3>${why(P)}<h3>${t('half.talk')}</h3><div class="talks">${['calma', 'carica', 'critica'].map((k) => `<button class="btn plan" data-talk="${k}" aria-pressed="false"><b>${t('talk.' + k)}</b><small>${t(`talk.${k}.d`)}</small></button>`).join('')}</div><p class="note" role="status"></p><div class="pair"><button class="btn" data-t>${icon('board')} ${t('ui.tactics')}</button><button class="btn" data-s>${icon('subs')} ${t('ui.subs')}</button></div>`, actions: [{ id: 'go', label: t('half.start'), kind: 'main' }],
      onMount: (el) => el.addEventListener('click', async (e) => { const b = e.target.closest('[data-talk]'); if (b && !this.said) { this.said = true; const v = m.talk(me, b.dataset.talk); el.querySelectorAll('[data-talk]').forEach((q) => { q.setAttribute('aria-pressed', q === b); q.disabled = q !== b; }); el.querySelector('.note').textContent = t(v > 0.55 ? 'talk.good' : v > 0.05 ? 'talk.ok' : 'talk.bad'); P.sound.play(v > 0.05 ? 'good' : 'bad'); } if (e.target.closest('[data-s]')) await subSheet(P); if (e.target.closest('[data-t]')) await sheet({ title: t('ui.tactics'), html: boardHTML(m.sides[me], m.sides[1 - me].plan), actions: [{ id: 'ok', label: t('ui.ok'), kind: 'main' }], onMount: (q) => wireBoard(q, (c) => { m.order(me, c); const s = m.sides[me]; if (s.next) { s.plan = s.next.plan; s.next = null; } }) }); }) });
    this.said = false; m.coach(1 - me); const o = m.sides[1 - me]; if (o.next) { o.plan = o.next.plan; o.next = null; } this.dock(); return f;
  }
  taught() { return sheet({ closable: false, title: t('tut.done'), html: `<p>${t('tut.done.d')}</p>`, actions: [{ id: 'menu', label: t('ui.back') }, { id: 'career', label: t('menu.new'), kind: 'main' }] }); }
  full(P, r) { this.$('.pens')?.remove(); return fullSheet(P.match, P.clubs, P.me, r); }
}
const line = (P) => `${esc(P.clubs[0].name)} ${P.match.score.join('-')} ${esc(P.clubs[1].name)}`;
const why = (P) => `<ul class="why">${analyse(P.match, P.me).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
export function statsHTML(P) { const [a, b] = P.match.sides, m = Math.max(1, Math.floor(P.match.minute)), po = Math.round((a.st.poss / m) * 100), rows = [['poss', po + '%', 100 - po + '%', po, 100 - po], ['shots', a.st.shots, b.st.shots], ['on', a.st.on, b.st.on], ['xg', num(a.st.xg, 1), num(b.st.xg, 1), a.st.xg, b.st.xg], ['corners', a.st.corners, b.st.corners], ['fouls', a.st.fouls, b.st.fouls]]; return `<table class="stats"><caption class="vh">${t('full.why')}</caption><thead class="vh"><tr><th>${esc(P.clubs[0].name)}</th><th></th><th>${esc(P.clubs[1].name)}</th></tr></thead><tbody>${rows.map(([k, x, y, p = x, q = y]) => { const w = p + q ? (p / (p + q)) * 100 : 50; return `<tr><td>${x}</td><th scope="row">${t('st.' + k)}<i class="cmp"><b style="width:${w}%"></b></i></th><td>${y}</td></tr>`; }).join('')}</tbody></table>`; }
export async function fullSheet(match, clubs, me, r) {
  const P = { match, clubs, me }, b = match.best(), w = match.winner, goals = (i) => match.sides[i].scorers.map((q) => `${esc(match.player(i, q.id).last)} ${q.m}'`).join(', '), rate = match.sides[me].played;
  for (;;) { const v = await sheet({ cls: 'tall full ' + r, closable: false, title: t('full.' + r), sub: match.pens ? t('full.pens', { a: match.pens[0], b: match.pens[1] }) : t('full.title'), html: `<div class="big">${crest(clubs[0], 62, clubs[0].name)}<b>${match.score.join('-')}</b>${crest(clubs[1], 62, clubs[1].name)}</div><div class="gl"><span>${goals(0)}</span><span>${goals(1)}</span></div><h3>${t('full.why')}</h3>${why(P)}<p class="best">${icon('star')} ${t('full.best')}: <b>${esc(match.player(b.side, b.id).last)}</b> ${num(b.v, 1)}</p>${statsHTML(P)}<details><summary>${t('full.ratings')}</summary><ul class="men">${[...rate].map((id) => [match.player(me, id), match.sides[me].rate[id]]).sort((x, y) => y[1] - x[1]).map(([p, q]) => `<li><span class="rs">${t('rs.' + p.role)}</span><span class="nm"><b>${esc(p.last)}</b></span><span class="ov">${num(q, 1)}</span></li>`).join('')}</ul></details>`, actions: [{ id: 'share', label: t('ui.share') }, { id: 'go', label: t('ui.go'), kind: 'main' }] });
    if (v !== 'share') return v; const text = t('share.text', { h: clubs[0].name, a: match.score[0], b: match.score[1], w: clubs[1].name }); try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast(t('ui.copied')); } } catch { /* the person closed the share panel */ } }
}
async function subSheet(P) {
  const m = P.match, i = P.me, s = m.sides[i];
  for (;;) {
    const left = 5 - s.subs, off = await sheet({ cls: 'tall', title: t('sub.title', { n: s.subs }), sub: t(left > 0 ? 'sub.out' : 'sub.none'), html: `<ul class="men">${s.lineup.map((id, k) => id && [id, k]).filter(Boolean).sort((a, b) => s.energy[a[0]] - s.energy[b[0]]).map(([id, k]) => `<li><button class="btn man" ${left > 0 ? '' : 'disabled'} data-a="${id}">${manRow(s.by.get(id), slotOf(s.shape, k), s.energy[id], t('st.rate', { r: num(s.rate[id], 1) }))}</button></li>`).join('')}</ul>` }); if (!off) return;
    const slot = slotOf(s.shape, s.lineup.indexOf(off)), val = (q) => overall(s.by.get(q), slot) * roleFit(slot, s.by.get(q).role), inn = await sheet({ cls: 'tall', title: t('sub.in', { n: esc(m.player(i, off).last) }), sub: t('role.' + slot), html: `<ul class="men">${s.bench.slice().sort((a, b) => val(b) - val(a)).map((id) => `<li><button class="btn man" data-a="${id}">${manRow(s.by.get(id), slot, Math.max(88, s.energy[id]))}</button></li>`).join('')}</ul>` });
    if (inn && m.sub(i, off, inn)) { P.sound?.play('good'); P.hud?.say(t('say.sub', { t: P.clubs[i].name, a: m.player(i, inn).last, b: m.player(i, off).last })); return; }
  }
}
