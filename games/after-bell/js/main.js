/* After Bell: game flow. Everything between screens lives here; rules live in sim.js / combat.js / dungeon.js. */
import { t, i18n } from './strings.js';
import * as SIM from './sim.js';
import * as CAL from './calendar.js';
import * as UI from './ui.js';
import * as SAVE from './save.js';
import * as AUDIO from './music.js';
import { STAT_ICON } from './data/stats.js';
import { CAST, LINKS, LINK_SCENES, PERK_TEXT } from './data/cast.js';
import { ITEMS, SHOPS } from './data/items.js';
import { CLUBS } from './data/activities.js';
import { registerSW } from '../../_kit/pwa.js';

const { h, $ } = UI;
let S = null, settings = SAVE.loadSettings();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const press = (label = t('ok')) => new Promise((r) => { const b = h('button', { class: 'btn alt', style: { position: 'absolute', left: '10%', right: '10%', bottom: '14%', width: 'auto', zIndex: 40 }, onclick: () => { b.remove(); r(); } }, label); $('#ui').append(b); });

/* ---------- outcome toasts ---------- */
function showEvents(evs) {
  for (const e of evs) {
    if (e.t === 'stat') { UI.toast(t('toast.stat', { stat: t('stat.' + e.id), n: e.n }), 'good'); if (e.lvUp) UI.toast(t('toast.lvup', { stat: t('stat.' + e.id), lv: e.lvUp, name: t('statlv.' + e.id)[e.lvUp - 1] }), 'gold'); AUDIO.sfx(e.lvUp ? 'levelup' : 'good'); }
    else if (e.t === 'money' && e.n > 0) { UI.toast(t('toast.money', { n: '+' + e.n }), 'good'); AUDIO.sfx('cash'); }
    else if (e.t === 'link') UI.toast(t('toast.link', { name: CAST[e.id].short, n: e.n }));
    else if (e.t === 'rank') { UI.toast(t('toast.rank', { name: CAST[e.id].short, n: e.rank }), 'gold'); if (e.perk) UI.toast(PERK_TEXT[e.perk], 'gold'); AUDIO.sfx('levelup'); }
    else if (e.t === 'meet') UI.toast(t('toast.meet', { name: CAST[e.id].name }), 'gold');
    else if (e.t === 'join') UI.toast(t('toast.join', { name: CAST[e.id].short }), 'gold');
    else if (e.t === 'unlock') UI.toast(t('toast.unlock', { name: t('dg.' + e.id) }), 'gold');
    else if (e.t === 'item') UI.toast(t('toast.item', { name: t('item.' + e.id), n: e.n }));
  }
}

/* ---------- title ---------- */
async function title() {
  AUDIO.init();
  const hasSave = !!SAVE.read(0);
  await UI.screen(UI.titleScreen({
    hasSave,
    onNew: () => { AUDIO.init(); AUDIO.sfx('pick'); newGame(); },
    onContinue: () => { AUDIO.init(); AUDIO.sfx('pick'); S = SAVE.read(0); S.settings = settings; run(); },
    onSettings: () => settingsPanel(() => title()),
  }), { instant: true });
}
function settingsPanel(back) {
  const body = optionsBody(() => back());
  UI.screen(h('section', { class: 'screen' }, h('div', { class: 'panelhead' }, h('h2', null, t('settings')), h('button', { class: 'x', onclick: back }, '✕')), h('div', { class: 'panelbody' }, body)));
}
function optionsBody(rerender) {
  const wrap = h('div', { class: 'stack' });
  const tog = (label, get, set) => { const b = h('button', { class: 'btn' + (get() ? '' : ' pale') }, `${label}: ${get() ? 'ON' : 'OFF'}`); b.onclick = () => { set(!get()); SAVE.saveSettings(settings); b.className = 'btn' + (get() ? '' : ' pale'); b.textContent = `${label}: ${get() ? 'ON' : 'OFF'}`; AUDIO.sfx('tap'); }; return b; };
  wrap.append(h('button', { class: 'btn', onclick: () => { i18n.setLang(i18n.getLang() === 'en' ? 'it' : 'en'); rerender(); } }, `${t('language')}: ${i18n.getLang() === 'en' ? 'English' : 'Italiano'}`));
  wrap.append(tog(t('settings_.sound'), () => settings.sound !== false, (v) => { settings.sound = v; AUDIO.setOn(v); }));
  wrap.append(tog(t('settings_.text'), () => !!settings.fast, (v) => { settings.fast = v; if (S) S.settings = settings; }));
  wrap.append(h('button', { class: 'btn alt', onclick: () => { if (confirm(t('settings_.confirm'))) { SAVE.wipeAll(); location.reload(); } } }, t('settings_.reset')));
  return wrap;
}

/* ---------- new game ---------- */
async function newGame() {
  await UI.screen(UI.nameScreen(async (name) => { S = SIM.newGame(name); S.settings = settings; AUDIO.sfx('bell'); run(); }));
}

/* ---------- the main loop ---------- */
async function run() {
  const runId = (window.__runs = (window.__runs || 0) + 1);
  while (S && !S.over) {
    if (runId !== window.__runs) return;      // a newer run() took over (e.g. after loading a save)
    if (S.phase === 'start') { await dayStart(); continue; }
    if (S.over) break;
    const b = SIM.pendingBeat(S);
    if (b) { await playBeat(b); continue; }
    SAVE.write(0, S);
    const act = await chooseActivity();
    if (act === 'menu-done') continue;
    if (act) { await doActivity(act); }
  }
  if (S?.over) await gameOver();
}

async function playBeat(b) {
  const evs = [];
  await UI.screen(h('section', { class: 'screen', style: { background: '#14233f' } }), { instant: false });
  const pts = await UI.dialog(b.scene, { s: S, title: b.title, onEvent: (ln) => specialEvent(ln) });
  void pts;
  SIM.completeBeat(S, b, evs);
  showEvents(evs);
  for (const e of evs) if (e.t === 'go') await goDungeon(e.id, true);
  await UI.screen(h('section', { class: 'screen' }), { instant: true });
}

async function specialEvent(ln) {
  const ids = ln.dance ? ['bea', 'tank', 'priya', 'raven', 'amara'] : ['tank', 'priya', 'raven', 'amara', 'bea', 'abe', 'ortega'];
  const met = ids.filter((i) => S.links[i]);
  const picks = met.map((i) => ({ label: CAST[i].name, run: () => i }));
  const choice = await new Promise((res) => {
    const opts = [...met.map((i) => ({ label: CAST[i].name, detail: t('arcana.' + LINKS[i].arcana), run: () => res(i) })), { label: ln.dance ? t('dance.alone') : t('back'), run: () => res(null), alt: true }];
    UI.sheet(ln.dance ? t('dance.pick') : t('feast.pick'), opts, () => res(null));
  });
  void picks;
  if (choice) { const out = []; S.links[choice].pts = Math.min(40, S.links[choice].pts + 4); out.push({ t: 'link', id: choice, n: 4 }); SIM.addStat(S, LINKS[choice].stat, 2, out); showEvents(out); await UI.dialog([[choice, ln.dance ? 'Best night of the semester. Thank you for asking.' : 'This is the nicest table I have ever sat at.', 'happy']], { s: S }); }
}

async function dayStart() {
  const inf = SIM.infoOf(S);
  // story beats pinned to the start of the day
  const b = SIM.pendingBeat(S);
  if (b && S.phase === 'start') { await playBeat(b); return; }
  if (inf.school && S.day > 0) await classTime(inf);
  if (S.over) return;
  SIM.startDay(S);
  AUDIO.sfx('bell');
}
async function classTime(inf) {
  if (inf.exam) return examDay(inf);
  const q = SIM.classQuestion(S, SIM.rngOf(S));
  const a = await UI.quizScreen({ title: t('class.title'), q: q.q, options: q.options });
  const out = [];
  if (a === q.ok) { SIM.classCorrect(S, out); AUDIO.sfx('good'); } else AUDIO.sfx('bad');
  await UI.noticeScreen(a === q.ok ? '✔' : '✘', a === q.ok ? t('class.right') : t('class.wrong'));
  showEvents(out);
}
async function examDay(inf) {
  const qs = SIM.examQuestions(S, SIM.rngOf(S));
  let ok = 0;
  for (let i = 0; i < qs.length; i++) {
    const a = await UI.quizScreen({ title: t('exam.' + inf.exam), header: t('examq.title', { n: i + 1 }), q: qs[i].q, options: qs[i].options, hide: qs[i].hide });
    if (a === qs[i].ok) { ok++; AUDIO.sfx('good'); } else AUDIO.sfx('bad');
  }
  const out = [], r = SIM.finishExam(S, ok, out);
  await UI.noticeScreen(r.result ? r.result.grade : `${ok}/3`, r.result ? `${t('examq.avg')}: ${r.result.avg}` : `${t('examq.day')}: ${r.score}`);
  showEvents(out);
}

/* ---------- hub ---------- */
function chooseActivity() {
  return new Promise((resolve) => {
    const acts = SIM.availableActivities(S);
    const handlers = {
      place: (id, list) => {
        const opts = list.map((a) => ({ label: UI.actLabel(a, S), detail: UI.actDetail(a), ok: a.ok, alt: a.kind === 'dungeon', tag: a.ok ? (a.kind === 'link' && a.ready ? '★' : a.kind === 'dungeon' && a.deadline ? '⏳' : '') : t('why.' + a.why), red: a.kind === 'dungeon', run: () => resolve(a) }));
        if (id === 'home') opts.push({ label: t('menu.save'), run: () => { SAVE.write(0, S); UI.toast(t('menu.saved'), 'good'); resolve(null); } });
        UI.sheet(t('loc.' + id), opts.length ? opts : [{ label: t('nothing'), ok: false, run() {} }]);
        AUDIO.sfx('tap');
      },
      menu: () => openMenu('stats', resolve), calendar: () => openMenu('calendar', resolve), store: () => { shop('store').then(() => resolve(null)); },
    };
    UI.screen(UI.hubScreen(S, acts, handlers), { instant: true });
  });
}
async function openMenu(tab, resolve) {
  const ctx = {
    close: () => resolve('menu-done'), optionsPanel: () => optionsBody(() => openMenu('options', resolve)),
  };
  await UI.screen(UI.menuScreen(S, ctx, tab), { instant: true });
}

async function doActivity(a) {
  const [kind, arg] = a.id.split(':');
  if (kind === 'link') return hangout(arg);
  if (kind === 'clubs') return clubPick();
  if (kind === 'dungeon') return goDungeon(arg);
  if (kind === 'remix') { UI.toast('Remix Booth: coming soon'); return; }
  const out = [];
  SIM.perform(S, a.id, out);
  await UI.screen(h('section', { class: 'screen pad' }, h('div', { class: 'center', style: { margin: 'auto' } }, h('div', { class: 'bigcard' }, h('div', { class: 'g' }, a.kind === 'job' ? '$' : a.kind === 'club' ? '★' : '＋'), h('p', { class: 'display' }, UI.actLabel(a, S))))));
  showEvents(out);
  await wait(900);
  endSlot();
}
function endSlot() {
  const evs = SIM.advance(S);
  for (const e of evs) if (e.t === 'over') break;
}
async function hangout(id) {
  const scene = SIM.hangoutScene(S, id);
  let gift = null;
  const giftOpts = Object.entries(S.items).filter(([i, n]) => ITEMS[i]?.kind === 'gift' && n > 0);
  if (giftOpts.length) gift = await new Promise((res) => UI.sheet(t('link.give'), [...giftOpts.map(([i, n]) => ({ label: `${ITEMS[i].icon} ${t('item.' + i)} ×${n}`, tag: ITEMS[i].likes.includes(id) ? '♥' : '', run: () => res(i) })), { label: t('link.nogift'), alt: true, run: () => res(null) }], () => res(null)));
  await UI.screen(h('section', { class: 'screen', style: { background: '#14233f' } }));
  const pts = await UI.dialog(scene.lines, { s: S, title: scene.title ? `${CAST[id].short}: ${scene.title}` : CAST[id].name });
  const out = []; SIM.finishHangout(S, scene, pts.total, gift, out); showEvents(out);
  await wait(500); endSlot();
}
async function clubPick() {
  await new Promise((res) => UI.sheet(t('clubs_pick'), Object.keys(CLUBS).map((id) => { const ok = SIM.joinClub; void ok; const c = CLUBS[id]; const meets = Object.entries(c.req).every(([k, v]) => SIM.statLv(S, k) >= v);
    return { label: t('club.' + id), detail: Object.entries(c.stats).map(([k, n]) => `${STAT_ICON[k]} +${n}`).join('  '), ok: meets, tag: meets ? '' : t('why.stat'), run: () => { SIM.joinClub(S, id); res(); } }; }), () => res()));
}
async function shop(kind) {
  return new Promise((done) => {
    const list = SHOPS[kind] || [];
    const open = () => UI.sheet(`${t('menu.shop')}   $${S.money}`, [...list.map((id) => ({ label: `${ITEMS[id].icon || '🛒'} ${t('item.' + id)}`, detail: t('itemd.' + id) === 'itemd.' + id ? '' : t('itemd.' + id), tag: '$' + SIM.shopPrice(S, id), ok: S.money >= SIM.shopPrice(S, id), run: () => { SIM.buy(S, id); AUDIO.sfx('cash'); open(); } })), { label: t('back'), alt: true, run: () => done() }], () => done());
    open();
  });
}
async function goDungeon(id, forced = false) {
  // Phase 1 replaces this with the 3D Afterhours.
  await UI.dialog([['scrap', `(${t('dg.' + id)}: the 3D Afterhours is not built yet in this build.)`]], { s: S });
  if (id === 'gym') { S.flags.gym_f1 = true; S.flags.gym_f2 = true; }
  if (!forced) endSlot();
}

async function gameOver() {
  const end = S.over.reason === 'end';
  await UI.screen(h('section', { class: 'screen pad' }, h('div', { class: 'center', style: { margin: 'auto' } }, h('div', { class: 'bigcard' }, h('div', { class: 'g' }, end ? '★' : '🔔'), h('h2', null, end ? t('over.end') : t('over.deadline')), h('p', null, end ? t('campaign_end') : t('over.deadline_t'))),
    h('div', { class: 'stack' }, SAVE.read(0) && !end ? h('button', { class: 'btn', onclick: () => { S = SAVE.read(0); S.settings = settings; S.over = null; run(); } }, t('over.retry')) : null, h('button', { class: 'btn alt', onclick: () => { S = null; title(); } }, t('over.title_screen'))))));
  AUDIO.sfx(end ? 'levelup' : 'bad');
}

/* ---------- boot ---------- */
window.AfterBell = { get state() { return S; }, SIM, CAL };
if (!/[?&]nosw\b/.test(location.search)) registerSW('./sw.js');   // ?nosw: development, no offline cache
if (settings.lang) i18n.setLang(settings.lang);
i18n.onChange(() => { /* screens re-render on next navigation */ });
title();
if (/[?&]dev\b/.test(location.search)) import('./devtools.js').then((m) => m.install());
