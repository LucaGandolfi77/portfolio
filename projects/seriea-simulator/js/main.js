// Campanile: ties the pages, the career and the match together.
import { t, setLang, getLang, guessLang, esc, L } from './ui/i18n.js';
import { sheet, ask, toast, icon, h } from './ui/sheet.js';
import { polish, setGlass, followLight, nudge } from './ui/glass.js';
import { boardHTML, wireBoard, seg, manRow } from './ui/tactics.js';
import * as V from './ui/screens.js';
import * as S from './season/season.js';
import { save, load, erase, pack, unpack, settings, saveSettings } from './season/save.js';
import { club } from './data/clubs.js';
import { SHAPES, roleFit } from './engine/tactics.js';
import { overall } from './engine/people.js';
import { hashSeed } from './engine/rng.js';
import { Sound } from './audio/sound.js';
import { quickMatch, lessons } from './quick.js';

const $ = (s, el = document) => el.querySelector(s), app = $('#app'), root = document.documentElement;
const opt = { lang: guessLang(), fx: 0.8, crowd: 0.7, music: 0.45, motion: 'auto', glass: 'auto', defend: true, level: 'domenica', ...settings() };
let g = null, route = 'title', view = 'tb', pickClub = 'borgorivo', quick = { home: 'borgorivo', away: 'roccabruma', side: '0', even: '1', sky: 'evening', level: opt.level }, play = null, eng = null, nogl = false, working = null;
const sound = new Sound({ fx: opt.fx, crowd: opt.crowd, music: opt.music });
const store = () => { if (g && !save(g)) toast(t('save.fail')); };
const calm = () => opt.motion === 'calm' || (opt.motion === 'auto' && matchMedia('(prefers-reduced-motion: reduce)').matches);
function apply() { setLang(opt.lang); if (calm()) root.dataset.calm = '1'; else delete root.dataset.calm; setGlass(opt.glass); for (const k of ['fx', 'crowd', 'music']) sound.volume(k, opt[k]); saveSettings(opt); document.title = `${t('app.name')} — Luca Gandolfi`; }
const scene = (id) => root.style.setProperty('--scene', `url("${new URL(`../assets/scene-${id}.webp`, import.meta.url).href}")`);

// ------------------------------------------------------------ pages
const PAGE = { title: () => V.title(g), create: () => V.create(pickClub, opt.level), quick: () => V.quick(quick), hub: () => V.hub(g) + V.tabs('hub'), team: () => V.team(g) + V.tabs('team'), league: () => V.league(g, view) + V.tabs('league'), market: () => V.market(g) + V.tabs('market'), end: () => V.end(g) };
function paint() { app.innerHTML = PAGE[route](); scene(club(route === 'create' ? pickClub : route === 'quick' ? quick.home : g?.me || 'borgorivo').ground); polish(app); nudge(); }
/** Redraws the same page without moving the reader or the focus. */
function draw() { const a = document.activeElement, y = scrollY, at = a && app.contains(a) && [...a.attributes].find((x) => /^data-(?!l[ik]$)/.test(x.name)), group = a?.closest?.('[data-seg]')?.dataset.seg; root.classList.add('vt'); paint(); scrollTo(0, y); if (at) $(`${group ? `[data-seg="${group}"] ` : ''}[${at.name}="${CSS.escape(at.value)}"]`, app)?.focus({ preventScroll: true }); }
function go(r) {
  if (['hub', 'team', 'league', 'market'].includes(r) && !g) r = 'title'; if (r === 'hub' && S.seasonOver(g)) r = 'end'; route = r; const step = () => { paint(); scrollTo(0, 0); $('h1', app)?.focus({ preventScroll: true }); };
  if (document.startViewTransition && !calm() && !document.hidden) { root.classList.add('vt'); document.startViewTransition(step); } else { root.classList.toggle('vt', false); step(); }
  if (r === 'end') { const f = S.finishSeason(g).fate; store(); if (f === 'up') sound.great(); else if (f === 'champion') { sound.great(); sound.peal(club(g.me).bell, 4); } }
}
const busy = (text) => { const e = h(`<div class="busy" role="status"><div>${icon('bell')}${text}</div></div>`); document.body.append(e); return () => e.remove(); };
const pause = (ms = 0) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------ the pitch, loaded only when needed
let coming = null;
function engine() { return (coming ??= (async () => { const [{ Stage }, { Play }, { Hud }] = await Promise.all([import('./render/stage.js'), import('./match/play.js'), import('./match/hud.js')]); const canvas = $('#pitch'), stage = await Stage.create(canvas); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); play?.hud.pause(); }); return { stage, Play, hud: new Hud($('#hud')) }; })().catch((e) => { coming = null; throw e; })); }
const hasGL = () => { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch { return false; } };
/** o: { match, clubs, me, level, sky, drills, onResult } → the match, or null when left early */
async function onPitch(o) {
  const done = busy(t('loading')); try { if (nogl || !hasGL()) throw new Error('no webgl'); eng = await engine(); const H = o.clubs[0]; await eng.stage.ground.build(H.ground); eng.stage.ground.crowd(o.fill ?? 0.8, hashSeed(H.id) % 97); eng.stage.weather(o.sky); }
  catch (e) { console.warn(e); done(); nogl = !hasGL(); await sheet({ title: t('app.name'), html: `<p>${t(nogl ? 'nogl' : 'load.fail')}</p>`, actions: [{ id: 'ok', label: t('ui.ok'), kind: 'main' }] }); return null; }
  $('#match').hidden = false; app.inert = true; root.classList.add('playing'); eng.stage.resize(); done();
  return new Promise((res) => {
    const out = (v, extra) => { play = null; $('#match').hidden = true; app.inert = false; root.classList.remove('playing'); sound.music(opt.music > 0); res(v ?? extra ?? null); };
    play = new eng.Play({ stage: eng.stage, hud: eng.hud, sound, match: o.match, clubs: o.clubs, me: o.me, level: o.level, defend: opt.defend || !!o.drills, calm: calm(), drills: o.drills, onResult: o.onResult, onEnd: out, onQuit: () => out(null), onSettings: () => settingsSheet(true) });
    let last = performance.now(); const loop = (n) => { if (!play) return; const d = (n - last) / 1000; last = n; play.frame(d); requestAnimationFrame(loop); }; requestAnimationFrame(loop); if (document.hidden) play.hud.pause();
  });
}

// ------------------------------------------------------------ career
/** Plays the rest of the week and closes it; the save happens in one go. */
async function endWeek(f, m) { const w = g.week; if (f) S.applyMatch(g, f, m); let n = 0; for (const _ of S.otherMatches(g)) if (++n % 2 === 0) await pause(); const rep = S.closeWeek(g); store(); return { rep, w }; }
async function weekSheet({ rep, w }) { const L1 = S.WEEKS_TYPE(w); await sheet({ cls: 'tall', title: t('wk.title'), sub: L1 === 'L' ? t('wk.pos', { p: S.place(g) }) : t('cup'), html: V.weekHTML(g, rep, w), actions: [{ id: 'ok', label: t('ui.go'), kind: 'main' }] }); go('hub'); }
async function eventSheet() {
  if (!g.event) return; const e = V.eventText(g), i = await sheet({ closable: false, title: e.title, html: `<p>${e.text}</p><div class="choices">${e.choices.map((c, k) => `<button class="btn" data-a="${k}">${c.label}${c.risk ? `<small>${t('ev.risk')}</small>` : ''}</button>`).join('')}</div>` });
  const r = S.choose(g, +i); store(); if (!r) return; sound.play(r.luck ? 'good' : 'bad'); const sign = (v) => (typeof v === 'number' ? (v > 0 ? '+' : '−') + Math.abs(v) : esc(v));
  await sheet({ title: e.choices[+i].label, html: `<p>${esc(L(r.text))}</p><h3>${t('ev.effects')}</h3><ul class="fxl">${r.fx.map((q) => `<li><span>${t('fx.' + q.k, { p: esc(r.who || '') })}</span><b>${q.k === 'miss' ? q.v : sign(q.v)}</b></li>`).join('')}</ul>`, actions: [{ id: 'ok', label: t('ui.go'), kind: 'main' }] }); draw();
}
async function playWeek() {
  await eventSheet(); const f = S.myFixture(g); if (!f || working) return; working = true; let week = null;
  try { const m = S.makeMatch(g, f, true), clubs = [club(f.h), club(f.a)], me = f.h === g.me ? 0 : 1; const r = await onPitch({ match: m, clubs, me, level: g.level, sky: S.weatherFor(g, f), fill: clubs[0].d === 1 ? 0.92 : f.comp === 'C' ? 0.85 : 0.72, onResult: (x) => { week = endWeek(f, x); } }); if (r || week) { const stop = busy(t('wk.wait')), q = await week; stop(); await weekSheet(q); } } finally { working = false; }
}
async function assistWeek(rest) {
  if (working) return; await eventSheet(); working = true; const stop = busy(t('wk.wait')); await pause(30); let q, m, f; try { f = S.myFixture(g); m = f && S.delegate(g); q = await endWeek(f, m); } finally { stop(); working = false; }
  if (m && !rest) { const { fullSheet } = await import('./match/hud.js'), me = f.h === g.me ? 0 : 1, w = m.winner; await fullSheet(m, [club(f.h), club(f.a)], me, w === me ? 'win' : w == null ? 'draw' : 'loss'); } await weekSheet(q);
}
const board = () => { const my = S.mine(g), f = S.myFixture(g), op = f && S.sideFor(g, f.h === g.me ? f.a : f.h); return sheet({ cls: 'tall', title: t('ui.tactics'), sub: op ? t('hub.them', { p: t('plan.' + op.plan) }) : '', html: boardHTML({ plan: my.plan, shape: my.shape, mentality: g.mentality, intensity: g.intensity }, op?.plan), actions: [{ id: 'ok', label: t('ui.ok'), kind: 'main' }], onMount: (el) => wireBoard(el, tactic) }).then(draw); };
function tactic(c) { const my = S.mine(g); if (c.plan) my.plan = c.plan; if (c.shape && c.shape !== my.shape) { my.shape = c.shape; g.lineup = null; } if (c.mentality) g.mentality = c.mentality; if (c.intensity) g.intensity = c.intensity; sound.play('tap'); store(); }
async function swap(i) {
  const my = S.mine(g), XI = S.eleven(g, g.me).slice(), slot = SHAPES[my.shape][i][0], by = new Map(my.squad.map((p) => [p.id, p])), val = (p) => overall(p, slot) * roleFit(slot, p.role), l = my.squad.filter((p) => p.id !== XI[i] && !p.ban && !p.hurt).sort((a, b) => val(b) - val(a));
  const v = await sheet({ cls: 'tall', title: t('team.swap', { n: esc(by.get(XI[i])?.last || '') }), sub: t('role.' + slot), html: l.length ? `<ul class="men">${l.map((p) => `<li><button class="btn man" data-a="${p.id}">${manRow(p, slot, p.energy, XI.includes(p.id) ? t('team.eleven') : '')}</button></li>`).join('')}</ul>` : `<p>${t('team.few')}</p>` }); if (!v) return;
  const j = XI.indexOf(v), old = XI[i]; XI[i] = v; if (j >= 0) XI[j] = old; g.lineup = XI; store(); draw();
}
async function man(id) {
  const p = S.mine(g).squad.find((q) => q.id === id); if (!p) return; const n = S.offer(p), v = await sheet({ title: esc(`${p.first} ${p.last}`), sub: t('p.num', { n: p.num }), html: V.playerCard(g, p, club(g.me).kit.a), actions: [{ id: 'sell', label: t('mk.sell', { n }) }, { id: 'ok', label: t('ui.ok'), kind: 'main' }] });
  if (v !== 'sell' || !(await ask(esc(p.last), t('mk.sell.sure', { p: esc(p.last), n }), t('mk.sell', { n })))) return; const r = S.sell(g, id); toast(r === 'ok' ? t('mk.sold', { p: p.last }) : t('mk.' + r)); if (r === 'ok') { store(); draw(); }
}
async function hire(id) { const p = g.market.find((q) => q.id === id); if (!p) return; const v = await sheet({ title: esc(`${p.first} ${p.last}`), html: V.playerCard(g, p, '#7b6a55'), actions: [{ id: 'no', label: t('ui.back') }, { id: 'buy', label: t('mk.buy', { n: p.ask }), kind: 'main' }] }); if (v !== 'buy') return; const r = S.buy(g, id); toast(r === 'ok' ? t('mk.ok', { p: p.last }) : t('mk.' + r)); sound.play(r === 'ok' ? 'good' : 'bad'); if (r === 'ok') { store(); draw(); } }
async function start() { if (g && !(await ask(t('menu.new'), t('new.over', { c: esc(club(g.me).name) }), t('menu.new')))) return; const a = new Uint32Array(1); crypto.getRandomValues(a); g = S.newGame({ seed: a[0], me: pickClub, level: opt.level }); store(); sound.peal(club(pickClub).bell, 1); go('hub'); }
async function summer() { const r = S.nextSeason(g); store(); await sheet({ closable: false, title: t('end.summer'), html: `<div class="stack">${r.gone.length ? `<p>${t('end.gone', { p: esc(r.gone.join(', ')) })}</p>` : ''}${r.came.length ? `<p>${t('end.came', { p: esc(r.came.join(', ')) })}</p>` : ''}<p>${t('hub.goal')}: <b>${t('goal.' + g.target)}</b></p></div>`, actions: [{ id: 'ok', label: t('ui.go'), kind: 'main' }] }); go('hub'); }

// ------------------------------------------------------------ quick match, lessons, settings
async function playQuick() { const q = quickMatch(quick), r = await onPitch({ ...q, level: quick.level, sky: quick.sky }); if (r) go('quick'); }
async function tutorial() { const v = await onPitch(lessons()); if (v === 'career') go('create'); }
async function share(text) { try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast(t('ui.copied')); } } catch { /* the panel was closed */ } }
async function settingsSheet(inMatch = false) {
  const range = (k) => `<label class="vol"><span>${t('set.' + k)}</span><input type="range" min="0" max="1" step="0.05" value="${opt[k]}" data-vol="${k}"></label>`, yes = (v) => (v ? 'on' : 'off'); let again = false;
  const v = await sheet({
    cls: 'tall', title: t('set.title'), html: `${inMatch ? '' : `<fieldset class="seg" data-seg="lang"><legend>${t('set.lang')}</legend><div>${[['it', 'Italiano'], ['en', 'English']].map(([k, l]) => `<button type="button" class="btn" data-v="${k}" lang="${k}" aria-pressed="${k === getLang()}">${l}</button>`).join('')}</div></fieldset>`}<h3>${t('set.sound')}</h3>${['fx', 'crowd', 'music'].map(range).join('')}${inMatch ? '' : `<div class="lvwrap">${V.levelSeg(g ? g.level : opt.level)}</div>`}${seg('defend', ['on', 'off'], yes(opt.defend), 'set.def.', t('set.def'))}${seg('motion', ['auto', 'calm'], opt.motion, 'set.motion.', t('set.motion'))}${seg('glass', ['auto', 'solid'], opt.glass, 'set.glass.', t('set.glass'))}${inMatch ? '' : `<p class="meta gap">${t('set.save')}</p><div class="pair">${g ? `<button class="btn" data-a="export">${t('set.export')}</button>` : ''}<button class="btn" data-a="import">${t('set.import')}</button></div>${g ? `<div class="stack gap"><button class="btn danger" data-a="erase">${t('set.erase')}</button></div>` : ''}`}`,
    onMount: (el, close) => {
      el.addEventListener('input', (e) => { const k = e.target.dataset.vol; if (!k) return; opt[k] = +e.target.value; sound.wake(); sound.volume(k, opt[k]); saveSettings(opt); }); el.addEventListener('change', (e) => { if (e.target.dataset.vol === 'fx') sound.play('kick'); if (e.target.dataset.vol === 'crowd') sound.play('clap'); });
      el.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'), f = b?.closest('[data-seg]')?.dataset.seg; if (!f) return; const x = b.dataset.v; b.parentElement.querySelectorAll('.btn').forEach((q) => q.setAttribute('aria-pressed', q === b)); if (f === 'defend') { opt.defend = x === 'on'; if (play) play.defend = opt.defend; } else if (f === 'level') { opt.level = x; if (g) { g.level = x; store(); } el.querySelector('.lvd').textContent = t(`lv.${x}.d`); } else opt[f] = x; apply(); sound.play('tap'); if (play) play.stage.calm = calm(); if (f === 'lang') { again = true; close('lang'); } });
    },
  });
  if (inMatch) return; draw(); if (again) return settingsSheet(); if (v === 'export') { try { await navigator.clipboard.writeText(pack(g)); toast(t('ui.copied')); } catch { await sheet({ title: t('set.export'), html: `<textarea readonly aria-label="${esc(t('set.export'))}">${esc(pack(g))}</textarea>` }); } }
  if (v === 'import') { let el; const k = await sheet({ title: t('set.import'), html: `<label>${t('set.import.d')}<textarea></textarea></label>`, actions: [{ id: 'no', label: t('ui.back') }, { id: 'ok', label: t('set.import'), kind: 'main' }], onMount: (d) => { el = $('textarea', d); } }); if (k !== 'ok') return; const r = unpack(el.value.trim()); if (!r.game) return toast(t('set.import.bad')); if (g && !(await ask(t('set.import'), t('new.over', { c: esc(club(g.me).name) }), t('set.import')))) return; g = r.game; store(); go('hub'); }
  if (v === 'erase' && await ask(t('set.erase'), t('set.erase.sure'), t('set.erase'))) { erase(); g = null; go('title'); }
}

// ------------------------------------------------------------ what a tap does
const ACT = { settings: () => settingsSheet(), tutorial, start, quick: playQuick, play: playWeek, assist: () => assistWeek(), rest: () => assistWeek(true), board, event: eventSheet, auto: () => { g.lineup = null; store(); draw(); }, nextSeason: summer, shareEnd: () => { const s = S.finishSeason(g); return share(t('end.share', { c: club(g.me).name, p: s.pos, s: s.season })); } };
app.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset; sound.play('tap');
  if (d.go) return go(d.go); if (d.act) return ACT[d.act]?.(); if (d.club) { pickClub = d.club; draw(); return scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); }
  if (d.swap) return swap(+d.swap); if (d.man) return man(d.man); if (d.buy) return hire(d.buy); if (d.train) { g.train = d.train; store(); return draw(); } if (d.plan) { tactic({ plan: d.plan }); return draw(); }
  const f = b.closest('[data-seg]')?.dataset.seg, v = d.v; if (!f) return;
  if (f === 'lview') { view = v; return draw(); } if (f === 'level') { opt.level = quick.level = v; saveSettings(opt); return draw(); } if (route === 'quick') { quick[f] = v; return draw(); } tactic({ [f]: v }); draw();
});
app.addEventListener('change', (e) => { const k = e.target.dataset.q; if (!k) return; const o = k === 'home' ? 'away' : 'home', was = quick[k]; quick[k] = e.target.value; if (quick.home === quick.away) quick[o] = was; draw(); });
addEventListener('keydown', (e) => { if (play && !$('dialog[open]') && !(e.target.closest?.('button') && /^( |Enter)$/.test(e.key)) && play.key(e, true)) e.preventDefault(); }); addEventListener('keyup', (e) => { if (play) play.key(e, false); });
const first = () => { sound.wake(); if (!play && opt.music > 0) sound.music(true); }; addEventListener('pointerdown', first, { once: true }); addEventListener('keydown', first, { once: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { play?.hud.pause(); sound.sleep(); } else sound.wake(); });
addEventListener('resize', () => eng?.stage.resize()); addEventListener('pageshow', () => nudge());
for (const q of ['(prefers-reduced-motion: reduce)', '(prefers-reduced-transparency: reduce)', '(prefers-contrast: more)']) matchMedia(q).addEventListener?.('change', apply);

apply(); followLight(); { const r = load(); g = r.game || null; paint(); if (r.error) toast(t('save.' + r.error)); } root.dataset.ready = '1';
if ('serviceWorker' in navigator && location.protocol !== 'file:') { const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {}); navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast(t('upd')); }); }
// The browser tests look inside with ?test; it changes nothing in the game.
if (/[?&]test\b/.test(location.search)) globalThis.campanile = { S, get g() { return g; }, set g(v) { g = v; store(); }, get play() { return play; }, get stage() { return eng?.stage; }, go, opt };
