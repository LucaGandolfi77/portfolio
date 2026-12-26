import { createInput } from './input.js';
import { createCat, step, offerJump, camRelative, headingOf, dirOf, groundAt } from './move.js';
import { createWorld, createActor, loadLevel, setCollar, setHat, createMites, QUALITY } from './world.js';
import { sanitizeName, hatsOwned, cleanHat, cleanNook, visitors } from './extras.js';
import { cleanPoem } from './poetry.js';
import { inFrame } from './naturalist.js';
import { initNotebook } from './notebook.js';
import { initFridge } from './fridge.js';
import { initMailbox } from './mailbox.js';
import { initBedtime } from './bedtimeui.js';
import { initSky } from './skyui.js';
import { initTheatre } from './theatreui.js';
import { initConcert } from './concertui.js';
import { initMystery } from './mysteryui.js';
import { initVisit, initShare } from './visitui.js';
import { initDiary } from './diaryui.js';
import { initMemory, WORDS_AT as MEM_WORDS } from './memoryui.js';
import { initCats } from './catalogui.js';
import { initTea } from './teaui.js';
import { initRadio } from './radioui.js';
import { initSill } from './sillui.js';
import { initRiddles, WORDS_AT, ALL_FOR_WREATH } from './riddleui.js';
import { initJar } from './jarui.js';
import { foundCount } from './fortune.js';
import { cleanSolved } from './riddles.js';
import { totalPicked } from './sill.js';
import { foundCount as teaFound } from './tea.js';
import { cleanMemory } from './memory.js';
import { foundCount as catsCount } from './catalog.js';
import { cleanTea } from './tea.js';
import { heartsOf } from './purr.js';
import { initLetters } from './letterui.js';
import { cleanLetters } from './letters.js';
import { createBreaks } from './breaks.js';
import { decodeVisit, isWorth } from './share.js';
import { SEASON_SETTINGS, resolveSeason, seasonGrade, festive, LOOKS } from './season.js';
import { compose, FRAME_IDS, STICKER_IDS, GLYPH, stickerAt, stamp } from './photo.js';
import { fanOn, fanWarn, fanSpeed, fanHit } from './fans.js';
import { createCutscene } from './cutscene.js';
import { ACTIONS, sanitize, rebind, label } from './keymap.js';
import { createGovernor, defaultReduce, softwareGL } from './perf.js';
import { profileOf, progressOf, DEFS } from './achievements.js';
import { createSwarm, stepSwarm, createUv, fireUv, stepUv, uvCharge, createRust, stepRust, lit } from './mites.js';
import { findInteraction } from './interact.js';
import { knockObject, stepKnock } from './knock.js';
import { createStory } from './story.js';
import { createSave } from './save.js';
import { createDot, updateDot, torchOn, createSpeech } from './dot.js';
import { inTrigger } from './level-data.js';
import { glyphs } from './dialogue.js';
import { COLLARS } from './collars.js';
import { t, setLang, getLang, detectLang } from './strings.js';
import * as sound from './sound.js';
import { createFx } from './fx.js';
import { applyLook, normalizeLook } from './look.js';
import { initCloset } from './closet.js';
import { icon } from './icons.js';
import { isEpilogue, TASKS, taskFlag, tasksDone, seriesOf, openFlag } from './epilogue.js';
import * as P from './particles.js';
import { createPurr, nearestFriend, canPurr } from './purr.js';
import { createWeather, INDOOR, TODS, WEATHERS } from './weather.js';
import { createBook } from './book.js';
import { initNook } from './nook.js';
import { createCritterView } from './critterview.js';
import { freeSpots, createBird, stepBird, createFrog, stepFrog, createKitten, stepKitten } from './critters.js';
import { createGames } from './gameui.js';
import { diaryPages } from './extras.js';
import { DREAMS, dreamForNap, credit, byId as dreamById } from './dreams.js';
import { deriveColors } from './look.js';
import { createJuice, punch, stepJuice, apply as applyJuice } from './juice.js';
import { load, store } from '../../_kit/storage.js';
import { registerSW } from '../../_kit/pwa.js';

const $ = (id) => document.getElementById(id);
const KEY = 'neon-paws:v1';
const DEFAULTS = { lang: null, quality: 'auto', sens: 1, invert: false, volume: 0.8, music: 0.7, reduce: defaultReduce(), bigtext: false, breaks: true, captions: false, hold: false, contrast: false, keys: null, look: null, tod: 'auto', wx: 'auto', season: 'auto', seenPrologue: false, name: '', hat: null, relax: false, poem: [], fridgeSeed: 1, mail: { last: 0, got: [], read: [] }, bed: { story: 'prologue', minutes: 20, rain: true }, sky: [], theatre: {}, tune: null, tempo: 90, concert: 0, case: { solved: false, tries: 0 }, diary: null, memory: null, catsSeen: false, tea: null, theme: 'peach', letters: null, radio: null, sill: null, riddles: [], jar: { day: '', got: [] }, nook: [], games: {}, stars: 0 };
const settings = load(KEY, DEFAULTS); settings.look = normalizeLook(settings.look); if (!TODS.includes(settings.tod)) settings.tod = 'auto'; if (!WEATHERS.includes(settings.wx)) settings.wx = 'auto'; if (!SEASON_SETTINGS.includes(settings.season)) settings.season = 'auto';
const dev = new URLSearchParams(location.search).has('dev');
setLang(settings.lang || detectLang());
const save = createSave();
document.body.classList.toggle('reduce', !!settings.reduce); document.body.classList.toggle('contrast', !!settings.contrast); document.body.classList.toggle('bigtext', !!settings.bigtext);
let keymap = sanitize(settings.keys); const gov = createGovernor(); let curQ = 'medium', capT = {};
const wait = (ms) => new Promise((r) => setTimeout(r, settings.reduce ? 0 : ms));

let world, actor, dotActor, input, cat, story, res, L, boxes = [], WORLD = { boxes: [] };
let photo = false, running = false, paused = true, busy = false, last = 0, prompt = null, hit = null, lock = null, fpsAcc = 0, fpsN = 0, stepT = 0, trigCool = 0, meowCd = 0, idleT = 0;
const speech = createSpeech(), dot = createDot(), sims = [];
let book = null, nook = null, notebook = null, fridge = null, mailbox = null, bedtime = null, skyScope = null, theatre = null, concertRoom = null, mystery = null, skyNow = { night: 0, rainbow: 0 }, games = null, critters = null, cr = { birds: [], frogs: [], kitten: null };
const seedOf = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 17);
/** Sparrows in the open chapters, frogs in the garden, and the little grey kitten who waits in the garden until you purr beside it, then follows you. */
function setupCritters() {
  if (!critters) return; const id = story.chapter, avoid = [{ x: cat.x, z: cat.z }, ...L.checkpoints.map((c) => ({ x: c.x, z: c.z })), ...L.npcs.map((n) => ({ x: n.x, z: n.z }))];
  const sd = seedOf(id), birds = ['undercroft', 'cafe'].includes(id) ? [] : freeSpots(L, 3, sd, avoid).map((s, i) => createBird(s, sd + i));
  const frogs = id === 'garden' ? freeSpots(L, 3, sd + 7, avoid, 1.6).map((s, i) => createFrog(s, sd + 20 + i)) : [];
  let kit = null;
  if (story.flags.kitten) kit = createKitten({ x: cat.x - 1, y: cat.y, z: cat.z + 1 }, true);
  else if (id === 'garden') { const spots = freeSpots(L, 14, sd + 3, avoid, 1.4).sort((a, b) => Math.hypot(a.x - L.spawn.x - 2, a.z - L.spawn.z + 5) - Math.hypot(b.x - L.spawn.x - 2, b.z - L.spawn.z + 5)); if (spots[0]) kit = createKitten(spots[0], false); }
  cr = { birds, frogs, kitten: kit }; critters.set({ birdList: birds, frogList: frogs, kit });
}
function openGame(id) { games.open(id); }
const purr = createPurr(), weather = createWeather();
let wxWas = { rain: false, bow: false }, flashV = 0, thunderIn = 0;
let npcs = [], dlg = null, journalOpen = false, bagKey = '', mitesView = null, swarm = null, hall = null, uv = createUv(), rust = createRust(), skT = 0, clock = 0;
let fanView = [], fanT = 0, gustCool = 0, fin = null, finNpcs = [], achT = 1, fx = { hatch: 0, hatchTo: 0, sky: 0, skyTo: 0, beam: 0, beamTo: 0 };
const ICONS = { fuse: '🔋', musicbox: '🎵', cable: '🔌', paint: '🎨', can: '💧', lamp: '🏮', yarn: '🧶', milk: '🥛', blanket: '🧣', log: '🪵' };
/* feel: particles, squash and stretch, little animations of things that open or fly away */
let lastIco = '', pfx = null, mood = null, twT = 0, markT = 0, blinkT = 3, noteT = 0, dustT = 0, anims = [], lastHit = null;
const juPip = createJuice(), juDot = createJuice();
const pawY = () => cat.y + 0.03;
const fxAt = (h, dy = 0.35) => ({ x: h.x, y: (h.y || 0) + dy, z: h.z });

function applyText() {
  document.documentElement.lang = getLang();
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  paintKeys(); paintQuality(); paintSky(); paintMenu(); paintBinds();
}
function paintKeys() { $('keys').textContent = t('keys').replace(/\{(\w+)\}/g, (_, a) => label(keymap[a]?.[0])); }
function paintBinds(waiting) {
  const box = $('binds'); box.textContent = '';
  for (const a of ACTIONS) { const b = document.createElement('button'), n = document.createElement('span'), k = document.createElement('b'); n.textContent = t('act.' + a); k.textContent = waiting === a ? t('set.press') : label(keymap[a][0]); b.append(n, k); b.classList.toggle('wait', waiting === a); b.addEventListener('click', () => listenKey(a)); box.append(b); }
}
function listenKey(a) {
  paintBinds(a); $('bind-msg').textContent = ''; if (input) input.state.capture = true; else window.__capture = true;
  const done = (e) => {
    e.preventDefault(); e.stopPropagation(); removeEventListener('keydown', done, true); if (input) input.state.capture = false; window.__capture = false;
    if (e.code !== 'Escape') { const m = rebind(keymap, a, e.code); if (m) { keymap = m; settings.keys = m; saveSettings(); input?.setMap(m); paintKeys(); } else $('bind-msg').textContent = t('set.keyBad'); }
    paintBinds();
  };
  addEventListener('keydown', done, true);
}
/** The story snapshot plus the things kept on this device (the sky, the music room, the case), for rules that read both. */
function extrasSnap() { return { ...(running ? story.snapshot() : save.data), sky: settings.sky || [], concert: settings.concert || 0, case: settings.case, cookies: foundCount(settings.jar), letters: cleanLetters(settings.letters).total, tea: teaFound(settings.tea), riddleList: cleanSolved(settings.riddles), catsSeen: !!settings.catsSeen, memoryWins: cleanMemory(settings.memory).wins, riddles: cleanSolved(settings.riddles).length, picks: totalPicked(settings.sill) }; }
/** The running counters Pip's diary compares from day to day. */
function diaryCounters() { const s = extrasSnap(); return { sips: cleanTea(settings.tea).sips, games: s.memoryWins, cookies: s.cookies, riddles: s.riddles, picks: s.picks, letters: s.letters, cats: catsCount(s), dreams: [...(s.dreams || [])].length, hearts: Object.values(s.friends || {}).reduce((a, v) => a + (heartsOf(v) || 0), 0) }; }
function paintSky() { $('tod').textContent = t('tod.' + settings.tod); $('wx').textContent = t('wx.' + settings.wx); const sn = resolveSeason(settings.season); $('season').textContent = settings.season === 'auto' ? `${t('season.auto')} \u00b7 ${t('season.' + sn)}` : t('season.' + settings.season); }
function paintQuality() { $('qual').textContent = settings.quality === 'auto' ? 'Auto' : t('set.' + settings.quality); }
function paintMenu() {
  const has = save.has() || running;
  $('btn-savehere').classList.toggle('hidden', !(settings.relax && running && !busy));
  $('btn-continue').classList.toggle('hidden', !has);
  $('btn-nook').classList.toggle('has-mail', !!mailbox && mailbox.check() > 0);
  const cozy = !!(save.data && save.data.flags && save.data.flags.finished) || /[?&]cozy\b/.test(location.search);
  $('btn-cozy').classList.toggle('hidden', !cozy);
  $('btn-morning').classList.toggle('hidden', !(/[?&]cozy\b/.test(location.search) || (save.data && save.data.flags && save.data.flags.dreamed)));
  $('btn-play').classList.toggle('primary', !has); $('btn-play').textContent = t(has ? 'newgame' : 'play');
}
let usingKeys = false;                                                                           // only park the focus ring on a button when the player is on the keyboard
addEventListener('keydown', () => { usingKeys = true; }, true); addEventListener('pointerdown', () => { usingKeys = false; }, true);
function show(id) {
  for (const s of ['title', 'settings', 'closet', 'nook', 'notebook', 'fridge', 'mail', 'bedtime', 'sky', 'theatre', 'concert', 'case', 'visit', 'diary', 'memory', 'cats', 'tea', 'letter', 'radio', 'sill', 'jar', 'riddle', 'minigame', 'loading', 'end', 'credits']) $(s).classList.toggle('hidden', s !== id);
  if (id === 'title' && mailbox) paintMenu();       // the mail marker follows what you have read
  const el = id && $(id); if (el && usingKeys) el.querySelector('button:not([disabled]):not(.hidden)')?.focus({ preventScroll: true });
}
function saveSettings() { store(KEY, settings); }
function pickQuality() {
  if (settings.quality !== 'auto') return settings.quality;
  if (softwareGL()) return 'bare';
  const small = Math.min(screen.width, screen.height) < 700, weak = (navigator.hardwareConcurrency || 4) <= 4;
  return small || weak ? 'medium' : 'high';
}

/** The interface icons are inline SVG (see icons.js): one soft style everywhere, no emoji. */
function paintIcons() {
  for (const [id, name] of [['btn-journal', 'book'], ['btn-photo', 'camera'], ['btn-pause', 'pause'], ['btn-meow', 'cat'], ['btn-purr', 'purr'], ['btn-uv', 'bulb'], ['btn-jump', 'jump']]) $(id).innerHTML = icon(name);
  $('act-ico').innerHTML = icon('paw');
  document.querySelector('#title .logo').innerHTML = icon('paw');
}

async function boot() {
  applyText(); registerSW('./sw.js');
  $('btn-play').addEventListener('click', () => { if (save.has() || running) { if (!confirm(t('confirmNew'))) return; } sound.unlock(); sound.ui(); closet.open({ start: () => start('new') }); });   // every new game starts at "My cat"
  $('btn-cozy').addEventListener('click', () => { sound.unlock(); sound.ui(); if (running && world && story && seriesOf(story.chapter) === 'night') resume(); else start('epilogue'); });
  $('btn-morning').addEventListener('click', () => { sound.unlock(); sound.ui(); if (running && world && story && seriesOf(story.chapter) === 'morning') resume(); else start('morning'); });
  $('btn-continue').addEventListener('click', () => (running && world ? resume() : start('continue')));
  $('btn-settings').addEventListener('click', () => { sound.ui(); show('settings'); });
  $('btn-back').addEventListener('click', () => { sound.ui(); show('title'); });
  book = createBook({ $, t, sound, reduce: () => settings.reduce, colours: () => deriveColors(normalizeLook(settings.look).coat) });
  nook = initNook({ $, settings, persist: saveSettings, show, sound, snapshot: () => (running ? story.snapshot() : save.data), colours: () => deriveColors(normalizeLook(settings.look).coat), onGame: (id) => openGame(id), onFridge: () => fridge.open(), onMail: () => mailbox.open(), onScope: () => skyScope.open(), onTheatre: () => theatre.open(), onConcert: () => concertRoom.open(), onCase: () => mystery.open(), onDiary: () => diaryRoom.open(), onMemory: () => memoryRoom.open(), onCats: () => catsRoom.open(), onTea: () => teaRoom.open(), onRadio: () => radioRoom.open(), onSill: () => sillRoom.open(), onRiddle: () => riddles.open(), onJar: () => jar.open(), mailCount: () => (mailbox ? mailbox.check() : 0) });
  mailbox = initMailbox({ $, settings, persist: saveSettings, show, sound, snapshot: () => (running ? story.snapshot() : save.data), onBack: () => nook.open(), onWrite: () => letterDesk.open(), onWords: () => note(t('letter.words'), 4200) });
  const letterDesk = initLetters({ $, settings, persist: saveSettings, show, sound, snapshot: () => (running ? story.snapshot() : save.data), onBack: () => mailbox.open() });
  concertRoom = initConcert({ $, settings, persist: saveSettings, show, sound, snapshot: () => (running ? story.snapshot() : save.data), onBack: () => nook.open(), onConcert: (fresh) => { if (fresh) note(t('concert.words'), 3600); } });
  initShare({ $, sound, build: () => ({ name: settings.name, look: normalizeLook(settings.look), theme: settings.theme, hat: cleanHat(settings.hat, extrasSnap()), nook: cleanNook(settings.nook, extrasSnap(), { games: settings.games || {}, picks: totalPicked(settings.sill) }), visitors: visitors(extrasSnap()), poem: cleanPoem(settings.poem, extrasSnap()) }) });
  const visitRoom = initVisit({ $, show, sound, onHome: () => show('title') });
  const jar = initJar({ $, settings, persist: saveSettings, show, sound, onBack: () => nook.open(), onFound: (r) => { if (r.fresh && foundCount(settings.jar) === 5) note(t('jar.words'), 4200); } });
  const riddles = initRiddles({ $, settings, persist: saveSettings, show, sound, onBack: () => nook.open(), onSolved: (n) => { if (n === WORDS_AT) note(t('riddle.words'), 4200); if (n === ALL_FOR_WREATH) note(t('riddle.all'), 5000); } });
  const sillRoom = initSill({ $, settings, persist: saveSettings, show, sound, onBack: () => nook.open(), onPick: (r) => { if (r.first) note(t('sill.first').replace('{name}', t('sill.kind.' + r.kind)), 3600); } });
  const radioRoom = initRadio({ $, settings, persist: saveSettings, show, sound, onBack: () => nook.open(), music: (k) => sound.setMusicVolume(settings.music * k) });
  const teaRoom = initTea({ $, settings, persist: saveSettings, show, sound, reduce: () => settings.reduce, onBack: () => nook.open(), onSip: (n) => { if (n === 6) note(t('tea.words'), 4200); } });
  const catsRoom = initCats({ $, show, sound, snapshot: extrasSnap, onBack: () => nook.open(), onSeen: () => { if (!settings.catsSeen) { settings.catsSeen = true; saveSettings(); note(t('cats.words'), 4200); } } });
  const memoryRoom = initMemory({ $, settings, persist: saveSettings, show, sound, reduce: () => settings.reduce, onBack: () => nook.open(), onWin: (n) => { if (n === MEM_WORDS) note(t('memory.words'), 4200); } });
  const diaryRoom = initDiary({ $, settings, persist: saveSettings, show, sound, counters: diaryCounters, onBack: () => nook.open() });
  mystery = initMystery({ $, settings, persist: saveSettings, show, sound, snapshot: extrasSnap, onBack: () => nook.open(), onSolved: () => note(t('case.words'), 4200) });
  theatre = initTheatre({ $, settings, persist: saveSettings, show, sound, snapshot: () => (running ? story.snapshot() : save.data), book: () => book, onBack: () => nook.open(), onEnding: () => { sound.success(); } });
  skyScope = initSky({ $, settings, persist: saveSettings, show, sound, reduce: () => settings.reduce, onBack: () => nook.open() });
  paintMenu();
  bedtime = initBedtime({ $, settings, persist: saveSettings, show, sound, reduce: () => settings.reduce, onBack: () => show('title') });
  $('btn-bedtime').addEventListener('click', () => { sound.unlock(); bedtime.open(); });
  fridge = initFridge({ $, settings, persist: saveSettings, show, sound, snapshot: extrasSnap, reduce: () => settings.reduce, onBack: () => nook.open() });
  games = createGames({ $, settings, persist: saveSettings, show, sound, snapshot: () => (running ? story.snapshot() : save.data), reduce: () => settings.reduce, onDone: () => nook.repaint() });
  $('btn-nook').addEventListener('click', () => { sound.unlock(); nook.open(); });
  notebook = initNotebook({ $, show, sound, snapshot: () => (running ? story.snapshot() : save.data) });
  $('btn-notebook').addEventListener('click', () => { sound.unlock(); notebook.open(); });
  const closet = initCloset({ $, settings, persist: saveSettings, show, apply: (l) => { if (actor) { applyLook(actor.root, l); setHat(actor.root, cleanHat(settings.hat, extrasSnap())); } }, owned: () => hatsOwned(extrasSnap()), sound, reduce: () => settings.reduce });
  $('btn-closet').addEventListener('click', () => { sound.unlock(); sound.ui(); closet.open(); });
  paintIcons();
  $('btn-journal').addEventListener('click', () => openJournal(true));
  $('btn-photo').addEventListener('click', () => openPhoto());
  $('btn-savehere').addEventListener('click', () => { if (!running || busy) return; save.write(story.snapshot(), { id: 'here', x: cat.x, y: cat.y, z: cat.z, heading: cat.heading }); sound.success(); note(t('saved.here'), 2800); });
  initPhoto();
  $('btn-jclose').addEventListener('click', () => openJournal(false));
  $('bubble').addEventListener('pointerdown', () => { if (dlg) advance(); });
  $('btn-skip').addEventListener('click', () => { if (fin) fin.skipReq = true; });
  $('btn-credits').addEventListener('click', () => { sound.ui(); sound.setBed(null); show('title'); paintMenu(); });
  $('btn-end').addEventListener('click', () => { show('title'); paintMenu(); });
  $('btn-lang').addEventListener('click', () => { settings.lang = getLang() === 'en' ? 'it' : 'en'; setLang(settings.lang); saveSettings(); applyText(); });
  const cycle = (list, v) => list[(list.indexOf(v) + 1) % list.length];
  $('set-tod').addEventListener('click', () => { settings.tod = cycle(TODS, settings.tod); saveSettings(); paintSky(); });
  $('set-wx').addEventListener('click', () => { settings.wx = cycle(WEATHERS, settings.wx); saveSettings(); paintSky(); });
  $('set-season').addEventListener('click', () => { settings.season = cycle(SEASON_SETTINGS, settings.season); saveSettings(); paintSky(); });
  $('set-quality').addEventListener('click', () => { const o = ['auto', 'low', 'medium', 'high']; settings.quality = o[(o.indexOf(settings.quality) + 1) % o.length]; saveSettings(); paintQuality(); curQ = pickQuality(); world?.setQuality(curQ); });
  const bind = (id, key) => { const el = $(id); el.value = settings[key]; el.addEventListener('input', () => { settings[key] = Number(el.value); saveSettings(); if (key === 'volume') sound.setVolume(settings.volume); if (key === 'music') sound.setMusicVolume(settings.music); }); };
  bind('set-sens', 'sens'); bind('set-volume', 'volume'); bind('set-music', 'music'); sound.setMusicVolume(settings.music);
  const FX = { reduce: () => document.body.classList.toggle('reduce', !!settings.reduce), contrast: () => document.body.classList.toggle('contrast', !!settings.contrast), bigtext: () => document.body.classList.toggle('bigtext', !!settings.bigtext), breaks: () => breaker.reset(), hold: () => input?.setHold(settings.hold), captions: () => { if (!settings.captions) $('caption').classList.add('hidden'); } };
  for (const [id, key] of [['set-invert', 'invert'], ['set-reduce', 'reduce'], ['set-captions', 'captions'], ['set-hold', 'hold'], ['set-contrast', 'contrast'], ['set-bigtext', 'bigtext'], ['set-breaks', 'breaks'], ['set-relax', 'relax']]) {
    const b = $(id); const paint = () => { b.setAttribute('aria-pressed', String(!!settings[key])); b.querySelector('b').textContent = t(settings[key] ? 'set.on' : 'set.off'); };
    b.addEventListener('click', () => { settings[key] = !settings[key]; saveSettings(); paint(); FX[key]?.(); }); paint(); b.paint = paint;
  }
  $('set-reset').addEventListener('click', () => { keymap = sanitize(null); settings.keys = null; saveSettings(); input?.setMap(keymap); paintKeys(); paintBinds(); $('bind-msg').textContent = ''; });
  // one caption at a time, each readable: a sound that follows closely (the chime of an achievement after a meow) waits its turn instead of wiping the first
  const capQ = [], capNext = () => { const c = $('caption'), k = capQ.shift(); if (!k) { c.classList.add('hidden'); c.h = 0; return; } c.textContent = t('cap.' + k); c.classList.remove('hidden'); c.h = setTimeout(capNext, capQ.length ? 1200 : 1600); };
  sound.onCaption((k) => { if (!settings.captions) return; const n = performance.now(); if (n - (capT[k] || 0) < 1800) return; capT[k] = n; if (capQ.length < 3) capQ.push(k); if (!$('caption').h) capNext(); });
  addEventListener('keydown', (e) => { if (e.code === 'Enter' && !$('title').classList.contains('hidden')) (save.has() ? start('continue') : (sound.unlock(), closet.open({ start: () => start('new') }))); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && running && !paused) pause(true); });
  const guest = decodeVisit(location.hash); if (guest && isWorth(guest)) visitRoom.open(guest); else show('title');
  addEventListener('hashchange', () => { const g = decodeVisit(location.hash); if (g && isWorth(g)) visitRoom.open(g); });
  document.body.dataset.ready = '1';
}

async function start(mode) {
  sound.unlock(); sound.setVolume(settings.volume); sound.ui(); show('loading');
  try {
    if (!world) {
      curQ = pickQuality(); world = createWorld($('game'), curQ); pfx = createFx(world.scene, world.renderer);
      [actor, dotActor] = await Promise.all([createActor('models/pip.glb'), createActor('models/dot.glb')]);
      world.scene.add(actor.root, dotActor.root); critters = await createCritterView(world.scene, world.adopt); actor.play('idle'); applyLook(actor.root, settings.look); setHat(actor.root, cleanHat(settings.hat, extrasSnap()));
      mitesView = await createMites(40); world.scene.add(mitesView.group);
      const eye = dotActor.root.getObjectByName('Eye'); if (eye) eye.material = eye.material.clone();
      world.adopt(actor.root); world.adopt(dotActor.root); world.adopt(mitesView.group, { at: () => cat });
      input = createInput({ pad: $('pad'), knob: $('knob'), look: $('look'), jumpBtn: $('btn-jump'), meowBtn: $('btn-meow'), pauseBtn: $('btn-pause'), actBtn: $('btn-act'), uvBtn: $('btn-uv'), purrBtn: $('btn-purr') }); input.setMap(keymap); input.setHold(settings.hold);
      addEventListener('resize', () => world.resize());
      cat = createCat(0, 0, 0, 0);
      window.__neonPaws = { breaker, weather, get pfx() { return pfx; }, get book() { return book; }, get cr() { return cr; }, get cat() { return cat; }, world, actor, input, get dot() { return dot; }, get story() { return story; }, get level() { return L; }, get boxes() { return boxes; }, get prompt() { return prompt; }, get interaction() { return hit; }, get paused() { return paused; }, get pfx() { return pfx; }, sound, get busy() { return busy; }, speech, save, settings, goto: (id) => toChapter(id), get sims() { return sims; }, get npcs() { return npcs; }, get dlg() { return dlg; }, get fin() { return fin; }, get fx() { return fx; }, get fanT() { return fanT; }, set fanT(v) { fanT = v; }, get swarm() { return swarm; }, get hall() { return hall; }, get uv() { return uv; }, get rust() { return rust; }, get journalOpen() { return journalOpen; }, openJournal: () => openJournal(true) };
    }
    if (mode === 'new') save.clear();
    story = createStory(mode === 'new' ? {} : save.data);
    let cp = mode === 'continue' ? save.data.checkpoint : null;
    if (mode === 'epilogue') { if (seriesOf(story.chapter) === 'night') cp = save.data.checkpoint; else story.chapter = 'garden'; }
    if (mode === 'morning') { if (seriesOf(story.chapter) === 'morning') cp = save.data.checkpoint; else story.chapter = 'bakery'; }
    if (mode === 'new' && !settings.seenPrologue) { settings.seenPrologue = true; saveSettings(); busy = true; await book.play('prologue'); busy = false; }
    await loadChapter(story.chapter, cp);
  } catch (err) { console.error(err); $('loading').querySelector('p').textContent = t('loadError'); return; }
  $('loading').classList.add('hidden'); $('title').classList.add('hidden'); $('hud').classList.remove('hidden');
  world.resize(); paused = false; running = true; last = performance.now(); requestAnimationFrame(frame);
}
function resume() { sound.unlock(); show(''); $('title').classList.add('hidden'); $('hud').classList.remove('hidden'); paused = false; last = performance.now(); requestAnimationFrame(frame); }
function pause(p) {
  if (p && photo) closePhoto();
  paused = p; $('hud').classList.toggle('hidden', p); if (p) { sound.whirr(0); sound.purrLoop(false); sound.rainLoop(0); }
  if (p) { paintMenu(); show('title'); }
}

/* Photo mode: the world keeps drawing, Pip stands still, the camera turns by dragging, stickers go where you tap, and the picture is saved as a PNG. */
const ph = { frame: 0, sticker: 0, list: [] };
function paintPhoto() {
  $('ph-frame-b').textContent = `${t('photo.frame')}: ${t('frame.' + FRAME_IDS[ph.frame])}`; $('ph-frame').className = 'frame-' + FRAME_IDS[ph.frame];
  const sk = STICKER_IDS[ph.sticker]; $('ph-sticker-b').textContent = `${GLYPH[sk]} ${t('sticker.' + sk)}`;
  $('photo').querySelectorAll('.stk').forEach((n) => n.remove());
  for (const s of ph.list) { const n = document.createElement('span'); n.className = 'stk k-' + s.k; n.textContent = GLYPH[s.k]; n.style.left = s.x * 100 + '%'; n.style.top = s.y * 100 + '%'; $('photo').append(n); }
}
function openPhoto() {
  if (!running || paused || busy || dlg || lock || fin || journalOpen || photo) return;
  photo = true; ph.list = []; document.body.classList.add('photo-on'); $('photo').classList.remove('hidden'); paintPhoto(); sound.ui(); $('ph-take').focus({ preventScroll: true });
}
function closePhoto() { if (!photo) return; photo = false; document.body.classList.remove('photo-on'); $('photo').classList.add('hidden'); }
function takePhoto() {
  world.render(); const c = compose(world.renderer.domElement, { frame: FRAME_IDS[ph.frame], stickers: ph.list, caption: `${settings.name || 'Pip'} \u00b7 ${stamp()}` });
  c.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `neon-paws-${stamp()}-${Date.now() % 100000}.png`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, 'image/png');
  const f = $('fade'); if (!settings.reduce) { f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 120); }
  sound.success(); note(t('photo.saved'), 1800);
  handle(story.spot(photoSubjects(), stamp()));
}
/** Everything an animal-lover could have in the picture: the animals that are out, Dot, ducklings after their lunch, fireflies after dark, a rainbow. */
function photoSubjects() {
  const subs = [], at = (id, o, dy = 0.2) => subs.push({ id, x: o.x, y: (o.y || 0) + dy, z: o.z });
  if (weather.rain < 0.3) for (const b of cr.birds) at('sparrow', b);
  for (const fr of cr.frogs) at('frog', fr, 0.1);
  if (cr.kitten) at('kitten', cr.kitten, 0.25);
  if (dot && dotActor?.root.visible !== false) at('dot', dot, 0);
  if (story.chapter === 'canal' && story.flags[taskFlag('duck')]) for (const x of [-3.6, -2.6, -1.8]) subs.push({ id: 'duckling', x, y: 0.3, z: -2.1 });
  const found = inFrame(subs, world.project);
  if ((story.chapter === 'garden' || story.chapter === 'canal') && skyNow.night > 0.35) found.push('firefly');
  if (skyNow.rainbow > 0.3) found.push('rainbow');
  return found;
}
function initPhoto() {
  $('ph-frame-b').addEventListener('click', () => { ph.frame = (ph.frame + 1) % FRAME_IDS.length; sound.ui(); paintPhoto(); });
  $('ph-sticker-b').addEventListener('click', () => { ph.sticker = (ph.sticker + 1) % STICKER_IDS.length; sound.ui(); paintPhoto(); });
  $('ph-clear').addEventListener('click', () => { ph.list = []; sound.ui(); paintPhoto(); });
  $('ph-take').addEventListener('click', takePhoto); $('ph-close').addEventListener('click', () => { sound.ui(); closePhoto(); });
  const layer = $('ph-layer'); let d = null;
  layer.addEventListener('pointerdown', (e) => { d = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId }; try { layer.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } });
  layer.addEventListener('pointermove', (e) => { if (!d || e.pointerId !== d.id) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.moved && Math.hypot(dx, dy) < 8) return; d.moved = true; world.cam.yaw -= (e.clientX - (d.lx ?? d.x)) * 0.006; world.cam.pitch = Math.max(0.08, Math.min(1.2, world.cam.pitch + (e.clientY - (d.ly ?? d.y)) * 0.005)); d.lx = e.clientX; d.ly = e.clientY; });
  layer.addEventListener('pointerup', (e) => { if (d && !d.moved) { ph.list = stickerAt(ph.list, STICKER_IDS[ph.sticker], e.clientX / innerWidth, e.clientY / innerHeight); sound.ui(); paintPhoto(); } d = null; });
  layer.addEventListener('pointercancel', () => { d = null; });
  addEventListener('keydown', (e) => { if (photo && e.code === 'Escape') { e.preventDefault(); closePhoto(); } }, true);
}

/** Builds a chapter: the level, restored story state, the cat at the checkpoint, Dot, and a title card. */
async function loadChapter(id, cp) {
  res = await loadLevel(`models/level-${id}.glb`); L = res.level; world.setLevel(res); weather.reset(id); wxWas = { rain: false, bow: false }; pfx.clear(); pfx.setGlows(res.glows || []); mood = L.music; anims.length = 0; lastHit = null;
  boxes = L.boxes.slice(); WORLD = { boxes, bounds: L.bounds };
  for (const k of story.knocked) hide(res.movable.knock[k]);
  for (const p of story.picked) (res.movable.forId[p] || []).forEach(hide);
  const epi = isEpilogue(id);
  if (epi ? story.flags[openFlag(id)] : story.flags.gateOpen) openDoor('gate', true);
  sims.length = 0; lock = null; dlg = null; speech.clear();
  for (const m of story.journal.found) (res.movable.forId[m] || []).forEach(hide);
  for (const id of ['jukebox_on', 'mural_done']) (res.movable.forId[id] || []).forEach((m) => { m.visible = !!story.flags[id === 'jukebox_on' ? 'jukeOn' : 'muralDone']; });
  swarm = null; hall = null; uv = createUv(); Object.assign(rust, createRust()); story.chase = null;
  for (const id of Object.keys(L.gates)) hide(res.movable.door[id]);
  if (story.flags.valve1) for (const id of Object.keys(L.gates)) closeGate(id, true);
  if (L.mites.some((m) => m.group === 'hall')) hall = createSwarm({ spawns: L.mites, group: 'hall', seed: 5 });
  $('btn-uv').classList.toggle('hidden', !L.mites.length); $('rust').style.opacity = 0; mitesView.update(null, 0); sound.setBed(L.music);
  fanView = L.fans.map((f) => ({ f, angle: 0, blades: res.movable.forId[f.id] || [], on: res.movable.forId[f.id + '_on'] || [], off: res.movable.forId[f.id + '_off'] || [] }));
  $('warn').classList.add('hidden'); fanT = 0; gustCool = 0; fin = null; for (const n of finNpcs) n.actor.free(); finNpcs = []; lock = null;
  fx = { hatch: 0, hatchTo: 0, sky: 0, skyTo: 0, beam: 0, beamTo: 0 }; world.setShot(null); $('btn-skip').classList.add('hidden'); sound.whirr(0);
  for (const k of TASKS[id] || []) paintTask(k.id, !!story.flags[taskFlag(k.id)], true);
  (res.movable.forId.picnic || []).forEach((m) => { m.visible = tasksDone(id, story.flags); });
  if (story.flags.hatchOpen && !epi) { fx.hatch = fx.hatchTo = fx.sky = fx.skyTo = 1; fx.beam = fx.beamTo = 1; }
  applyHatch();
  await spawnNpcs(); setCollar(actor, story.wardrobe.color());
  const p = cp || { ...L.spawn };
  Object.assign(cat, createCat(p.x, p.z, p.y || 0, p.heading || 0)); world.cam.yaw = p.heading || 0; world.cam.pitch = innerWidth < innerHeight ? 0.22 : 0.33;     // the camera starts behind the cat, never in a wall left over from the last chapter; low enough to see the place and not just its floor
  dotReset(); world.follow(cat, 0, { snap: true, bounds: L.bounds, boxes }); setupCritters();
  if (!cp) save.write(story.snapshot(), { id: 'start', x: L.spawn.x, y: L.spawn.y, z: L.spawn.z, heading: L.spawn.heading });
  $('card-sub').textContent = t('ch.' + id + '.sub'); $('card-title').textContent = t('ch.' + id);
  const c = $('card'); c.classList.add('hidden'); void c.offsetWidth; c.classList.remove('hidden'); setTimeout(() => c.classList.add('hidden'), 2700);
}
const hide = (m) => { if (m) m.visible = false; };
/** A collected thing swells, then flies to Dot's bag while shrinking (then it is hidden for good). */
function popAway(meshes, h) {
  if (!meshes.length) return; if (settings.reduce) { meshes.forEach(hide); return; }
  anims.push({ kind: 'fly', t: 0, dur: 0.55, meshes, from: meshes.map((m) => m.position.clone()) });
}
function runAnims(dt) {
  for (let i = anims.length - 1; i >= 0; i--) {
    const a = anims[i]; a.t += dt; const u = Math.min(1, a.t / a.dur);
    if (a.kind === 'fly') a.meshes.forEach((m, k) => {
      const grow = u < 0.3 ? 1 + 0.5 * Math.sin((u / 0.3) * Math.PI * 0.5) : 1.5 * (1 - (u - 0.3) / 0.7), f = Math.max(0, (u - 0.2) / 0.8), e = f * f;
      m.scale.setScalar(Math.max(0.001, grow)); m.position.set(a.from[k].x + (dot.x - a.from[k].x) * e, a.from[k].y + 0.5 * Math.sin(u * Math.PI) + (dot.y - a.from[k].y) * e, a.from[k].z + (dot.z - a.from[k].z) * e); m.rotation.y += dt * 8;
    });
    else if (a.kind === 'door') a.meshes.forEach((m, k) => { const e = u * u * (3 - 2 * u); m.position.y = a.from[k].y + a.lift * e; if (Math.random() < dt * 30) P.dustPuff(pfx.ps, m.position.x + (Math.random() - 0.5) * a.w, a.base, m.position.z, { n: 1, size: 0.2 }); });
    else if (a.kind === 'drop') a.meshes.forEach((m, k) => { const e = 1 - u; m.position.y = a.from[k].y + a.lift * e * e; });
    else if (a.kind === 'grow') a.meshes.forEach((m) => { const e = u * u * (3 - 2 * u), o = e < 1 ? 1 + 0.25 * Math.sin(e * Math.PI) : 1; m.scale.setScalar(Math.max(0.01, e * o)); });
    if (u >= 1) {
      if (a.kind === 'fly') { a.meshes.forEach((m, k) => { m.visible = false; m.scale.setScalar(1); m.position.copy(a.from[k]); }); punch(juDot, 1.18, 0.82); P.sparkleBurst(pfx.ps, dot.x, dot.y, dot.z, { n: 6, size: 0.1, speed: 0.8, color: P.PALETTE.sky }); }
      else if (a.kind === 'door') a.meshes.forEach((m, k) => { m.visible = false; m.position.copy(a.from[k]); });
      else if (a.kind === 'drop') { P.dustPuff(pfx.ps, a.meshes[0].position.x, a.base, a.meshes[0].position.z, { n: 8, size: 0.3, spread: 1 }); }
      if (a.kind === 'grow') a.meshes.forEach((m) => m.scale.setScalar(1));
      anims.splice(i, 1);
    }
  }
}
const show_ = (arr) => (arr || []).forEach((m) => { m.visible = true; });
async function spawnNpcs() {
  for (const n of npcs) n.actor.free(); npcs = [];
  for (const d of L.npcs) {
    const a = await createActor('models/tinkers.glb', { variant: d.variant, tint: d.tint }); a.root.position.set(d.x, d.y, d.z); a.root.rotation.y = d.heading; a.play(d.anim, { fade: 0 });
    a.mixer.setTime(Math.random() * 1.5); world.scene.add(a.root); world.adopt(a.root, { blob: 1.25 }); npcs.push({ id: d.id, actor: a, d, base: d.anim, yaw: d.heading, startle: 0 });
  }
}
function updateNpcs(dt) {
  for (const n of npcs) {
    if (n.base === 'play_instrument') { n.noteT = (n.noteT || 0) - dt; if (n.noteT <= 0 && Math.hypot(cat.x - n.d.x, cat.z - n.d.z) < 12) { n.noteT = 1.1 + Math.random() * 0.8; P.notes(pfx.ps, n.d.x, n.d.y + 1.9, n.d.z, { n: 1 }); } }
    const dx = cat.x - n.d.x, dz = cat.z - n.d.z, dist = Math.hypot(dx, dz), talking = dlg && dlg.npc === n.id;
    const turns = !['sit', 'play_instrument'].includes(n.base) || talking;
    if (turns && (dist < 4.5 || talking)) { let diff = headingOf(dx, dz) - n.yaw; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); n.yaw += diff * Math.min(1, dt * 4); }
    else { let diff = n.d.heading - n.yaw; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); n.yaw += diff * Math.min(1, dt * 2); }
    n.actor.root.rotation.y = n.yaw;
    if (n.startle > 0) { n.startle -= dt; if (n.startle <= 0 && !talking) n.actor.play(n.base, { fade: 0.25 }); }
    else if (talking) n.actor.play('talk', { fade: 0.2 });
    n.actor.update(dt);
  }
}
const meowStartle = () => { for (const n of npcs) if (Math.hypot(cat.x - n.d.x, cat.z - n.d.z) < 6 && n.startle <= 0 && !(dlg && dlg.npc === n.id)) { n.actor.play('startled', { restart: true, fade: 0.08 }); n.startle = 1.3; } };

/* ---- dialogue: Dot translates what a Tinker says, one line at a time ---- */
function startTalk(h) {
  const lines = story.talkLines(h.id); if (!lines.length) return;
  if (input) { input.state.latched = false; input.state.sx = input.state.sy = 0; }
  dlg = { npc: h.id, lines, i: 0, t: 0 }; cat.heading = headingOf(h.x - cat.x, h.z - cat.z); cat.speed = 0; sound.blip(h.id.length * 7); P.hearts(pfx.ps, h.x, (h.y || 0) + 2.0, h.z, { n: 2, size: 0.15 });
}
function advance() {
  if (!dlg) return; dlg.i++; dlg.t = 0;
  if (dlg.i >= dlg.lines.length) { const id = dlg.npc, h = L.npcs.find((n) => n.id === id); dlg = null; handle(story.act('talk', id), h); return; }
  sound.blip(dlg.i * 3 + dlg.npc.length);
}
function openJournal(open) {
  journalOpen = open; $('journal').classList.toggle('hidden', !open); $('hud').classList.toggle('hidden', open);
  if (open) paintJournal();
}
function paintJournal() {
  const mem = $('j-mem'); mem.textContent = '';
  if (!story.journal.count) { const li = document.createElement('li'); li.textContent = t('journal.none'); mem.append(li); }
  for (const id of story.journal.found) { const li = document.createElement('li'), b = document.createElement('b'); b.textContent = t(`mem.${id}.title`); li.append(b, t(`mem.${id}.text`)); mem.append(li); }
  const box = $('j-collars'); box.textContent = '';
  const mk = (id) => { const b = document.createElement('button'), i = document.createElement('i'); i.style.background = id ? COLLARS[id].color : 'transparent'; b.append(i, id ? t('collar.' + id) : t('journal.off')); b.setAttribute('aria-pressed', String(story.wardrobe.equipped === id)); b.addEventListener('click', () => { story.wardrobe.equip(id); setCollar(actor, story.wardrobe.color()); save.write(story.snapshot(), null); paintJournal(); }); box.append(b); };
  const lib = $('j-lib'); lib.textContent = '';
  for (const d of DREAMS) {
    const seen = d.when === 'start' || story.dreams.has(d.id), li = document.createElement('li'), box = document.createElement('div'), b = document.createElement('b'), sm = document.createElement('small'); li.className = seen ? '' : 'lock';
    b.textContent = seen ? t(`dream.${d.id}.title`) : t('book.locked');
    sm.textContent = seen ? (credit(d.id) || t('book.prologue')) : d.when === 'end' ? t('book.lockend') : t('book.lockhint').replace('{place}', t('ch.' + d.chapter));
    box.append(b, sm); li.append(box);
    if (seen) { const r = document.createElement('button'); r.className = 'chip'; r.textContent = t('book.replay'); r.addEventListener('click', () => { sound.ui(); book.play(d.id); }); li.append(r); }
    lib.append(li);
  }
  const dy = $('j-diary'); dy.textContent = '';
  for (const k of diaryPages(story.snapshot())) { const li = document.createElement('li'); li.className = 'dpage'; li.textContent = t(k); dy.append(li); }
  if (!dy.childElementCount) { const li = document.createElement('li'); li.className = 'lock'; li.textContent = '…'; dy.append(li); }
  const al = $('j-ach'); al.textContent = '';
  for (const a of progressOf(profileOf(story.snapshot(), story.unlocks))) { const li = document.createElement('li'), b = document.createElement('b'), d = document.createElement('span'); li.className = a.done ? 'done' : ''; b.textContent = `${a.done ? '★ ' : '☆ '}${t('ach.' + a.id)}`; d.textContent = t(`ach.${a.id}.d`); li.append(b, d); al.append(li); }
  mk(null); for (const id of story.wardrobe.owned) mk(id);
  if (!story.wardrobe.owned.length) { const p = document.createElement('p'); p.textContent = t('journal.none'); box.append(p); }
}
function paintBag() {
  const items = story.inv.items, key = items.join(','); if (key === bagKey) return; bagKey = key;
  const bag = $('bag'); bag.textContent = ''; for (const it of items) { const i = document.createElement('i'); i.textContent = ICONS[it] || '◆'; bag.append(i); }
}
function dotReset() {
  const k = L.interacts.find((i) => i.what === 'wake');
  dot.awake = !!story.flags.dotAwake;
  if (dot.awake) Object.assign(dot, { x: cat.x + 0.5, y: cat.y + 1, z: cat.z + 0.4, vx: 0, vy: 0, vz: 0 });
  else if (k) Object.assign(dot, { x: k.x, y: 2.15, z: k.z - 1.0, vx: 0, vy: 0, vz: 0 });
  dotActor.root.visible = dot.awake || !!k;
}
function applyHatch() {
  const A = res.movable.forId.hatch_a || [], B = res.movable.forId.hatch_b || [];
  for (const m of A) m.position.z = 1.35 - 1.3 * fx.hatch; for (const m of B) m.position.z = 2.65 + 1.3 * fx.hatch;
  const h = L.focus.hatch; world.setSky(fx.sky); if (h) world.setBeam(fx.beam, h.x, h.y, h.z);
}
function toast(id) {
  const el = $('toast'); el.textContent = ''; const b = document.createElement('b'), sm = document.createElement('small'); b.textContent = `${t('ach.got')}: ${t('ach.' + id)}`; sm.textContent = t(`ach.${id}.d`); el.append(b, sm);
  el.classList.remove('hidden'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.add('hidden'), 3700); sound.success(); if (pfx && cat) P.confetti(pfx.ps, cat.x, cat.y + 0.9, cat.z, { n: 20 });
}
/** A short line in the toast pill (not an achievement). */
function note(text, ms = 2800) {
  const el = $('toast'); el.textContent = ''; const b = document.createElement('b'); b.textContent = text; el.append(b);
  el.classList.remove('hidden'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.add('hidden'), ms);
}
function checkAchievements() { const ev = story.check(); if (!ev.length) return; for (const e of ev) toast(e.id); save.write(story.snapshot(), null); }
/** A fan blew the cat back to the start of its gate. */
async function gust(f) {
  if (busy) return; busy = true; gustCool = 2; $('fade').classList.add('on'); sound.land(); await wait(350);
  const spot = L.checkpoints.find((c) => c.id === 'back_' + f.id) || L.spawn;
  Object.assign(cat, createCat(spot.x, spot.z, spot.y || 0, spot.heading || 0)); world.cam.yaw = spot.heading || 0; handle(story.gust()); dotReset(); world.follow(cat, 0, { snap: true, bounds: L.bounds, boxes });
  $('fade').classList.remove('on'); await wait(300); busy = false;
}
/* ---- the finale: the hatch opens, the sky appears, the Tinkers gather, then the credits ---- */
const FIN_SHOTS = [      // the camera stays on the roof strip (north end, looking south) so the rails never block the view
  { t: 0, pos: [-6.5, 17.3, -1.2], look: [-6.5, 16.9, 3.0], fov: 55 }, { t: 3.5, pos: [-6.5, 17.0, -0.3], look: [-6.5, 17.5, 2.5], fov: 56 }, { t: 5, pos: [-6.5, 16.9, 0.4], look: [-6.5, 22, 2.0], fov: 66 },
  { t: 9, pos: [-6.5, 16.8, 1.0], look: [-6.5, 28, 2.4], fov: 74 }, { t: 14, pos: [-6.5, 17.1, 0.0], look: [-6.5, 20, 2.4], fov: 68 }, { t: 18, pos: [-6.5, 18.0, -0.8], look: [-6.5, 16.2, 3.6], fov: 62 }, { t: 25, pos: [-6.5, 18.2, -0.8], look: [-6.5, 16.3, 3.8], fov: 64 },
];
const FIN_EVENTS = [{ t: 0.6, id: 'dot1' }, { t: 4.0, id: 'hatch' }, { t: 5.5, id: 'sky' }, { t: 6.5, id: 'dot2' }, { t: 9.0, id: 'beam' }, { t: 13.0, id: 'tinkers' }, { t: 15.0, id: 'dot3' }, { t: 25.5, id: 'credits' }];
async function startFinale() {
  if (fin || !L.focus.hatch) return; busy = true; $('fade').classList.add('on'); await wait(450);
  const h = L.focus.hatch; Object.assign(cat, createCat(h.x, h.z + 0.6, 16, 0)); dotReset(); Object.assign(dot, { x: cat.x + 0.6, y: 17.2, z: cat.z - 0.2, vx: 0, vy: 0, vz: 0 });
  lock = { anim: 'sit', dur: 1e9, min: 1e9, t: 0, kind: 'fin', fired: true }; actor.play('sit', { fade: 0 }); speech.clear();
  const k = settings.reduce ? 0.6 : 1;      // reduce motion: the same ending, one and a half times as fast
  fin = { cut: createCutscene({ shots: FIN_SHOTS.map((x) => ({ ...x, t: x.t * k })), events: FIN_EVENTS.map((x) => ({ ...x, t: x.t * k })), duration: 26 * k }), skipReq: false, ended: false };
  $('btn-skip').classList.remove('hidden'); sound.swell(); sound.setBed('sky'); world.setShot(FIN_SHOTS[0]); $('fade').classList.remove('on');
}
async function finaleEvent(id) {
  if (id === 'dot1' || id === 'dot2' || id === 'dot3') speech.say('dot.fin' + id.slice(3), 3.4);
  else if (id === 'hatch') { fx.hatchTo = 1; sound.door(); } else if (id === 'sky') { fx.skyTo = 1; P.sparkleBurst(pfx.ps, -6.5, 19, 3, { n: 40, speed: 4, size: 0.3 }); } else if (id === 'beam') fx.beamTo = 1;
  else if (id === 'tinkers') {
    for (const d of L.finale) { const a = await createActor('models/tinkers.glb', { variant: d.variant, tint: d.tint }); a.root.position.set(d.x, d.y, d.z); a.root.rotation.y = d.heading; a.root.scale.setScalar(0.01); a.play(['bolt', 'pim'].includes(d.id) ? 'wave' : 'idle', { fade: 0 }); world.scene.add(a.root); world.adopt(a.root); finNpcs.push({ actor: a, k: 0 }); }
    sound.success(); for (const d of L.finale) P.confetti(pfx.ps, d.x, d.y + 1.5, d.z, { n: 12 });
  } else if (id === 'credits') endFinale();
}
function endFinale() {
  if (!fin || fin.ended) return; fin.ended = true; fx.hatchTo = fx.skyTo = fx.beamTo = 1; world.setShot(null); $('btn-skip').classList.add('hidden'); lock = null;
  handle(story.finish(), null); const h = L.focus.hatch;
  save.write(story.snapshot(), { id: 'roof', x: h.x, y: 16, z: h.z + 1.8, heading: 0 });
  fin = null; for (const e of story.check()) toast(e.id);
  paused = true; running = false; busy = false; $('hud').classList.add('hidden'); showCredits();
}
function showCredits() {
  const box = $('credits-scroll'); box.textContent = ''; const h1 = document.createElement('h1'); h1.textContent = t('credits.title'); box.append(h1);
  for (const k of ['credits.l1', 'credits.l2', 'credits.l3', 'credits.l5', 'credits.l4', 'credits.l6', 'credits.end']) { const p = document.createElement('p'); p.textContent = t(k); box.append(p); }
  box.style.animation = 'none'; void box.offsetWidth; box.style.animation = ''; show('credits'); sound.swell();
}
function closeGate(id, instant) {
  const b = L.gates[id]; if (b && !boxes.includes(b)) boxes.push(b);
  const m = res.movable.door[id]; show_(m ? [m] : []);
  if (!instant) { sound.land(); if (m && !settings.reduce) anims.push({ kind: 'drop', t: 0, dur: 0.45, meshes: [m], from: [m.position.clone()], lift: 3.2, base: 0.05 }); }
}
function startChase(id) { swarm = createSwarm({ spawns: L.mites, group: id, seed: id === 'chase1' ? 3 : 4 }); Object.assign(rust, createRust()); }
async function caught() {
  if (busy) return; busy = true; $('fade').classList.add('on'); sound.land(); await wait(450);
  const spot = L.checkpoints.find((c) => c.id === 'retry_' + story.chase) || L.spawn;
  Object.assign(cat, createCat(spot.x, spot.z, spot.y || 0, spot.heading || 0)); world.cam.yaw = spot.heading || 0; swarm = null; Object.assign(rust, createRust()); uv = createUv();
  handle(story.retry()); dotReset(); world.follow(cat, 0, { snap: true, bounds: L.bounds, boxes });
  $('fade').classList.remove('on'); await wait(350); busy = false;
}
function openDoor(id, instant) {
  for (let i = boxes.length - 1; i >= 0; i--) if (boxes[i].door === id) boxes.splice(i, 1);
  const parts = [res.movable.door[id], ...(res.movable.forId[id] || [])].filter(Boolean);
  if (instant || settings.reduce) { parts.forEach(hide); if (!instant) sound.door(); return; }
  const w = L.gates[id] ? L.gates[id].maxx - L.gates[id].minx : 3, g = parts[0];
  sound.door(); if (g) { P.sparkleBurst(pfx.ps, g.position.x, 1.2, g.position.z, { n: 22, color: P.PALETTE.gold, speed: 2 }); P.confetti(pfx.ps, g.position.x, 1.5, g.position.z, { n: 14 }); }
  anims.push({ kind: 'door', t: 0, dur: 1.0, meshes: parts, from: parts.map((m) => m.position.clone()), lift: 3.9, w: Math.min(w, 5), base: 0.05 });
}

async function toChapter(id) {
  if (busy) return; busy = true; $('fade').classList.add('on'); await wait(400);
  story.chapter = id;
  await loadChapter(id, null); $('fade').classList.remove('on'); await wait(300); busy = false;
}

const LOCKS = { knock: { anim: 'knock', dur: 0.95, min: 0.95 }, scratch: { anim: 'scratch', dur: 1.8, min: 0.9 }, nap: { anim: 'sleep', dur: 2.8, min: 1.6 }, pick: { anim: 'knock', dur: 0.7, min: 0.7 }, wake: { anim: 'rub', dur: 1.3, min: 0.8 }, use: { anim: 'knock', dur: 0.8, min: 0.8 }, door: { anim: 'knock', dur: 0.8, min: 0.8 }, memory: { anim: 'knock', dur: 0.6, min: 0.6 }, valve: { anim: 'knock', dur: 0.9, min: 0.7 }, breaker: { anim: 'knock', dur: 0.9, min: 0.7 }, paint: { anim: 'knock', dur: 1.0, min: 1.0 }, shop: { anim: 'rub', dur: 0.8, min: 0.8 }, task: { anim: 'knock', dur: 0.9, min: 0.8 } };
function doAct(h) {
  if (h.kind === 'talk') { startTalk(h); return; }
  const evs = story.act(h.kind, h.id), spec = LOCKS[h.kind];
  if (['knock', 'scratch', 'pick', 'wake', 'use', 'door', 'memory', 'paint', 'shop', 'valve', 'breaker', 'hatch', 'task'].includes(h.kind)) cat.heading = headingOf(h.x - cat.x, h.z - cat.z);
  if (spec && evs.length) { lock = { ...spec, t: 0, kind: h.kind, hit: h, fired: false }; cat.speed = 0; actor.play(spec.anim, { restart: true, fade: 0.1 }); }
  if (h.kind === 'nap') { sound.lullaby(); sound.purr(2.6); P.hearts(pfx.ps, cat.x, cat.y + 0.5, cat.z, { n: 5 }); P.ring(pfx.ps, cat.x, cat.y + 0.1, cat.z, { n: 14, radius: 1, color: P.PALETTE.pink }); }
  else if (h.kind === 'scratch') { sound.scritch(); P.sparkleBurst(pfx.ps, h.x, 0.6, h.z, { n: 8, size: 0.1, speed: 0.9, color: P.PALETTE.cream }); }
  else if (h.kind === 'shop' || h.kind === 'valve' || h.kind === 'use' || h.kind === 'task') { punch(juPip, 1.06, 0.94); }
  handle(evs, h);
}
function handle(evs, h) {
  for (const e of evs) {
    if (e.type === 'say') speech.say(e.key);
    else if (e.type === 'wake') { dot.awake = true; sound.hello(); punch(juDot, 0.8, 1.3); P.sparkleBurst(pfx.ps, dot.x, dot.y + 0.1, dot.z, { n: 20, color: P.PALETTE.sky, speed: 1.6 }); P.hearts(pfx.ps, dot.x, dot.y + 0.3, dot.z, { n: 3 }); }
    else if (e.type === 'pick') { popAway(res.movable.forId[e.id] || [], h); sound.pickup(); if (h) P.sparkleBurst(pfx.ps, h.x, (h.y || 0) + 0.25, h.z, { n: 16 }); punch(juPip, 0.92, 1.12); }
    else if (e.type === 'powered') { sound.success(); if (h) P.sparkleBurst(pfx.ps, h.x, 1.4, h.z, { n: 18, color: P.PALETTE.peach }); punch(juDot, 1.2, 0.8); }
    else if (e.type === 'memory') { popAway(res.movable.forId[e.id] || [], h); sound.chime(5, 76, 0.1); if (h) { P.sparkleBurst(pfx.ps, h.x, (h.y || 0) + 0.3, h.z, { n: 20, color: P.PALETTE.lilac }); P.notes(pfx.ps, h.x, (h.y || 0) + 0.4, h.z, { n: 3 }); } }
    else if (e.type === 'jukeOn') { show_(res.movable.forId.jukebox_on); sound.success(); if (h) { P.confetti(pfx.ps, h.x, 1.6, h.z); P.notes(pfx.ps, h.x, 1.9, h.z, { n: 4 }); } }
    else if (e.type === 'muralDone') { show_(res.movable.forId.mural_done); sound.success(); if (h) P.confetti(pfx.ps, h.x, 1.5, h.z); }
    else if (e.type === 'collar') { setCollar(actor, story.wardrobe.color()); sound.success(); P.hearts(pfx.ps, cat.x, cat.y + 0.8, cat.z, { n: 5 }); P.sparkleBurst(pfx.ps, cat.x, cat.y + 0.5, cat.z, { n: 14, color: P.PALETTE.pink }); punch(juPip, 0.9, 1.15); }
    else if (e.type === 'favourDone') { sound.success(); P.confetti(pfx.ps, cat.x, cat.y + 0.8, cat.z); save.write(story.snapshot(), null); }
    else if (e.type === 'openDoor') openDoor(e.id);
    else if (e.type === 'heart') {
      const nd = L.npcs.find((n) => n.id === e.id); if (nd) { P.hearts(pfx.ps, nd.x, (nd.y || 0) + 1.8, nd.z, { n: 4 + e.n * 2 }); P.sparkleBurst(pfx.ps, nd.x, (nd.y || 0) + 1.2, nd.z, { n: 10 + e.n * 4, color: P.PALETTE.pink, speed: 1.4 }); }
      sound.success(); note(t('purr.' + e.n).replace('{name}', t('npc.' + e.id + '.name')));
      save.write(story.snapshot(), null); checkAchievements();
    }
    else if (e.type === 'confided') { const nd = L.npcs.find((n) => n.id === e.id); if (nd) P.sparkleBurst(pfx.ps, nd.x, (nd.y || 0) + 1.6, nd.z, { n: 16, color: P.PALETTE.gold, speed: 1.2 }); save.write(story.snapshot(), null); checkAchievements(); }
    else if (e.type === 'taskDone') { paintTask(e.id, true); sound.success(); P.sparkleBurst(pfx.ps, h ? h.x : cat.x, 0.9, h ? h.z : cat.z, { n: 24, color: P.PALETTE.gold, speed: 1.8 }); P.hearts(pfx.ps, cat.x, cat.y + 0.9, cat.z, { n: 4 }); P.notes(pfx.ps, h ? h.x : cat.x, 1.3, h ? h.z : cat.z, { n: 3 }); punch(juPip, 0.92, 1.14); }
    else if (e.type === 'tasksAll') { show_(res.movable.forId.picnic); sound.chime(6, 79, 0.09); P.confetti(pfx.ps, cat.x, cat.y + 1.2, cat.z, { n: 26 }); save.write(story.snapshot(), null); }
    else if (e.type === 'epilogueEnd') endEpilogue(e.chapter);
    else if (e.type === 'knock') lock && (lock.knockId = e.id);
    else if (e.type === 'checkpoint') lock && (lock.checkpoint = { id: h.id, x: cat.x, y: cat.y, z: cat.z, heading: cat.heading });
    else if (e.type === 'breaker') { sound.success(); if (h) P.sparkleBurst(pfx.ps, h.x, 1.3, h.z, { n: 22, color: P.PALETTE.sky }); for (const v of fanView) { v.on.forEach(hide); v.off.forEach((m) => { m.visible = true; }); } }
    else if (e.type === 'finale') startFinale();
    else if (e.type === 'achievement') toast(e.id);
    else if (e.type === 'spotted') note(t('nat.new').replace('{name}', t('nat.' + e.id)), 3200);
    else if (e.type === 'chaseStart') startChase(e.id);
    else if (e.type === 'chaseEnd') { swarm = null; Object.assign(rust, createRust()); }
    else if (e.type === 'closeGate') closeGate(e.id);
    else if (e.type === 'chapter') toChapter(e.to);
  }
}
/** A finished job: the "on_<id>" things appear, the "off_<id>" ones (dry stalks, the cold lamp) go away. */
function paintTask(id, done, instant) {
  const on = res.movable.forId['on_' + id] || [], off = res.movable.forId['off_' + id] || [];
  on.forEach((m) => { m.visible = done; }); off.forEach((m) => { m.visible = !done; });
  if (done && !instant && !settings.reduce) for (const m of on) { m.scale.setScalar(0.01); anims.push({ kind: 'grow', t: 0, dur: 0.7, meshes: [m] }); }
}
/** The last act of the epilogue: a big sleepy cushion pile, a lullaby and a goodnight card. */
async function endEpilogue(chapter = 'cafe') {
  if (busy) return; busy = true;
  if (chapter !== 'cafe') return endMorning();
  sound.lullaby(); sound.purr(3); P.hearts(pfx.ps, cat.x, cat.y + 0.6, cat.z, { n: 8 }); P.ring(pfx.ps, cat.x, cat.y + 0.1, cat.z, { n: 18, radius: 1.2, color: P.PALETTE.pink });
  lock = { anim: 'sleep', dur: 1e9, min: 1e9, t: 0, kind: 'fin', fired: true }; actor.play('sleep', { fade: 0.25 }); cat.speed = 0;
  await wait(settings.reduce ? 1200 : 3200); await book.play('epilogue'); story.dreamed('epilogue'); $('fade').classList.add('on'); await wait(700);
  lock = null; story.bump('dreams'); save.write(story.snapshot(), null); for (const e of story.check()) toast(e.id);
  $('end-title').textContent = t('end.cozy.title'); $('end-text').textContent = t('end.cozy.text');
  paused = true; running = false; busy = false; $('hud').classList.add('hidden'); show('end'); sound.setBed(null); $('fade').classList.remove('on');
}
/** The last act of the quiet mornings: a bench, a sunrise and a good-morning card. */
async function endMorning() {
  sound.chime(6, 79, 0.1); sound.purr(2); P.hearts(pfx.ps, cat.x, cat.y + 0.6, cat.z, { n: 8 }); P.confetti(pfx.ps, cat.x, cat.y + 1.2, cat.z, { n: 26 });
  lock = { anim: 'sit', dur: 1e9, min: 1e9, t: 0, kind: 'fin', fired: true }; actor.play('sit', { fade: 0.25 }); cat.speed = 0;
  await wait(settings.reduce ? 1500 : 4200); $('fade').classList.add('on'); await wait(700);
  lock = null; story.flags.morning = true; save.write(story.snapshot(), null); for (const e of story.check()) toast(e.id);
  $('end-title').textContent = t('end.morning.title'); $('end-text').textContent = t('end.morning.text');
  paused = true; running = false; busy = false; $('hud').classList.add('hidden'); show('end'); sound.setBed(null); $('fade').classList.remove('on');
}
function endLock() {
  const l = lock; lock = null; if (!l) return;
  if (l.checkpoint) save.write(story.snapshot(), l.checkpoint);
  else if (l.kind !== 'nap') save.write(story.snapshot(), null);   // keep progress flags fresh without moving the checkpoint
  if (l.kind === 'nap') napDream();
}
/** The first nap in a chapter brings a dream: a picture-book scene borrowed from an old story (see dreams.js). */
async function napDream() {
  const id = dreamForNap(story.chapter); if (!id || story.dreams.has(id) || busy || !book) return;
  busy = true; sound.purrLoop(false); await book.play(id); story.dreamed(id); save.write(story.snapshot(), null); busy = false; checkAchievements();
}

const breaker = createBreaks();
function frame(now) {
  if (paused) { breaker.resume(); return; }
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (settings.breaks && !busy && breaker.tick(now)) { note(t('break.msg'), 7000); sound.lullaby(); } else if (!settings.breaks) breaker.reset();
  const inp = input.read();
  if (inp.pause) { pause(true); return; }
  let sx = inp.sx, sy = inp.sy, jump = inp.jump;
  if (busy || journalOpen || photo) { sx = sy = 0; jump = false; }
  if (dlg) {
    dlg.t += dt; sx = sy = 0; jump = false;
    if (inp.act) { advance(); inp.act = false; }                      // the press that ends a dialogue must not start the next action
    else if (Math.hypot(inp.sx, inp.sy) > 0.6 && dlg.t > 0.5) dlg = null;
  }
  if (lock) {
    lock.t += dt;
    if (!lock.fired && lock.kind === 'knock' && lock.t > 0.35 && lock.knockId) { lock.fired = true; const m = res.movable.knock[lock.knockId], o = L.knocks.find((k) => k.id === lock.knockId); if (m && o) { sims.push({ k: knockObject(o, dirOf(cat.heading)), m, sq: createJuice(), id: lock.knockId }); sound.jump(); P.sparkleBurst(pfx.ps, o.x, o.y + 0.2, o.z, { n: 5, size: 0.1, speed: 0.8, color: P.PALETTE.cream }); } }
    if (lock.t >= lock.dur || (lock.t > lock.min && Math.hypot(sx, sy) > 0.3)) endLock(); else { sx = sy = 0; jump = false; }
  }
  // purring: hold the button (or R) and Pip sits still and purrs; a Tinker close by grows fond of it
  const near = nearestFriend(cat, L.npcs), purring = !!inp.purr && canPurr(cat, { locked: !!lock, busy: busy || journalOpen || !!fin, talking: !!dlg });
  if (purring) { sx = sy = 0; jump = false; }
  const settled = purring && cat.speed < 0.4;
  const [mx, mz] = camRelative(sx, sy, world.cam.yaw);
  const events = step(cat, { mx, mz, jump }, dt, WORLD);
  meowCd -= dt;
  {
    const pev = purr.step(dt, settled, settled ? near : null, story), rest = [];
    for (const e of pev) {
      if (e.type === 'pulse') { P.hearts(pfx.ps, cat.x, cat.y + 0.85, cat.z, { n: 1, size: 0.12 }); const nd = e.near && L.npcs.find((n) => n.id === e.near); if (nd) P.hearts(pfx.ps, nd.x, (nd.y || 0) + 1.7, nd.z, { n: 1, size: 0.12 }); }
      else rest.push(e);
    }
    if (rest.length) handle(rest, null);
    sound.purrLoop(settled, near ? 1 : 0); $('btn-purr').classList.toggle('on', settled);
  }
  if (inp.meow && meowCd <= 0 && cat.grounded && !cat.jump && !lock && !busy && !dlg) { meowCd = 0.6; idleT = 0; actor.play('meow', { restart: true, fade: 0.1 }); sound.meow(); cat.meowT = 0.9; meowStartle(); story.bump('meows'); punch(juPip, 0.94, 1.12); P.hearts(pfx.ps, cat.x, cat.y + 0.8, cat.z, { n: 2 }); P.notes(pfx.ps, cat.x, cat.y + 0.7, cat.z, { n: 1 }); }
  for (const e of events) {
    if (e === 'jump') { sound.jump(); punch(juPip, 0.88, 1.2); P.dustPuff(pfx.ps, cat.x, pawY(), cat.z, { n: 3, size: 0.16 }); }
    else if (e === 'hop') { sound.jump(); punch(juPip, 0.9, 1.16); P.sparkleBurst(pfx.ps, cat.x, cat.y + 0.1, cat.z, { n: 4, size: 0.1, speed: 0.7, color: P.PALETTE.cream }); }
    else if (e === 'land') { sound.land(); punch(juPip, 1.22, 0.78); P.dustPuff(pfx.ps, cat.x, pawY(), cat.z, { n: 6 }); }
  }
  if (cat.meowT > 0) { cat.meowT -= dt; if (cat.speed > 0.3 || cat.jump) cat.meowT = 0; }
  // a quiet cat looks around now and then
  if (cat.anim === 'idle' && !settled && !lock && !dlg && !busy && !(cat.meowT > 0)) { idleT += dt; if (idleT > 7 + (cat.x * 7 % 3)) { idleT = 0; actor.play('idle_look', { restart: true, fade: 0.25 }); cat.meowT = 3; } } else if (cat.anim !== 'idle') idleT = 0;
  if (!lock && !(cat.meowT > 0)) {
    const a = settled ? 'sit' : cat.anim, sp = a === 'walk' ? Math.max(0.6, cat.speed / 1.15) : a === 'trot' ? Math.max(0.7, cat.speed / 3) : 1;
    actor.play(a, { speed: sp, restart: a === 'jump_up' || a === 'land', fade: a === 'jump_up' ? 0.08 : 0.18 });
  }
  if (cat.grounded && cat.speed > 0.5) { stepT -= dt; if (stepT <= 0) { sound.step(); stepT = cat.speed > 2 ? 0.17 : 0.34; if (cat.speed > 2) P.dustPuff(pfx.ps, cat.x, pawY(), cat.z, { n: 1, size: 0.12, spread: 0.25 }); } }
  actor.root.position.set(cat.x, cat.y, cat.z); actor.root.rotation.y = cat.heading; stepJuice(juPip, dt); applyJuice(juPip, actor.root); actor.update(dt);

  if (critters) {                                                                                  // animal friends
    for (const b of cr.birds) stepBird(b, cat, dt); for (const f of cr.frogs) stepFrog(f, cat, dt);
    if (cr.kitten) {
      const ev = stepKitten(cr.kitten, cat, dt, purring && !busy);
      if (ev === 'near') note(t('kitten.hint'), 4200);
      else if (ev === 'joined') { story.flags.kitten = true; save.write(story.snapshot(), null); sound.success(); P.hearts(pfx.ps, cr.kitten.x, cr.kitten.y + 0.5, cr.kitten.z, { n: 8 }); note(t('kitten.joined'), 4200); }
    }
    critters.update(dt, { clock, show: { birds: weather.rain < 0.3, frogs: true } });
  }
  // the Undercroft: Dot's UV burst, the swarms and the rust meter
  clock += dt;
  if (L.mites.length) {
    stepUv(uv, dt);
    if (inp.uv && !busy && !journalOpen && fireUv(uv, cat)) { sound.zap(); story.bump('uvs'); }
    if (!journalOpen) {
      const env = { boxes, bounds: L.bounds, lamps: L.uvlamps, lane: L.lane, uv }; let cts = 0, nearest = 99;
      if (hall) stepSwarm(hall, cat, dt, env);
      if (swarm && !busy) { const r = stepSwarm(swarm, cat, dt, env); cts = r.contacts; nearest = r.nearest; }
      stepRust(rust, dt, busy || settings.relax ? 0 : cts, lit(L.uvlamps, cat.x, cat.z));
      skT -= dt; if (skT <= 0) { sound.skitter(nearest); skT = 0.14; }
      if (rust.caught && !busy) caught();
    }
    mitesView.update({ mode: 'hunt', mites: [...(hall ? hall.mites : []), ...(swarm && swarm.mode !== 'off' ? swarm.mites : [])].slice(0, QUALITY[curQ].mites) }, clock);
    world.setUv(Math.min(1, uv.active), uv.x, 0, uv.z); $('rust').style.opacity = String(Math.min(0.95, rust.v * 1.1)); const rp = $('rust-pct'); rp.classList.toggle('hidden', rust.v < 0.04); if (rust.v >= 0.04) rp.textContent = `⚠ ${t('hud.rust')} ${Math.round(Math.min(1, rust.v) * 100)}%`;
    const ub = $('btn-uv'); ub.style.setProperty('--p', String(uvCharge(uv))); ub.classList.toggle('ready', uv.cd <= 0);
  }
  // the Vent Tower: fans, gusts and the whirr
  if (fanView.length && !fin) {
    fanT += dt; gustCool = Math.max(0, gustCool - dt); const off = !!story.flags.breaker; let near = 99, nearSp = 0;
    for (const v of fanView) {
      const sp = fanSpeed(v.f, fanT, off), blink = fanWarn(v.f, fanT, off) > 0 && Math.floor(fanT * 8) % 2 === 0, pink = fanOn(v.f, fanT, off) || blink;
      v.angle += sp * dt; for (const m of v.blades) m.rotation[v.f.axis] = v.angle; v.on.forEach((m) => { m.visible = pink; }); v.off.forEach((m) => { m.visible = !pink; });
      if (sp > 0) { const d = Math.hypot(cat.x - v.f.x, cat.z - v.f.z, (cat.y - v.f.y) * 0.5); if (d < near) { near = d; nearSp = sp; } }
      if (!busy && !gustCool && fanHit(v.f, cat, fanT, off)) { gust(v.f); break; }
    }
    sound.whirr(near < 99 ? 1 - Math.min(1, near / 14) : 0, nearSp);
    let wn = false; for (const v of fanView) if (!off && fanWarn(v.f, fanT, off) > 0 && Math.hypot(cat.x - v.f.x, cat.z - v.f.z) < 7) wn = true;
    const w = $('warn'); w.classList.toggle('hidden', !wn); if (wn) w.textContent = `⚠ ${t('hud.fan')}`;
  }
  if (fin) {
    let r = fin.cut.update(dt); if (fin.skipReq || inp.act || inp.jump) r = fin.cut.skip();
    for (const id of r.fired) finaleEvent(id);
    if (fin && r.cam) world.setShot(r.cam);
  }
  for (const k of ['hatch', 'sky', 'beam']) { const to = fx[k + 'To'], sp = k === 'hatch' ? 0.35 : k === 'sky' ? 0.25 : 0.5; fx[k] += Math.sign(to - fx[k]) * Math.min(Math.abs(to - fx[k]), sp * dt); }
  if (L.focus.hatch) applyHatch();
  for (const n of finNpcs) { n.k = Math.min(1, n.k + dt * 1.2); n.actor.root.scale.setScalar(Math.max(0.01, n.k)); n.actor.update(dt); }
  achT -= dt; if (achT <= 0) { achT = 0.7; checkAchievements(); }
  // things to do: the context button, triggers, knocked objects
  hit = lock || busy || dlg ? null : findInteraction(cat, L, { knocked: story.knocked, picked: story.picked, memories: new Set(story.journal.found) }, story.allowed, lastHit && lastHit.id);
  const act = $('btn-act'); act.classList.toggle('hidden', !hit && !dlg);
  markT -= dt; twT -= dt;
  if (hit && markT <= 0) { markT = 0.17; const up = hit.kind === 'talk' ? 2.05 : hit.kind === 'nap' ? 0.55 : hit.kind === 'knock' || hit.kind === 'pick' ? 0.55 : 1.1; P.marker(pfx.ps, hit.x, (hit.y || 0) + up, hit.z); }
  if (hit && (!lastHit || lastHit.id !== hit.id)) punch(juPip, 1.04, 0.96);
  lastHit = hit;
  if (twT <= 0 && !busy) { twT = 0.35; const spots = [...L.pickups.filter((q) => !story.picked.has(q.id)), ...L.knocks.filter((q) => !story.knocked.has(q.id)), ...L.memories.filter((q) => !story.journal.found.includes(q.id)), ...L.interacts]; const near = spots.filter((q) => Math.hypot(q.x - cat.x, q.z - cat.z) < 6 && Math.abs(q.y - cat.y) < 3); if (near.length) { const q = near[Math.floor(Math.random() * near.length)]; P.twinkle(pfx.ps, q.x, q.y || 0, q.z, q.id && L.memories.includes(q) ? P.PALETTE.lilac : P.PALETTE.gold); } }
  P.ambient(pfx.ps, mood, cat.x, cat.y, cat.z, dt, curQ === 'bare' ? 0.2 : curQ === 'low' ? 0.4 : curQ === 'medium' ? 0.75 : 1);
  { const sn = resolveSeason(settings.season); if (sn && !INDOOR[story.chapter] && !fin) P.seasonal(pfx.ps, LOOKS[sn].kind, cat.x, cat.y, cat.z, dt, (curQ === 'bare' ? 0.2 : curQ === 'low' ? 0.4 : curQ === 'medium' ? 0.75 : 1) * (weather.rain > 0.3 && sn === 'winter' ? 0.5 : 1), sn === 'winter' && festive()); }
  if (dlg) $('act-label').textContent = t('ctx.next');
  else if (hit) { const key = hit.kind === 'task' ? hit.kind + hit.id : hit.kind; $('act-label').textContent = hit.kind === 'task' ? t('task.' + hit.id + '.label') : t('ctx.' + hit.kind); if (key !== lastIco) { lastIco = key; $('act-ico').innerHTML = icon(hit.kind === 'task' ? hit.id : hit.kind === 'dream' ? 'nap' : hit.kind); } if (inp.act) doAct(hit); }
  trigCool -= dt;
  if (!busy && trigCool <= 0) for (const tr of L.triggers) if (inTrigger(tr, cat.x, cat.z)) { const ev = story.trigger(tr.id); if (ev.length) { trigCool = 1.5; handle(ev, tr); } break; }
  for (let i = sims.length - 1; i >= 0; i--) { const s = sims[i]; stepKnock(s.k, dt, boxes); s.m.position.set(s.k.x, s.k.y, s.k.z); s.m.rotation.x += s.k.done ? 0 : dt * 6; if (s.k.hit) { s.k.hit = false; (s.id || '').startsWith('pot') ? sound.clink() : sound.tock(); punch(s.sq, 1.35, 0.65); P.dustPuff(pfx.ps, s.k.x, s.k.y - 0.15, s.k.z, { n: 4, size: 0.18 }); P.sparkleBurst(pfx.ps, s.k.x, s.k.y, s.k.z, { n: 4, size: 0.1, speed: 0.9 }); } stepJuice(s.sq, dt); applyJuice(s.sq, s.m); if (s.k.done) { s.m.rotation.x = Math.PI / 2; s.m.scale.set(1, 1, 1); sims.splice(i, 1); } }

  // Dot
  if (dot.awake) updateDot(dot, cat, dt); else dot.t += dt;
  const dr = dotActor.root; dr.position.set(dot.x, dot.y + (dot.awake ? 0 : Math.sin(dot.t * 1.5) * 0.01), dot.z); dr.rotation.y = dot.awake ? cat.heading : 0.3;
  const rl = dr.getObjectByName('RotorL'), rr = dr.getObjectByName('RotorR'); if (rl && dot.awake) { rl.rotation.y += dt * 30; rr.rotation.y -= dt * 30; }
  const eye = dr.getObjectByName('Eye'); if (eye) eye.material.emissiveIntensity = dot.awake ? 0.8 + (speech.current ? 0.3 * Math.sin(dot.t * 18) : 0) : 0.08;
  blinkT -= dt; if (eye) eye.scale.y = dot.awake ? (blinkT < 0.12 && blinkT > 0 ? 0.12 : 1) : 0.2; if (blinkT < -0.0) blinkT = 2.4 + Math.random() * 3;
  stepJuice(juDot, dt); applyJuice(juDot, dr);
  if (dot.awake && Math.hypot(dot.vx, dot.vy, dot.vz) > 0.4 && Math.random() < dt * 14) P.emit(pfx.ps, { x: dot.x + (Math.random() - 0.5) * 0.12, y: dot.y - 0.06, z: dot.z + (Math.random() - 0.5) * 0.12, vy: -0.1, life: 0.7, size: 0.07, size1: 0.01, color: P.PALETTE.sky, a0: 0.8, a1: 0, shape: P.SHAPE.star });
  world.setTorch(torchOn(dot, L), dot.x, dot.y - 0.05, dot.z - 0.4);
  updateNpcs(dt); paintBag();
  const bub = $('bubble');
  if (dlg) {
    const line = dlg.lines[dlg.i], bt = $('bubble-text'); bub.classList.remove('hidden');
    bt.textContent = ''; const nm = document.createElement('b'); nm.textContent = t(`npc.${dlg.npc}.name`); bt.append(nm);
    if (dlg.t < 0.5) { const g = document.createElement('span'); g.className = 'glyph'; g.textContent = glyphs(dlg.npc, dlg.i); bt.append(g); } else bt.append(t(line));
  } else {
    speech.update(dt); const cur = speech.current; bub.classList.toggle('hidden', !cur); if (cur) $('bubble-text').textContent = t(cur);
  }
  $('hint').textContent = t(story.hint());

  world.follow(cat, dt, { lookX: inp.lookX, lookY: inp.lookY, sens: settings.sens, invert: settings.invert, bounds: L.bounds, boxes });
  const offer = offerJump(cat, boxes), j = $('btn-jump'); prompt = offer;
  j.classList.toggle('ready', !!offer); j.setAttribute('aria-disabled', String(!offer));
  if (settings.quality === 'auto') { const nq = gov.frame(dt, curQ); if (nq) { curQ = nq; world.setQuality(nq); } }
  { const gc = groundAt(boxes, cat.x, cat.z, 0.05, cat.y + 0.3), gd = groundAt(boxes, dot.x, dot.z, 0.05, dot.y);
    world.setBlob(0, cat.x, gc, cat.z, 0.75 - Math.min(0.3, (cat.y - gc) * 0.25), fin ? 0 : 1);
    world.setBlob(1, dot.x, gd, dot.z, 0.34, dotActor.root.visible ? Math.max(0, 0.75 - (dot.y - gd) * 0.3) : 0); }
  // time of day and weather
  {
    const ind = INDOOR[story.chapter] || null;
    if (fin) { world.setGrade(null); world.setRain(0, dt, 0, 0, 0); sound.rainLoop(0); $('rainbow').style.opacity = '0'; }
    else {
      const f = weather.step(dt, { tod: settings.tod, wx: settings.wx }, ind); skyNow = { night: f.grade.night, rainbow: f.rainbow };
      if (f.thunder) { thunderIn = 0.9 + Math.random() * 1.4; if (!settings.reduce) flashV = 1; }
      if (thunderIn > 0) { thunderIn -= dt; if (thunderIn <= 0) sound.thunder(); }
      flashV = Math.max(0, flashV - dt * 2.6);
      world.setGrade(seasonGrade(f.grade, resolveSeason(settings.season), ind), Math.max(0, flashV - 0.35) * 0.45 + (flashV > 0.9 ? 0.2 : 0)); world.setRain(f.rain, dt, cat.x, cat.y, cat.z);
      sound.rainLoop(f.heard > 0.03 ? f.heard : 0, ind === 'muffled'); sound.setSkyMood(f.grade.night, f.heard);
      const bow = $('rainbow'); bow.style.opacity = String(f.rainbow * 0.5); if (f.rainbow > 0.01) bow.style.transform = `translateX(calc(-50% + ${Math.round(Math.sin(world.cam.yaw) * 90)}px))`;
      const rainNow = f.heard > 0.2, bowNow = f.rainbow > 0.3;
      if (rainNow !== wxWas.rain) { if (rainNow) note(t('wx.start')); else note(t('wx.stop')); wxWas.rain = rainNow; }
      if (bowNow && !wxWas.bow) note(t('wx.bow'), 3200); wxWas.bow = bowNow;
    }
  }
  if (!fin) P.breath(pfx.ps, res.steam, res.drips, cat.x, cat.z, dt, settings.reduce);
  runAnims(dt); pfx.update(dt, world.camera);
  world.animate(dt, settings.reduce); world.render();
  if (dev) { fpsAcc += dt; fpsN++; if (fpsAcc > 0.5) { const i = world.info(); $('dev').textContent = `${Math.round(fpsN / fpsAcc)} ${t('dev.fps')} · ${i.calls} ${t('dev.calls')} · ${(i.tris / 1000).toFixed(1)}k ${t('dev.tris')} · ${i.quality}`; fpsAcc = fpsN = 0; } }
  requestAnimationFrame(frame);
}
boot();
