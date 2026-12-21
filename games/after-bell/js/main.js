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
import './strings-rpg.js';
import * as P from './party.js';
import { setDifficulty } from './combat.js';
import * as DG from './dungeon.js';
import { DUNGEONS } from './data/dungeons.js';
import { SPECIES } from './data/echoes.js';
import { makeRng } from './rng.js';
import { createView } from './view3d.js';
import { runFloor } from './explore.js';
import { runBattle } from './battle.js';
import * as PAN from './panels.js';
import * as RH from './rhythm.js';
import * as DAILY from './daily.js';
import { EVENT_REPLY, GIG_REPLY, BOSS_SAY, REMIX_LINE, CRANE_REPLY, CLUE_LINES } from './data/story-extra.js';
import { nextDig, clueFlag } from './data/clues.js';
import { openTutorial } from './tutorial.js';
import { installPadNav } from './padnav.js';

const { h, $ } = UI;
let S = null, settings = SAVE.loadSettings();
/* A phone may close the app while it is in the background: autosave then, dungeon floor progress included. */
let flushDungeon = null;
const saveOnHide = () => { if (!document.hidden || !S || S.over) return; try { flushDungeon?.(); SAVE.write(0, S); } catch (e) { /* storage full: nothing to do */ } };
document.addEventListener('visibilitychange', saveOnHide);
addEventListener('pagehide', () => { if (S && !S.over) { try { flushDungeon?.(); SAVE.write(0, S); } catch (e) { /* ignore */ } } });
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
  AUDIO.init(); AUDIO.music('menu');
  const hasSave = [0, 1, 2, 3].some((i) => SAVE.read(i)), legacy = SAVE.readLegacy();
  await UI.screen(UI.titleScreen({
    hasSave, hasLegacy: !!legacy,
    onNew: () => { AUDIO.init(); AUDIO.sfx('pick'); newGame(); },
    onPlus: () => { AUDIO.init(); AUDIO.sfx('pick'); S = SIM.newGamePlus(legacy); S.settings = settings; applyDifficulty(); run(); },
    onContinue: () => { AUDIO.init(); AUDIO.sfx('pick'); slotSheet('load', (i) => { S = SAVE.read(i); S.settings = settings; run(); }, () => title()); },
    onSettings: () => settingsPanel(() => title()),
    onHelp: () => { AUDIO.init(); AUDIO.sfx('tap'); howToPlay(() => title()); },
  }), { instant: true });
}
/** The tutorial. `again` re-renders the screen underneath when the language was switched inside it. */
async function howToPlay(again) {
  let langChanged = false;
  await openTutorial({ onLang: () => { langChanged = true; } });
  if (!settings.tutorialSeen) { settings.tutorialSeen = true; SAVE.saveSettings(settings); }
  if (langChanged) again?.();
}
const applyDifficulty = () => setDifficulty(settings.difficulty, S?.plus || 0);
const slotName = (i) => (i === 0 ? t('svslot.auto') : t('svslot.n', { n: i }));
/** A sheet of save slots. mode 'save' offers the three manual slots, 'load' offers all four. */
function slotSheet(mode, pick, cancel = () => {}) {
  const rows = [0, 1, 2, 3].filter((i) => mode === 'load' || i > 0).map((i) => {
    const v = SAVE.read(i), sm = SAVE.summary(v);
    return { label: slotName(i), detail: sm ? `${sm.name} · ${CAL.isoOfDay(Math.min(sm.day, CAL.CAMPAIGN_DAYS - 1))} · $${sm.money}` : t('svslot.empty'), ok: mode === 'save' || !!v, run: () => pick(i) };
  });
  UI.sheet(mode === 'save' ? t('menu.save') : t('cont'), rows, cancel);
}
const saveToSlot = (i) => { SAVE.write(i, S); UI.toast(t('menu.saved'), 'good'); };
function exportSave() {
  const text = SAVE.exportSlot(0); if (!text) { UI.toast(t('save.none')); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = 'after-bell-save.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function importSave() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = async () => { const f = inp.files?.[0]; if (!f) return; const ok = SAVE.importSlot(0, await f.text()); UI.toast(t(ok ? 'save.imported' : 'save.bad'), ok ? 'good' : ''); if (ok) setTimeout(() => location.reload(), 600); };
  inp.click();
}
function settingsPanel(back) {
  const body = optionsBody(() => settingsPanel(back));   // a language switch re-renders Settings, not the title
  UI.screen(h('section', { class: 'screen' }, h('div', { class: 'panelhead' }, h('h2', null, t('settings')), h('button', { class: 'x', onclick: back }, '✕')), h('div', { class: 'panelbody' }, body)));
}
function optionsBody(rerender) {
  const wrap = h('div', { class: 'stack' });
  const tog = (label, get, set) => { const b = h('button', { class: 'btn' + (get() ? '' : ' pale') }, `${label}: ${get() ? 'ON' : 'OFF'}`); b.onclick = () => { set(!get()); SAVE.saveSettings(settings); b.className = 'btn' + (get() ? '' : ' pale'); b.textContent = `${label}: ${get() ? 'ON' : 'OFF'}`; AUDIO.sfx('tap'); }; return b; };
  wrap.append(h('button', { class: 'btn', onclick: () => { i18n.setLang(i18n.getLang() === 'en' ? 'it' : 'en'); rerender(); } }, `${t('language')}: ${i18n.getLang() === 'en' ? 'English' : 'Italiano'}`));
  wrap.append(h('button', { class: 'btn alt', onclick: () => { AUDIO.sfx('tap'); howToPlay(rerender); } }, t('tut.open')));
  wrap.append(tog(t('settings_.sound'), () => settings.sound !== false, (v) => { settings.sound = v; AUDIO.setOn(v); }));
  wrap.append(tog(t('settings_.bigtext'), () => !!settings.bigText, (v) => { settings.bigText = v; applyLook(); }));
  if (AUDIO.canVibrate()) wrap.append(tog(t('settings_.vibrate'), () => settings.vibrate !== false, (v) => { settings.vibrate = v; applyLook(); if (v) AUDIO.buzz(30); }));
  const speed = h('button', { class: 'btn' }, ''); const showSpeed = () => { speed.textContent = `${t('settings_.text')}: ${t(settings.fast ? 'settings_.fast' : 'settings_.slow')}`; };
  speed.onclick = () => { settings.fast = !settings.fast; if (S) S.settings = settings; SAVE.saveSettings(settings); showSpeed(); AUDIO.sfx('tap'); }; showSpeed(); wrap.append(speed);
  const modes = ['easy', 'normal', 'hard'];
  const diff = h('button', { class: 'btn' }, ''); const showDiff = () => { diff.textContent = `${t('settings_.difficulty')}: ${t('diff.' + (settings.difficulty || 'normal'))}`; };
  diff.onclick = () => { settings.difficulty = modes[(modes.indexOf(settings.difficulty || 'normal') + 1) % 3]; SAVE.saveSettings(settings); applyDifficulty(); showDiff(); AUDIO.sfx('tap'); }; showDiff(); wrap.append(diff);
  wrap.append(h('button', { class: 'btn', onclick: exportSave }, t('save.export')), h('button', { class: 'btn', onclick: importSave }, t('save.import')));
  wrap.append(h('button', { class: 'btn alt', onclick: async () => { if (await UI.ask(t('settings_.confirm'))) { SAVE.wipeAll(); location.reload(); } } }, t('settings_.reset')));
  return wrap;
}

/* ---------- new game ---------- */
async function newGame() {
  await UI.screen(UI.nameScreen(async (name) => { if (!settings.tutorialSeen) await howToPlay(); S = SIM.newGame(name); S.settings = settings; applyDifficulty(); AUDIO.sfx('bell'); run(); }));
}

/* ---------- the main loop ---------- */
async function run() {
  const runId = (window.__runs = (window.__runs || 0) + 1); applyDifficulty();
  while (S && !S.over) {
    if (runId !== window.__runs) return;      // a newer run() took over (e.g. after loading a save)
    if (S.phase === 'start') { await dayStart(); continue; }
    if (S.over) break;
    P.ensureParty(S);
    const b = SIM.pendingBeat(S);
    if (b) { await playBeat(b); continue; }
    SAVE.write(0, S); AUDIO.music('hub');
    const act = await chooseActivity();
    if (act === 'menu-done') continue;
    if (act) { await doActivity(act); }
  }
  if (S?.over) await gameOver();
}

async function playBeat(b) {
  const evs = [];
  await UI.screen(h('section', { class: 'screen', style: { background: '#14233f' } }), { instant: false });
  const pts = await UI.dialog(typeof b.scene === 'function' ? b.scene(S) : b.scene, { s: S, title: b.title, onEvent: (ln) => specialEvent(ln) });
  void pts;
  SIM.completeBeat(S, b, evs);
  showEvents(evs);
  for (const e of evs) if (e.t === 'go') await goDungeon(e.id, true);
  await UI.screen(h('section', { class: 'screen' }), { instant: true });
}

/** A rhythm session as a full screen of its own: play, show the grade, pay out. Returns { won, grade }. */
async function rhythm(kind, song, title) {
  const res = await RH.playSong({ song, seed: S.seed + S.day * 3 + S.slotIdx, title });
  AUDIO.music('hub');
  const out = [], r = SIM.rhythmReward(S, kind, res, out);
  AUDIO.sfx(res.grade === 'D' ? 'bad' : 'levelup');
  await RH.resultScreen(res, { label: title });
  showEvents(out);
  return r;
}
async function gigEvent() {
  const dlg = $('#dlg'); dlg?.remove();
  const r = await rhythm('gig', 'battle', t('rh.gig'));
  await UI.screen(h('section', { class: 'screen', style: { background: '#14233f' } }), { instant: true });
  if (dlg) $('#ui').append(dlg);
  await UI.dialog(GIG_REPLY[r.grade], { s: S });
}
async function craneEvent() {
  const choice = await new Promise((res) => UI.sheet(t('crane.pick'), [{ label: t('crane.ally'), detail: t('crane.ally_d'), run: () => res('ally') }, { label: t('crane.foe'), detail: t('crane.foe_d'), run: () => res('foe') }], () => res('ally')));
  S.flags['crane_' + choice] = true; await UI.dialog(CRANE_REPLY[choice], { s: S });
}
async function specialEvent(ln) {
  if (ln.gig) return gigEvent();
  if (ln.crane) return craneEvent();
  const kind = ln.dance ? 'dance' : ln.val ? 'val' : ln.trip ? 'trip' : 'feast';
  const ids = kind === 'dance' ? ['bea', 'tank', 'priya', 'raven', 'amara'] : ['tank', 'priya', 'raven', 'amara', 'bea', 'abe', 'ortega'];
  const met = ids.filter((i) => S.links[i]);
  const choice = await new Promise((res) => {
    const opts = [...met.map((i) => ({ label: CAST[i].name, detail: t('arcana.' + LINKS[i].arcana), run: () => res(i) })), { label: kind === 'dance' ? t('dance.alone') : t('back'), run: () => res(null), alt: true }];
    UI.sheet(t(kind + '.pick'), opts, () => res(null));
  });
  if (choice) { const out = []; S.links[choice].pts = Math.min(40, S.links[choice].pts + 4); out.push({ t: 'link', id: choice, n: 4 }); SIM.addStat(S, LINKS[choice].stat, 2, out); showEvents(out); await UI.dialog([[choice, EVENT_REPLY[kind], 'happy']], { s: S }); }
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
  await deadlineWarnings();
}
/** A week, three days and one day before a deadline, and on the day itself. Main deadlines end the run, so 3 days and less stop the player with a card. */
async function deadlineWarnings() {
  for (const [id, d] of Object.entries(UI.deadlines(S))) {
    if (![7, 3, 1, 0].includes(d.days)) continue;
    const name = t('dg.' + id), msg = d.days > 1 ? t('dl.warn', { name, n: d.days }) : d.days === 1 ? t('dl.one', { name }) : t('dl.last', { name });
    if (!DUNGEONS[id].soft && d.days <= 3) { AUDIO.sfx('alert'); await UI.noticeScreen('⏳', `${msg} ${t('dl.why')}`); } else UI.toast(msg, 'gold');
  }
}
async function classTime(inf) {
  if (inf.exam) return examDay(inf);
  const q = SIM.classQuestion(S, SIM.rngOf(S));
  const a = await UI.quizScreen({ title: t('class.title'), q: UI.loc(q.q), options: q.options.map(UI.loc) });
  const out = [];
  if (a === q.ok) { SIM.classCorrect(S, out); AUDIO.sfx('good'); } else AUDIO.sfx('bad');
  await UI.noticeScreen(a === q.ok ? '✔' : '✘', a === q.ok ? t('class.right') : t('class.wrong'));
  showEvents(out);
}
async function examDay(inf) {
  const qs = SIM.examQuestions(S, SIM.rngOf(S));
  let ok = 0;
  for (let i = 0; i < qs.length; i++) {
    const a = await UI.quizScreen({ title: t('exam.' + inf.exam), header: t('examq.title', { n: i + 1 }), q: UI.loc(qs[i].q), options: qs[i].options.map(UI.loc), hide: qs[i].hide });
    if (a === qs[i].ok) { ok++; AUDIO.sfx('good'); } else AUDIO.sfx('bad');
  }
  const out = [], r = SIM.finishExam(S, ok, out);
  await UI.noticeScreen(r.result ? r.result.grade : `${ok}/3`, r.result ? `${t('examq.avg')}: ${r.result.avg}` : `${t('examq.day')}: ${r.score}`);
  showEvents(out);
}

/* ---------- hub ---------- */
function chooseActivity() {
  return new Promise((resolve) => {
    const today = DAILY.todayStr(), acts = SIM.availableActivities(S, today);
    for (const a of acts) if (a.dungeon === 'daily') { const c = DAILY.dailyConfig(today, P.avgLevel(S)); a.note = `${t('daily.mod.' + c.modId)}${S.daily?.streak ? ' · 🔥' + S.daily.streak : ''}`; }
    const handlers = {
      place: (id, list) => {
        const opts = list.map((a) => ({ label: UI.actLabel(a, S), detail: UI.actDetail(a), ok: a.ok, alt: a.kind === 'dungeon', tag: a.ok ? (a.kind === 'link' && a.ready ? '★' : a.kind === 'dungeon' && a.deadline ? '⏳' : '') : t('why.' + a.why), red: a.kind === 'dungeon', run: () => resolve(a) }));
        if (id === 'home') opts.push({ label: t('menu.save'), run: () => slotSheet('save', (i) => { saveToSlot(i); resolve(null); }, () => resolve(null)) });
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
    close: () => resolve('menu-done'), rerender: () => openMenu(tab, resolve), partyPanel: (st) => PAN.partyPanel(st, ctx), echoPanel: (st) => PAN.echoPanel(st, ctx), yearbookPanel: (st) => PAN.yearbookPanel(st, ctx), journalPanel: (st) => PAN.journalPanel(st), optionsPanel: () => optionsBody(() => openMenu('options', resolve)),
  };
  await UI.screen(UI.menuScreen(S, ctx, tab), { instant: true });
}

async function doActivity(a) {
  const [kind, arg] = a.id.split(':');
  if (kind === 'link') return hangout(arg);
  if (kind === 'clubs') return clubPick();
  if (kind === 'dungeon') return arg === 'daily' ? dailyEntry() : goDungeon(arg);
  if (kind === 'remix') { await openRemix(); return; }
  if (a.id === 'free:archive') {
    const c = nextDig(S); if (c) {
      const out = []; SIM.perform(S, a.id, out); S.flags[clueFlag(c)] = true;
      await UI.dialog(CLUE_LINES(c), { s: S, title: UI.loc(c.title) }); showEvents(out); toast(t('toast.clue', { title: c.title }));
    }
    endSlot(); return;
  }
  if ((kind === 'club' && S.club === 'band') || a.id === 'free:busk') {
    await rhythm(kind === 'club' ? 'band' : 'busk', kind === 'club' ? 'warmup' : 'street', UI.actLabel(a, S)); endSlot(); return;
  }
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
  const pts = await UI.dialog(scene.lines, { s: S, title: scene.title ? `${CAST[id].short}: ${UI.loc(scene.title)}` : CAST[id].name });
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
let VIEW = null;
const view = () => VIEW || (VIEW = createView($('#gl')));
const CHEST = [[], ['oranges', 'sportdrink', 'oranges', 'sticker'], ['sub', 'cocoa', 'bandaid', 'sportdrink', 'pie'], ['firstaid', 'mixtape', 'bracelet', 'sub', 'cocoa']];
async function dailyEntry() {
  const cfg = DAILY.dailyConfig(DAILY.todayStr(), P.avgLevel(S)), dl = DAILY.dailyOf(S);
  const log = dl.log.slice(-5).reverse().map((e) => ({ label: `${e.date} · ${t('daily.mod.' + e.mod)}`, detail: `${e.won ? '✔' : '✘'} ${t('daily.floors', { n: e.floors })}`, ok: false, run() {} }));
  await new Promise((res) => UI.sheet(`${t('dg.daily')} · ${t('daily.mod.' + cfg.modId)}`, [
    { label: t('daily.start'), detail: `${t('daily.mod_d.' + cfg.modId)}  ·  ${t('daily.streak', { n: dl.streak })}  ·  ${t('daily.best', { n: dl.best })}`, alt: true, run: async () => { await goDungeon('daily'); res(); } },
    ...log], () => res()));
}
async function goDungeon(id, forced = false) {
  const daily = id === 'daily' ? DAILY.dailyConfig(DAILY.todayStr(), P.avgLevel(S)) : null; if (daily) DAILY.applyDaily(daily);
  const d = DUNGEONS[id], V = view(); P.ensureParty(S);
  const D = (S.dungeon.prog = S.dungeon.prog || {}); if (daily) { D.daily = {}; S.dungeon.floors.daily = 1; } D[id] = D[id] || {};
  const battles0 = S.stamp.battles; let floor = Math.max(1, Math.min(S.dungeon.floors[id] || 1, d.floors)), result = null, topFloor = 1;
  AUDIO.sfx('door'); AUDIO.music('dungeon');
  await UI.screen(h('section', { class: 'screen clear' }), { instant: false });
  for (;;) {
    S.flags[`${id}_f${Math.min(floor, 2)}`] = true;
    S.dungeon.floors[id] = floor; S.dungeon.deepest[id] = Math.max(S.dungeon.deepest[id] || 0, floor); topFloor = Math.max(topFloor, floor);
    const F = DG.genFloor(id, floor, daily ? daily.seed : S.seed), E = DG.createExplore(F, D[id][floor] || {}, makeRng(S.seed + floor * 17 + (S.day || 0)));
    window.__E = E; await V.loadFloor(F, E);
    const ctx = {
      coach: !S.flags.coach_seen && !daily ? () => { S.flags.coach_seen = true; } : null,
      save: () => { D[id][floor] = DG.progOf(E); },
      pause: (F2) => new Promise((res) => UI.sheet(t('fl.pause'), [{ label: t('fl.resume'), run: () => res(null) }, { label: t('fl.status'), run: async () => { await partyStatus(); res(null); } }], () => res(null))),
      fight: async (mob, adv) => {
        const rng = makeRng((Date.now() & 0xffffff) + mob.id); AUDIO.music('battle');
        const r = await runBattle({ S, V, rng, group: mob.e.group, advantage: adv, dg: id });
        showEvents(r.events); AUDIO.music('dungeon'); return r.result;
      },
      chest: async (tier, idx) => {
        ctx.save(); const rng = makeRng(S.seed + idx * 5 + floor), out = [], pool = CHEST[tier] || CHEST[1];
        const it = pool[rng.int(0, pool.length - 1)]; SIM.addItem(S, it, 1, out); const cash = 6 + tier * 8 + d.lvl; SIM.addMoney(S, cash, out); showEvents(out);
        await wait(700);
      },
      safe: () => new Promise((res) => UI.sheet(t('fl.safe'), [
        { label: t('fl.heal'), run: () => { P.healAll(S); UI.toast(t('fl.rested'), 'good'); AUDIO.sfx('heal'); ctx.save(); res(null); } },
        { label: t('menu.save'), run: () => { ctx.save(); slotSheet('save', (i) => { saveToSlot(i); res(null); }, () => res(null)); } },
        { label: t('fl.status'), run: async () => { await partyStatus(); res(null); } },
        { label: t('fl.leave'), alt: true, run: () => { ctx.save(); res('leave'); } },
      ], () => res(null))),
      stairs: () => new Promise((res) => UI.sheet(t('fl.stairs'), [{ label: t('fl.yes'), run: () => res(true) }], () => res(false))),
      boss: () => new Promise((res) => UI.sheet(t('fl.boss'), [{ label: t('fl.yes'), alt: true, run: async () => {
        const sp = SPECIES[d.boss], rng = makeRng((Date.now() & 0xffffff) + 9); AUDIO.music('battle');
        const r = await runBattle({ S, V, rng, group: [{ sp: d.boss, lv: daily ? d.lvl + 3 : sp.lv }], advantage: 'none', boss: true, dg: id, intro: async (ui, banner, speak) => { const b = BOSS_SAY[id]; if (b) await speak(b[0], UI.loc(b[1]), 2200); } });
        showEvents(r.events); AUDIO.music('dungeon');
        if (r.result === 'win') { if (d.bossFlag) S.flags[d.bossFlag] = true; S.dungeon.cleared[id] = true; }
        res(r.result === 'win' ? 'win' : r.result === 'lose' ? 'lose' : null);
      } }], () => res(null))),
    };
    flushDungeon = ctx.save;
    result = await runFloor({ V, F, E, ctx }); ctx.save(); flushDungeon = null;
    if (result.t === 'stairs') { floor++; AUDIO.sfx('door'); continue; }
    break;
  }
  V.setLoop(null); V.stop();
  if (daily) {                                       // a wiped daily run costs the slot, not the campaign
    const out = [], pay = DAILY.recordDaily(S, daily, { floors: topFloor, won: result.t === 'cleared', battles: S.stamp.battles - battles0 }, out);
    P.healAll(S); await UI.screen(h('section', { class: 'screen', style: { background: '#14233f' } }), { instant: true }); AUDIO.music('hub'); showEvents(out);
    if (pay) await UI.noticeScreen('🔔', t('daily.won', { money: pay.money, streak: pay.streak })); else if (result.t === 'lose') await UI.noticeScreen('💥', t('daily.lost', { n: topFloor }));
    if (!forced) endSlot(); return;
  }
  if (result.t === 'lose') { S.over = { reason: 'wipe' }; return; }
  await UI.screen(h('section', { class: 'screen', style: { background: '#14233f' } }), { instant: true });
  if (result.t === 'cleared') UI.toast(t('fl.cleared'), 'gold');
  P.healAll(S);
  if (!forced) endSlot();
}
async function openRemix() {
  await UI.screen(h('section', { class: 'screen', style: { background: '#14233f' } }));
  const done = new Promise((res) => { const sc = h('section', { class: 'screen pad' }, h('div', { class: 'center stack' }, h('div', { class: 'bigcard' }, h('div', { class: 'g' }, '🎛'), h('h2', null, t('pn.remix')), h('p', null, UI.loc(REMIX_LINE))), h('button', { class: 'btn alt', onclick: async () => { P.ensureParty(S); await PAN.remixFlow(S, () => {}); } }, t('pn.remix')), h('button', { class: 'btn pale', onclick: res }, t('back')))); UI.screen(sc, { instant: true }); });
  await done; endSlot();
}
async function partyStatus() {
  await new Promise((res) => { const rows = S.active.map((i) => { const c = P.currentHP(S, i); return { label: `${i === 'you' ? S.name : CAST[i].short}  Lv${S.chars[i].lv}`, detail: `HP ${c.hp}/${c.st.hpMax}  ·  SP ${c.sp}/${c.st.spMax}`, run: () => {} }; }); UI.sheet(t('fl.status'), rows, res); });
}

async function gameOver() {
  const end = S.over.reason === 'end', wipe = S.over.reason === 'wipe';
  if (end) SAVE.writeLegacy(SIM.legacyOf(S));
  const ending = end ? (S.over.ending || SIM.endingOf(S)) : null, bonds = end ? SIM.bondsOf(S).map((i) => CAST[i].short) : [];
  await UI.screen(h('section', { class: 'screen pad' }, h('div', { class: 'center', style: { margin: 'auto' } }, h('div', { class: 'bigcard' }, h('div', { class: 'g' }, end ? (ending === 'true' ? '🎓' : ending === 'quiet' ? '🌙' : '★') : wipe ? '💥' : '🔔'), h('h2', null, end ? t('ending.' + ending + '.t') : wipe ? t('over.wipe') : t('over.deadline')), h('p', null, end ? t('ending.' + ending + '.b') : wipe ? t('over.wipe_t') : S.over.dungeon === 'tower' ? t('over.tower_t') : t('over.deadline_t')),
    end && bonds.length ? h('p', { class: 'muted' }, t('ending.bonds', { names: bonds.join(', ') })) : null),
    h('div', { class: 'stack' }, end ? h('button', { class: 'btn', onclick: () => { S = SIM.newGamePlus(SAVE.readLegacy()); S.settings = settings; applyDifficulty(); run(); } }, t('plus.start')) : null, SAVE.read(0) && !end ? h('button', { class: 'btn', onclick: () => { S = SAVE.read(0); S.settings = settings; S.over = null; run(); } }, t('over.retry')) : null, h('button', { class: 'btn alt', onclick: () => { S = null; title(); } }, t('over.title_screen'))))));
  AUDIO.sfx(end ? 'levelup' : 'bad');
}

/* ---------- boot ---------- */
window.AfterBell = { get state() { return S; }, SIM, CAL, goDungeon: (...a) => goDungeon(...a), view: () => VIEW };
if (!/[?&]nosw\b/.test(location.search)) registerSW('./sw.js');   // ?nosw: development, no offline cache
if (settings.lang) i18n.setLang(settings.lang);
function applyLook() { document.body.classList.toggle('big-text', !!settings.bigText); AUDIO.setVibrate(settings.vibrate !== false); }
applyLook(); installPadNav();
i18n.onChange(() => { /* screens re-render on next navigation */ });
title();
if (/[?&]dev\b/.test(location.search)) import('./devtools.js').then((m) => m.install());
