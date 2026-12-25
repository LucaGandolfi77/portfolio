import en from './i18n/en.js';
import it from './i18n/it.js';
import { createI18n } from '../../_kit/i18n.js';
import { registerSW } from '../../_kit/pwa.js';
import { load, store } from '../../_kit/storage.js';
import { CREW, crewById, ULTS } from './data/crew.js';
import { ISLANDS } from './data/islands.js';
import { WEAPONS, RELICS, FILLERS } from './data/gear.js';
import { createRun, step, chooseCard, runSummary, STEP, FX } from './sim/run.js';
import { botInput, botPick } from './sim/bot.js';
import { createInput } from './ui/input.js';
import { createJuice } from './ui/juice.js';
import { createGovernor, chooseProfile } from './render/quality.js';
import { createCoach } from './game/coach.js';
import { fillCoach, hideCoach, renderHelp } from './ui/coach.js';
import { unlock, setVolumes, suspend, play, music } from './audio/sound.js';
import { CREW_COST, ACHIEVEMENTS } from './data/meta.js';
import { ABILITIES, UNLOCK } from './data/abilities.js';
import { abilityState } from './sim/abilities.js';
import { DEFAULT_SAVE, migrate, bonuses, unlockCrew, applyRun, applyWar, checkAchievements } from './meta/save.js';
import STORY_TEXT from './story/text.js';
import { renderShipyard, renderBestiary, renderTrophies } from './ui/harbor.js';

const i18n = createI18n({ en, it });
const t = (k, v) => i18n.t(k, v);
const $ = id => document.getElementById(id);
const SAVE = 'stormtide.v1';
let save = migrate(load(SAVE, {}));
const params = new URLSearchParams(location.search);
const DEMO = params.has('demo');
if (DEMO && params.get('crew')) save.crew = params.get('crew');
if (DEMO && params.get('island')) save.island = params.get('island');
if (!ISLANDS[save.island]) save.island = 'shoals';
if (DEMO && ['war', 'story'].includes(params.get('mode'))) save.mode = params.get('mode');
const persist = () => { if (!DEMO) store(SAVE, save); };
/* the crew card being looked at: it may still be locked, the saved captain never is */
let peek = save.crew, tab = 'sail', resetArmed = false;

const juice = createJuice($('fxc'), $('flash'), () => save.settings);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reducedMotion && !save.runs) save.settings.shake = false;
setVolumes(save.settings.sfx, save.settings.music);
/* browsers only allow sound after the first gesture */
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { unlock(); if (mode === 'attract' || mode === 'menu') music('harbor'); }, { capture: true });
function applySettings() {
  setVolumes(save.settings.sfx, save.settings.music);
  view?.setShake(save.settings.shake);
}
const warring = () => mode.startsWith('war');
const telling = () => mode.startsWith('story');

/* ---------- quality ---------- */
const coarse = matchMedia('(pointer: coarse)').matches;
const dpr = window.devicePixelRatio || 1;
const quality = chooseProfile({
  coarse, width: innerWidth, height: innerHeight, dpr,
  memory: navigator.deviceMemory, cores: navigator.hardwareConcurrency,
});
const baseMaxEnemies = quality.maxEnemies;

let tale = null, storyArmed = false, war = null, view = null, run = null, mode = 'menu', last = 0, acc = 0, time = 0, hintT = 0;
const input = createInput($('zone'), $('stick'), $('knob'));
const coach = createCoach(save.coach);
let coachTip = null;

async function ensureView() {
  if (view) return view;
  const { createScene } = await import('./render/scene.js');
  view = createScene($('view'), quality);
  view.setShake(save.settings.shake);
  resize();
  return view;
}

const governor = createGovernor(quality.pixelRatio);
function resize() {
  juice.resize(innerWidth, innerHeight);
  if (warring()) war.resize();
  if (telling()) tale.resize();
  if (!view) return;
  view.resize(innerWidth, innerHeight, run);
}
addEventListener('resize', resize);

/* ---------- ability buttons ---------- */
function abilityIcon(id, img) {
  import('./render/portraits.js').then(m => m.abilityPortrait(id)).then(url => { if (url) img.src = url; }).catch(err => console.warn('icon', err.message));
}
let abilityKey = '';
function buildAbilityBar() {
  abilityKey = '';
  $('abilities').replaceChildren(...run.abilities.map((a, i) => {
    const b = document.createElement('button'), img = document.createElement('img');
    b.type = 'button';
    b.className = 'ability';
    img.alt = '';
    abilityIcon(a.def.id, img);
    b.append(img, document.createElement('i'), document.createElement('b'), document.createElement('small'));
    /* react on touch down, so a second thumb works while the first one steers */
    b.addEventListener('pointerdown', ev => { ev.preventDefault(); input.queueCast(i); });
    b.addEventListener('click', ev => { if (ev.detail === 0) input.queueCast(i); });
    return b;
  }));
}
function updateAbilityBar() {
  if (!run) return;
  const pct = v => Math.round(Math.max(0, Math.min(1, v)) * 100);
  const key = `${pct(run.mana / run.maxMana)}|` + run.abilities.map((a, i) => {
    const total = Math.max(0.01, a.def.cd * run.stats.cooldown);
    return `${abilityState(run, i)}:${pct(a.cd / total)}`;
  }).join(',');
  if (key === abilityKey) return;
  abilityKey = key;
  $('manabar').firstElementChild.style.width = `${(run.mana / run.maxMana) * 100}%`;
  [...$('abilities').children].forEach((b, i) => {
    const a = run.abilities[i], state = abilityState(run, i);
    const total = a.def.cd * run.stats.cooldown;
    b.dataset.state = state;
    const label = t(`abilities.${a.def.id}.name`);
    if (b.getAttribute('aria-label') !== label) b.setAttribute('aria-label', label);
    b.children[1].style.setProperty('--cd', state === 'cooldown' ? (a.cd / total).toFixed(3) : '0');
    const mid = state === 'locked' ? `🔒${a.unlock}` : state === 'cooldown' ? String(Math.ceil(a.cd)) : '';
    if (b.children[2].textContent !== mid) b.children[2].textContent = mid;
    const cost = String(a.def.mana);
    if (b.children[3].textContent !== cost) b.children[3].textContent = cost;
  });
}

/* First-run tips: a compact non-modal card, gated by what is happening in the run. */
function syncCoach() {
  const el = $('coach');
  if (!el) return;
  if (!run || (mode !== 'play' && mode !== 'levelup')) {
    if (coachTip !== null) { hideCoach(el); coachTip = null; }
    return;
  }
  const id = coach.poll({
    offer: !!run.offer,
    level: run.player.level,
    ultReady: run.player.ult >= run.player.ultMax,
    bossSpawned: run.bossSpawned,
  });
  if (id === coachTip) return;
  coachTip = id;
  if (!id) { hideCoach(el); return; }
  const finishTip = () => {
    save.coach = coach.snapshot();
    persist();
    syncCoach();
  };
  fillCoach(el, id, t, () => { coach.dismiss(); finishTip(); }, () => { coach.skipAll(); finishTip(); });
}

function openHelp(on) {
  if (on) {
    renderHelp($('help-body'), t);
    i18n.apply($('help'));
    $('help').hidden = false;
    $('help-close').focus({ preventScroll: true });
  } else {
    $('help').hidden = true;
    $('helpbtn')?.focus({ preventScroll: true });
  }
}

/* ---------- menu ---------- */
function fmt(sec) { const s = Math.floor(sec); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

const words = () => STORY_TEXT[i18n.getLang()] || STORY_TEXT.en;

function renderStory() {
  const w = words(), p = save.story;
  $('story-title').textContent = w.title;
  $('story-about').textContent = w.about;
  $('story-state').textContent = !p ? '' : p.done ? `★ ${w.done}` : `${w.chapter.replace('{n}', p.chapter)} · ${w.chapters[p.chapter - 1]}`;
  $('story-reset').hidden = !p;
  $('story-reset').textContent = storyArmed ? w.restartAsk : w.restart;
  $('film-skip').textContent = w.skip;
  $('film-next').textContent = $('dialog-next').textContent = w.next;
  $('map-close').textContent = w.close;
}

function renderMenu() {
  i18n.apply();
  $('lang').textContent = i18n.getLang() === 'it' ? 'English' : 'Italiano';
  $('purse').textContent = t('doubloons', { n: save.doubloons });
  for (const b of $('tabs').children) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
  for (const n of ['sail', 'ship', 'beasts', 'trophies']) $(`tab-${n}`).hidden = n !== tab;
  if (tab === 'ship') renderShipyard($('tab-ship'), save, t, () => { persist(); renderMenu(); });
  if (tab === 'beasts') renderBestiary($('beasts'), save, t);
  $('settings').replaceChildren(...Object.keys(save.settings).map(k => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.key = k;
    b.setAttribute('aria-pressed', String(save.settings[k]));
    b.textContent = t(`settings.${k}`);
    b.onclick = () => { save.settings[k] = !save.settings[k]; persist(); applySettings(); renderMenu(); };
    return b;
  }));
  $('pause-settings').replaceChildren(...[...$('settings').children].map(src => {
    const b = src.cloneNode(true);
    b.onclick = () => { src.onclick(); };
    return b;
  }));
  if (tab === 'trophies') {
    renderTrophies($('trophies'), save, t);
    $('reset').textContent = t(resetArmed ? 'resetAsk' : 'reset');
  }
  const aboard = id => save.unlocked.includes(id);
  $('crew').replaceChildren(...CREW.map(c => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = aboard(c.id) ? '' : 'locked';
    b.setAttribute('aria-pressed', String(peek === c.id));
    b.innerHTML = `<span class="ico">${c.icon}</span><b>${c.name}</b><small>${aboard(c.id) ? c.title : `🔒 ${CREW_COST[c.id]} 🪙`}</small>`;
    b.onclick = () => {
      peek = c.id;
      if (aboard(c.id)) { save.crew = c.id; persist(); if (mode === 'attract') attract(); }
      renderMenu();
    };
    return b;
  }));
  const c = crewById(peek);
  const ult = t(`ults.${c.ult}.name`);
  $('crew-info').innerHTML = `<p><b>${c.name} “${c.title}”</b>${aboard(c.id) ? '' : ` · ${t('locked')}`}</p>
    <p>${WEAPONS[c.weapon] ? `${WEAPONS[c.weapon].icon} ${t(`weapons.${c.weapon}.name`)} · ` : ''}${t(`passives.${c.passive}`)}</p>
    ${ULTS[c.ult] ? `<p>✨ ${ult}: ${t(`ults.${c.ult}.desc`)}</p>` : ''}`;
  $('crew-info').append(...ABILITIES[c.id].map((a, i) => {
    const row = document.createElement('div'), img = document.createElement('img'), text = document.createElement('span'), name = document.createElement('b');
    row.className = 'skill';
    img.alt = '';
    abilityIcon(a.id, img);
    name.textContent = t(`abilities.${a.id}.name`);
    text.append(name, ` · ${t('abilityAt', { n: UNLOCK[i] })} · ${a.mana} ${t('mana')} · ${a.cd}s`, document.createElement('br'), t(`abilities.${a.id}.desc`));
    row.append(img, text);
    return row;
  }));
  if (!aboard(c.id)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 'unlock';
    b.textContent = t('unlock', { n: CREW_COST[c.id] });
    b.disabled = save.doubloons < CREW_COST[c.id];
    b.onclick = () => {
      if (!unlockCrew(save, c.id)) return;
      save.crew = c.id;
      checkAchievements(save);
      persist();
      if (mode === 'attract') attract();
      renderMenu();
    };
    $('crew-info').append(b);
  }
  $('islands').replaceChildren(...Object.values(ISLANDS).map(isl => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = isl.ready ? '' : 'locked';
    b.setAttribute('aria-pressed', String(save.island === isl.id));
    const detail = isl.ready ? `${t(`bosses.${isl.boss}`)} · ${t('threat', { n: isl.threat })}` : t('soon');
    b.innerHTML = `<span class="ico">${isl.icon}</span><b>${t(`islands.${isl.id}`)}</b><small>${detail}</small>`;
    b.dataset.threat = String(isl.threat ?? 0);
    b.onclick = () => { if (isl.ready) { save.island = isl.id; persist(); renderMenu(); if (mode === 'attract') attract(); } };
    return b;
  }));
  const choices = (el, list, current, set) => el.replaceChildren(...list.map(([value, label]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.value = value;
    b.setAttribute('aria-pressed', String(current === value));
    b.textContent = label;
    b.onclick = () => { set(value); persist(); renderMenu(); };
    return b;
  }));
  choices($('modes'), [['voyage', `🌊 ${t('war.survivors')}`], ['war', `🏰 ${t('war.title')}`], ['story', `📖 ${words().mode}`]], save.mode, v => { save.mode = v; storyArmed = false; });
  choices($('difficulty'), ['easy', 'normal', 'hard'].map(d => [d, t(`war.difficulty.${d}`)]), save.difficulty, v => { save.difficulty = v; });
  const isWar = save.mode === 'war', isStory = save.mode === 'story';
  $('voyage-block').hidden = isWar;
  $('war-block').hidden = !isWar;
  $('story-block').hidden = !isStory;
  $('crew-section').hidden = $('island-section').hidden = isStory;
  renderStory();
  $('voyage').replaceChildren(...[[300, 'quick'], [600, 'full']].map(([sec, key]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-pressed', String(save.voyage === sec));
    b.textContent = t(key);
    b.onclick = () => { save.voyage = sec; persist(); renderMenu(); };
    return b;
  }));
  $('play').disabled = !(DEMO || isStory || aboard(peek));
  $('play').textContent = isStory ? (save.story ? words().resume : words().newGame) : t('play');
  $('best').textContent = isWar ? t('war.record', { w: save.warWins, n: save.warRuns })
    : save.runs ? t('best', { t: fmt(save.bestTime), k: save.bestKills }) : t('noBest');
}
$('lang').onclick = () => { i18n.setLang(i18n.getLang() === 'it' ? 'en' : 'it'); renderMenu(); };
$('helpbtn').onclick = () => openHelp(true);
$('help-close').onclick = () => openHelp(false);
$('guidebtn').onclick = () => {
  coach.reset();
  save.coach = [];
  persist();
  renderMenu();
  $('best').textContent = t('guideReset');
};
$('play').onclick = () => start();
for (const b of $('tabs').children) b.onclick = () => { tab = b.dataset.tab; resetArmed = false; $('menu').scrollTop = 0; renderMenu(); };
$('reset').onclick = () => {
  if (resetArmed) { save = migrate(DEFAULT_SAVE); peek = save.crew; persist(); attract(); }
  resetArmed = !resetArmed;
  renderMenu();
};

/* ---------- run ---------- */
function hudFor(isWar) {
  const isStory = isWar === 'story';
  $('hud').classList.toggle('war', isWar === true);
  $('hud').classList.toggle('story', isStory);
  $('warbar').hidden = $('moba-view').hidden = isWar !== true;
  $('story-view').hidden = $('mapbtn').hidden = $('goal').hidden = !isStory;
  $('shopbtn').hidden = !isWar;
  $('view').hidden = !!isWar;
  if (!isStory) $('talkbtn').hidden = true;
  if (!isWar) { delete $('ult').dataset.label; delete $('ult').dataset.state; $('ult').setAttribute('aria-label', 'Ultimate'); }
}

async function startWar() {
  hideCoach($('coach'));
  coachTip = null;
  coach.clear();
  if (!war) {
    const { createWar } = await import('./moba/game.js');
    war = createWar({ $, t, input, quality, settings: () => save.settings, sound: play, music, abilityIcon, onOver: finishWar });
  }
  hudFor(true);
  juice.clear();
  unlock();
  music(save.island);
  for (const id of ['menu', 'end', 'pause', 'levelup']) $(id).hidden = true;
  $('banner').hidden = $('bossbar').hidden = true;
  $('hud').hidden = $('zone').hidden = false;
  $('hint').style.opacity = 1;
  hintT = 6;
  input.reset();
  mode = 'war';
  war.start({ crew: crewById(save.crew), difficulty: save.difficulty, island: save.island, auto: DEMO });
}

function finishWar() {
  mode = 'warend';
  const s = war.summary();
  const earned = DEMO ? [] : applyWar(save, s);
  persist();
  play(s.won ? 'win' : 'lose');
  music('harbor');
  war.openShop(false);
  war.frame(0, time, false);
  juice.clear();
  $('hud').hidden = $('zone').hidden = true;
  showEnd(t(s.won ? 'war.victory' : 'war.defeat'), [[t('sTime'), fmt(s.t)], [t('war.kda'), `${s.kills}/${s.deaths}/${s.assists}`], [t('sLevel'), s.level], [t('sReward'), `+${s.reward}`]], earned);
  $('end-gear').replaceChildren(...war.items().map(([i, n]) => {
    const el = document.createElement('span');
    el.textContent = `${i} ${n}`;
    return el;
  }));
}

function showEnd(title, rows, earned) {
  $('end-trophies').replaceChildren(...earned.map(id => {
    const a = ACHIEVEMENTS.find(x => x.id === id);
    const p = document.createElement('p');
    p.textContent = `${a.icon} ${t('newAchievement', { name: t(`achievements.${id}.name`), n: a.reward })}`;
    return p;
  }));
  $('end-title').textContent = title;
  $('end-stats').replaceChildren(...rows.flatMap(([k, v]) => {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = k; dd.textContent = v;
    return [dt, dd];
  }));
  $('end').hidden = false;
  $('again').focus();
}

async function startStory() {
  hideCoach($('coach'));
  coachTip = null;
  coach.clear();
  if (!tale) {
    const { createStoryGame } = await import('./story/game.js');
    tale = createStoryGame({
      $, t, lang: () => i18n.getLang(), input, quality, settings: () => save.settings, sound: play, music, abilityIcon,
      onSave: p => { save.story = p; persist(); },
      onEnd: () => toMenu(),
    });
  }
  hudFor('story');
  juice.clear();
  unlock();
  for (const id of ['menu', 'end', 'pause', 'levelup']) $(id).hidden = true;
  $('bossbar').hidden = true;
  $('hud').hidden = $('zone').hidden = false;
  input.reset();
  mode = 'story';
  storyArmed = false;
  tale.start({ progress: save.story, demo: DEMO });
}

async function start() {
  if (save.mode === 'story') return startStory();
  if (save.mode === 'war') return startWar();
  await ensureView();
  hudFor(false);
  war?.stop();
  coach.clear();
  coachTip = null;
  hideCoach($('coach'));
  run = createRun({ seed: (Math.random() * 2 ** 31) | 0, crew: save.crew, island: save.island, duration: DEMO && params.get('dur') ? Number(params.get('dur')) : save.voyage, maxEnemies: baseMaxEnemies, upgrades: bonuses(save) });
  view.setIsland(save.island);
  view.setCaptain(run.crew);
  $('banner').hidden = $('bossbar').hidden = true;
  bannerT = 0;
  juice.clear();
  unlock();
  music(save.island);
  buildAbilityBar();
  updateAbilityBar();
  resize();
  $('ult').querySelector('span').textContent = run.crew.icon;
  for (const id of ['menu', 'end', 'pause', 'levelup']) $(id).hidden = true;
  $('hud').hidden = $('zone').hidden = false;
  $('hint').style.opacity = 1;
  hintT = 6;
  input.reset();
  mode = 'play';
  acc = 0;
  updateHud(true);
}

/* the menu's backdrop: the chosen captain, played by the bot */
function attract(seed = (Math.random() * 1e6) | 0) {
  run = createRun({ seed, crew: save.crew, island: save.island, maxEnemies: 140 });
  view.setIsland(save.island);
  view.setCaptain(run.crew);
  resize();
  mode = 'attract';
}

function toMenu() {
  war?.stop();
  tale?.stop();
  hideCoach($('coach'));
  coachTip = null;
  coach.clear();
  hudFor(false);
  $('banner').hidden = true;
  attract();
  juice.clear();
  music('harbor');
  $('hud').hidden = $('zone').hidden = true;
  for (const id of ['end', 'pause', 'levelup']) $(id).hidden = true;
  $('menu').hidden = false;
  renderMenu();
}

function gearList(el) {
  el.replaceChildren(...[...run.weapons.map(w => [WEAPONS[w.id].icon, t(`weapons.${w.id}.name`), w.level]),
    ...run.relics.map(r => [RELICS[r.id].icon, t(`relics.${r.id}.name`), r.level])].map(([i, n, l]) => {
    const s = document.createElement('span');
    s.textContent = `${i} ${n} ${l}`;
    return s;
  }));
}

function setPaused(on) {
  if (on) { hideCoach($('coach')); coachTip = null; }
  if (mode === 'story' || mode === 'storypause') {
    tale.openShop(false);
    tale.openMap(false);
    mode = on ? 'storypause' : 'story';
    if (on) renderMenu();
    $('pause').hidden = !on;
    if (on) { $('pause-gear').replaceChildren(); $('resume').focus(); }
    input.reset();
    return;
  }
  if (mode === 'war' || mode === 'warpause') {
    war.openShop(false);
    mode = on ? 'warpause' : 'war';
    if (on) renderMenu();
    $('pause').hidden = !on;
    if (on) { $('pause-gear').replaceChildren(); $('resume').focus(); }
    input.reset();
    return;
  }
  if (mode !== 'play' && mode !== 'pause') return;
  mode = on ? 'pause' : 'play';
  if (on) renderMenu();
  $('pause').hidden = !on;
  if (on) { gearList($('pause-gear')); $('resume').focus(); }
  input.reset();
}
$('pausebtn').onclick = () => setPaused(true);
$('resume').onclick = () => setPaused(false);
$('quit').onclick = () => (warring() || telling() ? toMenu() : finish(true));
$('shopbtn').onclick = () => (telling() ? tale : war).openShop(true);
$('shop-close').onclick = () => (telling() ? tale : war).openShop(false);
$('mapbtn').onclick = () => tale.openMap(true);
$('map-close').onclick = () => tale.openMap(false);
$('talkbtn').onclick = () => tale.talk();
$('dialog-next').onclick = () => tale.nextLine();
$('film-next').onclick = () => tale.nextShot();
$('film-skip').onclick = () => tale.skip();
$('story-reset').onclick = () => {
  if (storyArmed) { save.story = null; persist(); }
  storyArmed = !storyArmed;
  renderMenu();
};
$('again').onclick = () => start();
$('tomenu').onclick = () => toMenu();
$('ult').onclick = () => input.queueUlt();
$('view').addEventListener('webglcontextlost', ev => {
  ev.preventDefault();
  $('banner').textContent = t('contextLost');
  $('banner').hidden = false;
  bannerT = 999;
});
$('view').addEventListener('webglcontextrestored', () => {
  $('banner').hidden = true;
  bannerT = 0;
});
addEventListener('keydown', ev => {
  if (!$('help').hidden && (ev.code === 'Escape' || ev.code === 'KeyH')) { openHelp(false); return; }
  if (mode === 'story' && tale.key(ev.code)) { ev.preventDefault(); return; }
  if (mode === 'storypause' && (ev.code === 'Escape' || ev.code === 'KeyP')) { setPaused(false); return; }
  if (mode === 'story' && (ev.code === 'Escape' || ev.code === 'KeyP')) { setPaused(true); return; }
  if (mode === 'war' && (ev.code === 'KeyB' || (war.shopping && ev.code === 'Escape'))) { war.openShop(!war.shopping); return; }
  if (ev.code === 'Escape' || ev.code === 'KeyP') { if (mode === 'play' || mode === 'war') setPaused(true); else if (mode === 'pause' || mode === 'warpause') setPaused(false); }
  if (mode === 'levelup' && /^Digit[1-3]$/.test(ev.code)) pick(Number(ev.code.slice(5)) - 1);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspend(); else unlock();
});
document.addEventListener('visibilitychange', () => { if (document.hidden && (mode === 'play' || mode === 'war' || mode === 'story') && !DEMO) setPaused(true); });

function cardInfo(c) {
  if (c.type === 'filler') return { icon: FILLERS[c.id].icon, name: t(`fillers.${c.id}.name`), desc: t(`fillers.${c.id}.desc`), tag: '' };
  const isW = c.type !== 'relic';
  const def = isW ? WEAPONS[c.id] : RELICS[c.id];
  const base = isW ? `weapons.${c.id}` : `relics.${c.id}`;
  const tag = c.type === 'evolve' ? t('evolution') : c.level === 1 ? t('newItem') : t('lv', { n: c.level });
  return { icon: def.icon, name: t(`${base}.name`), desc: t(`${base}.desc`), tag };
}

function showOffer() {
  mode = 'levelup';
  input.reset();
  $('levelup').hidden = false;
  $('offer').replaceChildren(...run.offer.map((c, i) => {
    const info = cardInfo(c);
    const b = document.createElement('button');
    b.type = 'button';
    if (c.type === 'evolve') b.className = 'evolve';
    b.innerHTML = `<span class="ico">${info.icon}</span><b>${info.name}<small>${info.tag}</small><kbd>${i + 1}</kbd></b><p>${info.desc}</p>`;
    b.onclick = () => pick(i);
    return b;
  }));
  /* a short delay stops a thumb that was steering from picking a card by accident */
  $('offer').inert = true;
  setTimeout(() => { $('offer').inert = false; $('offer').querySelector('button')?.focus({ preventScroll: true }); }, 350);
}

function pick(i) {
  if (mode !== 'levelup' || $('offer').inert) return;
  chooseCard(run, i);
  juice.read(run);
  play('gem');
  updateHud(true);
  if (run.offer) showOffer();
  else { $('levelup').hidden = true; mode = 'play'; }
}

function finish(quit = false) {
  if (!quit && !run.over) return;
  mode = 'end';
  hideCoach($('coach'));
  coachTip = null;
  coach.clear();
  juice.clear();
  play(run.won ? 'win' : 'lose');
  music('harbor');
  $('hud').hidden = $('zone').hidden = true;
  $('pause').hidden = $('levelup').hidden = true;
  const summary = runSummary(run), reward = summary.reward;
  const earned = DEMO ? [] : applyRun(save, summary);
  persist();
  showEnd(run.won ? t('victory') : t('defeat'), [[t('sTime'), fmt(run.t)], [t('sKills'), run.player.kills], [t('sLevel'), run.player.level], [t('sReward'), `+${reward}`]], earned);
  gearList($('end-gear'));
}

/* ---------- HUD ---------- */
let lastHud = '';
function updateHud(force) {
  const p = run.player;
  $('xpbar').firstElementChild.style.width = `${Math.min(100, (p.xp / p.xpNext) * 100)}%`;
  $('hpbar').firstElementChild.style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
  const remain = Math.max(0, run.duration - run.t);
  const boss = run.boss;
  $('bossbar').hidden = !boss;
  if (boss) {
    $('boss-name').textContent = t(`bosses.${boss.type}`);
    $('bossbar').lastElementChild.firstElementChild.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
  }
  const key = `${Math.floor(remain)}|${run.bossSpawned}|${p.kills}|${p.gold}|${p.level}|${Math.floor((p.ult / p.ultMax) * 50)}`;
  if (key === lastHud && !force) return;
  lastHud = key;
  $('timer').textContent = run.bossSpawned ? t('boss') : fmt(remain);
  $('timer').classList.toggle('boss', run.bossSpawned);
  $('kills').textContent = `☠ ${p.kills}`;
  $('gold').textContent = `🪙 ${p.gold}`;
  $('lvl').textContent = t('lv', { n: p.level });
  const k = p.ult / p.ultMax;
  $('ult').querySelector('circle').style.strokeDashoffset = String(283 * (1 - k));
  $('ult').classList.toggle('ready', k >= 1);
  if (force) {
    $('loadout').replaceChildren(...[...run.weapons.map(w => [WEAPONS[w.id].icon, w.level]), ...run.relics.map(r => [RELICS[r.id].icon, r.level])].map(([i, l]) => {
      const s = document.createElement('span');
      s.innerHTML = `${i}<sup>${l}</sup>`;
      return s;
    }));
  }
}

/* the simulation announces champions and bosses; read it before the renderer empties the list */
let bannerT = 0;
function announce() {
  const f = run.fx;
  for (let i = 0; i < f.n; i++) {
    if (f.type[i] !== FX.warn) continue;
    $('banner').textContent = f.a[i] ? t('bossIncoming', { name: t(`bosses.${run.island.boss}`) }) : t('miniIncoming');
    $('banner').hidden = false;
    bannerT = 2.6;
  }
}

/* ---------- loop ---------- */
function frame(now) {
  requestAnimationFrame(frame);
  /* hidden tabs do no work; on return the clamped dt avoids a simulation jump */
  if (document.hidden) { last = now; return; }
  const dt = Math.min(0.1, (now - (last || now)) / 1000);
  last = now;
  time += dt;
  if (telling()) {
    tale.frame(dt, time, mode === 'story');
    if (mode === 'story') { const q = governor.sample(dt); if (q) tale.setPixelRatio(q.ratio); }
    return;
  }
  if (warring()) {
    war.frame(dt, time, mode === 'war');
    if (mode === 'war') {
      const q = governor.sample(dt);
      if (q) war.setPixelRatio(q.ratio);
      if (hintT > 0) { hintT -= dt; if (hintT <= 0) $('hint').style.opacity = 0; }
    }
    return;
  }
  if (!run || !view) return;
  if (mode === 'attract') {
    if (run.offer) chooseCard(run, botPick(run.offer));
    step(run, botInput(run));
    if (run.over) run = createRun({ seed: (Math.random() * 1e6) | 0, crew: run.crew.id, island: save.island, maxEnemies: 140 });
  } else if (mode === 'play') {
    if (!juice.frozen(dt)) acc += dt;
    let n = 0;
    while (acc >= STEP && n < 6) {
      const inp = DEMO ? botInput(run) : input.read();
      step(run, inp);
      acc -= STEP; n++;
      if (run.offer || run.over) { acc = 0; break; }
    }
    if (acc > STEP) acc = 0;
    juice.read(run);
    music(run.island.id, !!run.boss);
    const q = governor.sample(dt);
    if (q) {
      view.setPixelRatio(q.ratio); view.setOutlines(q.outlines); resize();
      /* when the 3D tier drops, trim the crowd budget as well */
      run.maxEnemies = q.outlines ? baseMaxEnemies : Math.min(baseMaxEnemies, 240);
    }
    if (run.offer) {
      if (DEMO) { chooseCard(run, botPick(run.offer)); updateHud(true); }
      else showOffer();
    } else if (run.over) {
      setTimeout(() => finish(), 900);
      mode = 'ending';
    }
    announce();
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').hidden = true; }
    updateHud(false);
    updateAbilityBar();
    if (hintT > 0) { hintT -= dt; if (hintT <= 0) $('hint').style.opacity = 0; }
  }
  if (mode === 'play' || mode === 'levelup') syncCoach();
  const moving = mode === 'play' || mode === 'ending' || mode === 'attract' ? dt : 0;
  view.render(run, moving, time);
  if (mode === 'play' || mode === 'ending') juice.draw(view, moving, innerWidth, innerHeight);
}

/* ---------- boot ---------- */
checkAchievements(save);
i18n.onChange(renderMenu);
renderMenu();
registerSW('./sw.js');
requestAnimationFrame(frame);
if (DEMO) { if (save.mode !== 'voyage') ensureView().then(start); else start(); }
/* attract mode: the menu sits on top of a live island */
else ensureView().then(() => {
  if (mode !== 'menu') return;
  attract(7);
});

window.__stormtide = {
  get story() { return tale; }, get war() { return war?.match; }, get run() { return run; },
  get mode() { return mode; }, get quality() { return governor.level; },
  get profile() { return quality; }, get coach() { return { current: coach.current, seen: coach.snapshot() }; }, FX,
};
