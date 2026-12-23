/* Cockpit Arena — screens and flow. Game rules live in js/sim and js/game; this file only shows them. */
import { t, L, setLang, getLang } from './content/strings.js';
import { ROOSTERS, PLAYABLE, GEAR, STATS, STAT_CAP, byId } from './content/roosters.js';
import { SCENES, RIVAL_LINES, VENUES, CREDITS, GRANNY_TIPS, BOUTS } from './content/story.js';
import { createStore } from './game/save.js';
import * as C from './game/career.js';
import { dailyFor, dailyConfig, dailyScore, MODIFIERS } from './game/daily.js';
import { runMinigame, GAMES } from './game/minigames.js';
import { createTutorial, tutorialBot } from './game/tutorial.js';
import { fightScreen } from './ui/fight-screen.js';
import { makeStageFactory, autoQuality, status as stageStatus } from './ui/stage-factory.js';
import { makeAI } from './sim/ai.js';
import { DIFFICULTY } from './sim/fight.js';
import * as audio from './ui/audio.js';

const q = new URLSearchParams(location.search);
const AUTO = q.has('autoplay');
const SPEED = Number(q.get('speed') || (AUTO ? 6 : 1));
const app = document.getElementById('app');
const store = createStore();
const S = () => store.data;
let current = null;   // { name, args } of the visible screen, re-rendered on language change
let fightCtl = null;

window.__arena = { store, get screen() { return current?.name; }, get fight() { return fightCtl?.fight; }, stage: stageStatus, version: '2.0.0' };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const meName = () => byId(S().career?.rooster || 'pepe').name;
const fill = (s) => s.replace(/\{me\}/g, meName());
const portrait = (id) => `art/portraits/${id}.webp`;
const statLabel = (s) => t('stat' + s[0].toUpperCase() + s.slice(1));
const wallet = () => `<span class="wallet" data-testid="wallet">🌽 ${S().grains} <small>${t('granelli')}</small></span>`;

function toast(msg) { const el = document.getElementById('toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2600); }

function applySettings() {
  const st = S().settings;
  audio.setVolume('sfx', st.sfx); audio.setVolume('music', st.music);
  document.body.classList.toggle('reduced', !!st.reducedMotion);
}

function show(name, ...args) {
  if (fightCtl) { fightCtl.destroy(); fightCtl = null; }
  document.body.classList.remove('fighting');
  current = { name, args };
  window.scrollTo(0, 0);
  SCREENS[name](...args);
  app.querySelector('[data-autofocus]')?.focus({ preventScroll: true });
}
const rerender = () => { if (current && !fightCtl && !document.querySelector('.mg')) show(current.name, ...current.args); };

function render(html, binds = {}) {
  app.innerHTML = `<section class="screen">${html}</section>`;
  for (const [sel, fn] of Object.entries(binds)) app.querySelectorAll(sel).forEach((el) => el.addEventListener('click', (e) => { audio.unlock(); audio.play('ui'); fn(e, el); }));
}

/* ============================================================ screens */
const SCREENS = {
  title() {
    audio.music('menu');
    const c = S().career;
    const cupBadge = S().cupsWon.length ? `<p>🏆 ${t('cupWon', { n: S().cupsWon.length })}</p>` : '';
    render(`
      <div class="title-art"><img src="art/title.webp" alt="" width="960" height="600"><div class="logo">${t('title')}<small>${t('subtitle')}</small></div></div>
      <div class="row" style="margin-top:12px">${wallet()}<span class="grow"></span>${cupBadge}</div>
      <div class="menu">
        ${c && !c.done ? `<button class="btnx primary" data-go="continue" data-testid="continue" data-autofocus>🏆 <span>${t('continueCup')}<small>${esc(byId(c.rooster).name)} · ${t('bout', { n: c.bout + 1, total: BOUTS })}</small></span></button>` : ''}
        <button class="btnx ${c && !c.done ? '' : 'primary'}" data-go="newcup" data-testid="newcup">🥇 <span>${t('championship')}<small>${t('subtitle')}</small></span></button>
        <button class="btnx" data-go="daily" data-testid="daily">📅 <span>${t('daily')}</span></button>
        <button class="btnx" data-go="exhibition" data-testid="exhibition">🎪 <span>${t('exhibition')}</span></button>
        <button class="btnx" data-go="freetrain" data-testid="freetrain">🏋️ <span>${t('training')}</span></button>
        <button class="btnx" data-go="tutorial" data-testid="tutorial">🎓 <span>${t('tutorial')}</span></button>
        <button class="btnx" data-go="options" data-testid="options">⚙️ <span>${t('options')}</span></button>
      </div>`, {
      '[data-go]': (e, el) => {
        const g = el.dataset.go;
        if (g === 'continue') show('hub');
        else if (g === 'newcup') { if (!S().tutorialDone) show('tutorial', 'newcup'); else show('difficulty'); }
        else show(g);
      },
    });
    const n = S().notice;
    if (n?.type === 'migrated') { toast(t('saveReset', { n: n.grains })); S().notice = null; store.save(); }
  },

  difficulty() {
    const d = S().settings.difficulty;
    render(`<h2>${t('difficulty')}</h2>
      <div class="menu">${['easy', 'normal', 'hard'].map((k) => `<button class="btnx ${k === d ? 'primary' : ''}" data-d="${k}" data-testid="diff-${k}">${{ easy: '🐣', normal: '🐓', hard: '👑' }[k]} <span>${t(k)}<small>${t(k + 'D')}</small></span></button>`).join('')}</div>
      <div class="row" style="margin-top:16px"><button class="btnx" data-back>${t('back')}</button></div>`, {
      '[data-d]': (e, el) => { S().settings.difficulty = el.dataset.d; store.save(); show('pick', 'career'); },
      '[data-back]': () => show('title'),
    });
  },

  pick(mode, first = null) {
    const list = mode === 'exhibition' ? ROOSTERS : PLAYABLE;
    const locked = (r) => r.boss && !S().cupsWon.length;
    const title = mode === 'exhibition' && first ? t('chooseRival') : t('chooseRooster');
    render(`<h2>${title}</h2>
      <div class="cards">${list.map((r) => `<button class="card" data-r="${r.id}" data-testid="pick-${r.id}" ${locked(r) ? 'disabled' : ''}>
        <img src="${portrait(r.id)}" alt="" loading="lazy" width="384" height="384"><b>${esc(r.name)}</b><small>${L(r.style)}</small>
        ${locked(r) ? `<span class="lock" title="${t('locked')}">🔒</span>` : ''}</button>`).join('')}</div>
      <div class="row" style="margin-top:16px"><button class="btnx" data-back>${t('back')}</button></div>`, {
      '[data-r]': (e, el) => {
        const id = el.dataset.r;
        if (mode === 'career') { show('confirmRooster', id); }
        else if (!first) show('pick', 'exhibition', id);
        else show('exhibitionSetup', first, id);
      },
      '[data-back]': () => show(mode === 'career' ? 'difficulty' : first ? 'pick' : 'title', ...(first ? ['exhibition'] : [])),
    });
  },

  confirmRooster(id) {
    const r = byId(id);
    render(`<div class="row"><img class="portrait" src="${portrait(id)}" alt=""><div class="grow"><h2>${esc(r.name)}</h2><p>${L(r.style)}</p></div></div>
      <p class="speech">${L(r.bio)}</p>
      <h3>${t('special')}</h3><p>✨ <b>${L(r.specialName)}</b></p>
      <div class="row" style="margin-top:16px"><button class="btnx" data-back>${t('back')}</button><span class="grow"></span><button class="btnx primary" data-ok data-testid="confirm" data-autofocus>${t('play')}</button></div>`, {
      '[data-ok]': () => { S().career = C.newCareer(id); store.save(); show('scene', 'intro', 'hub'); },
      '[data-back]': () => show('pick', 'career'),
    });
  },

  scene(key, next, ...nextArgs) {
    const sc = SCENES[key];
    if (S().career && !S().career.seenScenes.includes(key)) { S().career.seenScenes.push(key); store.save(); }
    render(`<div class="story-art"><img src="art/${sc.art}.webp" alt="" width="800" height="500"></div>
      <h2>${L(sc.title)}</h2><p class="story">${esc(fill(L(sc.text)))}</p>
      <div class="row" style="margin-top:16px"><span class="grow"></span><button class="btnx primary" data-next data-testid="next" data-autofocus>${t('next')}</button></div>`, {
      '[data-next]': () => show(next, ...nextArgs),
    });
    if (AUTO) setTimeout(() => app.querySelector('[data-next]')?.click(), 60);
  },

  hub() {
    audio.music('menu');
    const c = S().career; if (!c) return show('title');
    if (c.done) return show('title');
    const gift = C.nonnaCheck(S()); if (gift) { store.save(); toast(t('nonna', { n: gift })); }
    const rid = C.currentRival(c), rv = byId(rid), me = byId(c.rooster), venue = VENUES[C.venueFor(c)];
    render(`<div class="row"><img class="portrait" src="${portrait(me.id)}" alt=""><div class="grow"><h2 style="margin:0">${esc(me.name)}</h2><small>${t(S().settings.difficulty)}</small></div>${wallet()}</div>
      <h3>${t('stats')}</h3>
      <div class="stats-grid">${STATS.map((s) => `<span>${GAMES[s].icon} ${statLabel(s)}</span><div class="meter"><i style="width:${c.stats[s] / STAT_CAP * 100}%"></i></div><b>${c.stats[s]}</b>`).join('')}</div>
      <h3>${t('nextBout')} · ${t('bout', { n: c.bout + 1, total: BOUTS })}</h3>
      <div class="row"><img class="portrait" src="${portrait(rid)}" alt=""><div class="grow"><b>${esc(rv.name)}</b><br><small>${L(rv.style)} · ${L(venue.name)}</small></div></div>
      <h3>${t('trainNow')} · ${t('trainLeft', { n: c.trainingLeft })}</h3>
      ${c.trainingLeft > 0 ? `<div class="chips">${STATS.map((s) => `<button class="chip" data-train="${s}" data-testid="train-${s}">${GAMES[s].icon} ${statLabel(s)}</button>`).join('')}</div>` : `<p><small>${t('noTrain')}</small></p>`}
      <h3>${t('gear')}</h3>
      <div class="chips">${wornList(c)}<button class="chip" data-shop data-testid="shop">🛒 ${t('shop')}</button></div>
      <div class="row" style="margin-top:18px"><button class="btnx" data-back>${t('quit')}</button><span class="grow"></span><button class="btnx primary" data-fight data-testid="to-fight" data-autofocus>${t('fight')}</button></div>`, {
      '[data-train]': (e, el) => train(el.dataset.train),
      '[data-shop]': () => show('shop'),
      '[data-fight]': () => show('prefight'),
      '[data-back]': () => show('title'),
    });
  },

  shop() {
    const c = S().career;
    render(`<div class="row"><h2 class="grow">${t('shop')}</h2>${wallet()}</div>
      ${Object.entries(GEAR).map(([id, g]) => {
        const owned = S().gearOwned.includes(id), worn = c && (c.worn.a === id || c.worn.b === id);
        const btn = !owned ? `<button class="btnx" data-buy="${id}" data-testid="buy-${id}" ${S().grains < g.price ? 'disabled' : ''}>${t('price', { n: g.price })}</button>`
          : c ? `<button class="btnx ${worn ? 'primary' : ''}" data-wear="${id}">${worn ? t('remove') : t('equip')}</button>` : `<span>${t('owned')}</span>`;
        return `<div class="gear-item"><span class="ic">${g.icon}</span><div><b>${L(g.name)}</b> <small>(${g.slot === 'a' ? 'A' : 'B'})</small><small>${L(g.desc)}</small></div>${btn}</div>`;
      }).join('')}
      <p><small>${getLang() === 'it' ? 'Due slot (A e B): un oggetto per slot. L’equipaggiamento cambia lo stile, non è mai obbligatorio.' : 'Two slots (A and B): one item each. Gear changes your style; it is never required.'}</small></p>
      <div class="row" style="margin-top:12px"><button class="btnx" data-back data-autofocus>${t('back')}</button></div>`, {
      '[data-buy]': (e, el) => { if (C.buyGear(S(), el.dataset.buy)) { audio.play('coin'); store.save(); show('shop'); } else toast(t('notEnough')); },
      '[data-wear]': (e, el) => { C.wear(c, el.dataset.wear); store.save(); show('shop'); },
      '[data-back]': () => show(c && !c.done ? 'hub' : 'title'),
    });
  },

  prefight() {
    const c = S().career, rid = C.currentRival(c), rv = byId(rid), me = byId(c.rooster);
    const tip = GRANNY_TIPS[(c.bout + c.losses) % GRANNY_TIPS.length];
    const stakes = S().settings.stakes;
    render(`<div class="versus"><div><img class="portrait" src="${portrait(me.id)}" alt=""><br><b>${esc(me.name)}</b></div><div class="vs">${t('vs')}</div><div><img class="portrait" src="${portrait(rid)}" alt=""><br><b>${esc(rv.name)}</b></div></div>
      <p class="speech" style="margin-top:14px"><b>${esc(rv.name)}:</b> ${esc(L(RIVAL_LINES[rid].pre))}</p>
      <p><small>👵 ${esc(L(tip))}</small></p>
      ${stakes ? `<h3>${t('stake')}</h3><p><small>${t('stakeIntro')}</small></p>
        <div class="chips" data-goal>${['none', 'win', 'ko', 'perfect'].map((g, i) => `<button class="chip ${i === 0 ? 'on' : ''}" data-g="${g}">${t('stake' + g[0].toUpperCase() + g.slice(1))}</button>`).join('')}</div>
        <div class="chips" style="margin-top:8px">${[10, 25, 50].map((n, i) => `<button class="chip ${i === 0 ? 'on' : ''}" data-amt="${n}">${n} 🌽</button>`).join('')}</div>` : ''}
      <div class="row" style="margin-top:18px"><button class="btnx" data-back>${t('back')}</button><span class="grow"></span><button class="btnx primary" data-go data-testid="go-fight" data-autofocus>${t('fight')}</button></div>`, {
      '[data-g]': (e, el) => { app.querySelectorAll('[data-g]').forEach((x) => x.classList.toggle('on', x === el)); },
      '[data-amt]': (e, el) => { app.querySelectorAll('[data-amt]').forEach((x) => x.classList.toggle('on', x === el)); },
      '[data-go]': () => {
        const goal = app.querySelector('[data-g].on')?.dataset.g, amt = Number(app.querySelector('[data-amt].on')?.dataset.amt || 0);
        const stake = stakes && goal && goal !== 'none' ? C.placeStake(S(), goal, amt) : null;
        careerFight(stake);
      },
      '[data-back]': () => show('hub'),
    });
  },

  careerResult(res) {
    const c = S().career, rid = res.rival, rv = byId(rid);
    const line = res.won ? RIVAL_LINES[rid].win : RIVAL_LINES[rid].lose;
    render(`<h2>${res.won ? '🏆 ' + t('youWin') : '💫 ' + t('youLose')}</h2>
      <div class="row"><img class="portrait" src="${portrait(rid)}" alt=""><p class="speech grow"><b>${esc(rv.name)}:</b> ${esc(L(line))}</p></div>
      <h3>${t('stats')}</h3>
      <div class="stats-grid"><span>${t('rounds')}</span><span></span><b>${res.wins[0]} – ${res.wins[1]}</b>
        <span>${t('landed')}</span><span></span><b>${res.stats.landed}</b><span>${t('counters')}</span><span></span><b>${res.stats.counters}</b><span>${t('blockedS')}</span><span></span><b>${res.stats.guard}</b></div>
      <p style="margin-top:12px">${t('reward', { n: res.reward })}${res.stakeDelta ? ' · ' + (res.stakeDelta > 0 ? t('stakeWon', { n: res.stakeDelta }) : t('stakeLost', { n: -res.stakeDelta })) : ''}</p>
      <div class="row" style="margin-top:16px">${res.won ? '' : `<button class="btnx" data-hub>${t('hub')}</button>`}<span class="grow"></span>
        <button class="btnx primary" data-next data-testid="${res.won ? 'next' : 'retry'}" data-autofocus>${res.won ? t('next') : t('retry')}</button></div>`, {
      '[data-next]': () => {
        if (!res.won) return show('prefight');
        if (c.done) return show('scene', 'ending', 'credits');
        if (c.bout === 2 && !c.seenScenes.includes('square')) return show('scene', 'square', 'hub');
        if (c.bout === 4 && !c.seenScenes.includes('final')) return show('scene', 'final', 'hub');
        show('hub');
      },
      '[data-hub]': () => show('hub'),
    });
    if (AUTO) setTimeout(() => app.querySelector('[data-next]')?.click(), 80);
  },

  credits() {
    audio.music('win');
    const c = S().career;
    render(`<div class="story-art"><img src="art/story_end.webp" alt="" width="800" height="500"></div>
      <div class="row"><img class="portrait" src="${portrait(c?.rooster || 'pepe')}" alt=""><h2 class="grow">👑 ${t('champion')}<br><small>${esc(meName())}</small></h2></div>
      <h3>${t('credits')}</h3>${CREDITS.map((x) => `<p>${esc(L(x))}</p>`).join('')}
      <h2 style="text-align:center">${t('theEnd')}</h2>
      <div class="menu"><button class="btnx primary" data-again data-testid="again">${t('newGamePlus')}</button><button class="btnx" data-home data-testid="home">${t('back')}</button></div>`, {
      '[data-again]': () => { S().career = null; store.save(); show('difficulty'); },
      '[data-home]': () => { S().career = null; store.save(); show('title'); },
    });
    window.__arena.ended = true;
  },

  exhibitionSetup(a, b) {
    const venues = Object.keys(VENUES);
    render(`<div class="versus"><div><img class="portrait" src="${portrait(a)}" alt=""><br><b>${esc(byId(a).name)}</b></div><div class="vs">${t('vs')}</div><div><img class="portrait" src="${portrait(b)}" alt=""><br><b>${esc(byId(b).name)}</b></div></div>
      <h3>${t('difficulty')}</h3><div class="chips">${['easy', 'normal', 'hard'].map((k) => `<button class="chip ${k === S().settings.difficulty ? 'on' : ''}" data-d="${k}">${t(k)}</button>`).join('')}</div>
      <h3>🏟</h3><div class="chips">${venues.map((v, i) => `<button class="chip ${i === 0 ? 'on' : ''}" data-v="${v}">${L(VENUES[v].name)}</button>`).join('')}</div>
      <div class="menu" style="margin-top:16px"><button class="btnx primary" data-go="me" data-testid="ex-fight">${t('fight')}</button><button class="btnx" data-go="cpu" data-testid="ex-watch">🤖 ${t('cpuVsCpu')}</button><button class="btnx" data-back>${t('back')}</button></div>`, {
      '[data-d]': (e, el) => app.querySelectorAll('[data-d]').forEach((x) => x.classList.toggle('on', x === el)),
      '[data-v]': (e, el) => app.querySelectorAll('[data-v]').forEach((x) => x.classList.toggle('on', x === el)),
      '[data-go]': (e, el) => exhibitionFight(a, b, app.querySelector('[data-d].on').dataset.d, app.querySelector('[data-v].on').dataset.v, el.dataset.go === 'cpu'),
      '[data-back]': () => show('title'),
    });
  },
  exhibition() { show('pick', 'exhibition'); },

  daily() {
    const d = dailyFor(), D = S().daily;
    if (D.day !== d.day) { D.day = d.day; D.best = 0; D.played = 0; store.save(); }
    const date = new Date().toLocaleDateString(getLang() === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'long' });
    render(`<h2>📅 ${t('dailyTitle', { date })}</h2>
      <div class="versus"><div><img class="portrait" src="${portrait(d.me)}" alt=""><br><b>${esc(byId(d.me).name)}</b></div><div class="vs">${t('vs')}</div><div><img class="portrait" src="${portrait(d.rival)}" alt=""><br><b>${esc(byId(d.rival).name)}</b></div></div>
      <p>${esc(t('dailyRules', { name: byId(d.me).name, rival: byId(d.rival).name, mod: t(MODIFIERS[d.modKey].key) }))}</p>
      <p><b>${D.best ? t('dailyBest', { s: D.best }) : t('dailyNone')}</b></p>
      <div class="row" style="margin-top:16px"><button class="btnx" data-back>${t('back')}</button><span class="grow"></span><button class="btnx primary" data-go data-testid="daily-go" data-autofocus>${t('fight')}</button></div>`, {
      '[data-go]': () => dailyFight(d),
      '[data-back]': () => show('title'),
    });
  },

  freetrain() {
    render(`<h2>🏋️ ${t('training')}</h2><div class="menu">${STATS.map((s) => `<button class="btnx" data-g="${s}" data-testid="ft-${s}">${GAMES[s].icon} <span>${L(GAMES[s].title)}<small>${statLabel(s)} · ${t('stat' + s[0].toUpperCase() + s.slice(1) + 'D')}</small></span></button>`).join('')}</div>
      <div class="row" style="margin-top:16px"><button class="btnx" data-back>${t('back')}</button></div>`, {
      '[data-g]': async (e, el) => {
        const res = await runMinigame({ host: document.body, id: el.dataset.g, portrait: portrait(S().career?.rooster || 'pepe'), auto: AUTO, seed: Date.now() & 0xffff, speed: AUTO ? 2 : 1 });
        const medal = C.medalFor(res.score);
        toast(`${{ gold: '🥇', silver: '🥈', bronze: '🥉' }[medal]} ${t('medal')[medal]} · ${Math.round(res.score * 100)}%`);
        audio.play(medal === 'bronze' ? 'bad' : 'good');
      },
      '[data-back]': () => show('title'),
    });
  },

  tutorial(after = 'title') { tutorialFight(after); },

  options() {
    const st = S().settings;
    const tog = (k, label) => `<div class="opt"><span>${label}</span><button class="chip ${st[k] ? 'on' : ''}" data-tog="${k}" aria-pressed="${!!st[k]}">${st[k] ? t('on') : t('off')}</button></div>`;
    render(`<h2>⚙️ ${t('options')}</h2>
      <div class="opt"><span>${t('optLang')}</span><span class="chips">${['it', 'en'].map((l) => `<button class="chip ${getLang() === l ? 'on' : ''}" data-lang="${l}">${l.toUpperCase()}</button>`).join('')}</span></div>
      ${tog('left', t('optLeft'))}
      <div class="opt"><span>${t('optSfx')}</span><input type="range" min="0" max="1" step="0.05" value="${st.sfx}" data-vol="sfx" aria-label="${t('optSfx')}"></div>
      <div class="opt"><span>${t('optMusic')}</span><input type="range" min="0" max="1" step="0.05" value="${st.music}" data-vol="music" aria-label="${t('optMusic')}"></div>
      ${tog('reducedMotion', t('optMotion'))}
      <div class="opt"><span>${t('optQuality')}</span><span class="chips">${['auto', 'low', 'high'].map((k) => `<button class="chip ${st.quality === k ? 'on' : ''}" data-q="${k}">${t('q' + k[0].toUpperCase() + k.slice(1))}</button>`).join('')}</span></div>
      ${tog('stakes', t('optStakes'))}
      <div class="opt"><span>${t('optReset')}</span><button class="btnx danger" data-reset>${t('optReset')}</button></div>
      <div class="row" style="margin-top:16px"><button class="btnx" data-back data-autofocus>${t('back')}</button></div>`, {
      '[data-tog]': (e, el) => { st[el.dataset.tog] = !st[el.dataset.tog]; store.save(); applySettings(); show('options'); },
      '[data-lang]': (e, el) => { if (window.ProjectShell?.setLang) window.ProjectShell.setLang(el.dataset.lang); else { setLang(el.dataset.lang); rerender(); } },
      '[data-q]': (e, el) => { st.quality = el.dataset.q; store.save(); show('options'); },
      '[data-reset]': () => { if (confirm(t('optResetQ'))) { store.reset(); applySettings(); show('title'); } },
      '[data-back]': () => show('title'),
    });
    app.querySelectorAll('[data-vol]').forEach((el) => el.addEventListener('input', () => { st[el.dataset.vol] = Number(el.value); applySettings(); store.save(); audio.unlock(); audio.play('ui'); }));
  },
};

function wornList(c) {
  const w = C.wornGear(c);
  return w.length ? w.map((id) => `<span class="chip on">${GEAR[id].icon} ${L(GEAR[id].name)}</span>`).join('') : '';
}

async function train(stat) {
  const c = S().career;
  const res = await runMinigame({ host: document.body, id: stat, portrait: portrait(c.rooster), auto: AUTO, seed: (c.bout * 31 + c.trainingLeft * 7 + c.losses) || 1, speed: AUTO ? 2 : 1 });
  const out = C.applyTraining(c, stat, res.score);
  store.save();
  audio.play(out.medal === 'bronze' ? 'cluck' : 'good');
  toast(`${{ gold: '🥇', silver: '🥈', bronze: '🥉' }[out.medal]} ${t('medal')[out.medal]} · ${statLabel(stat)} +${out.gained}`);
  show('hub');
}

/* ============================================================ fights */
function startFight({ cfg, venue, sources, playerSide = 0, readSide = 1, onEnd, onTick, hooks = {}, speed }) {
  if (fightCtl) { fightCtl.destroy(); fightCtl = null; }
  app.innerHTML = '';
  document.body.classList.add('fighting');
  audio.music('fight');
  const settings = S().settings;
  const factory = makeStageFactory({ a: cfg.a.id, b: cfg.b.id, venue, settings, force2d: q.has('2d') });
  let aq = null;
  fightCtl = fightScreen({
    host: app, cfg, sources, playerSide, readSide, left: settings.left, speed: speed ?? (AUTO ? SPEED : 1),
    makeStage: factory, onTick,
    hooks: {
      ...hooks,
      onFps: (fps) => { aq?.(fps); hooks.onFps?.(fps); },
      onPause: (v) => { if (v) pauseMenu(); },
    },
    onEnd: (r) => { audio.music(null); onEnd(r); },
  });
  aq = autoQuality(fightCtl.stage, settings);
  window.__arena.fightCtl = fightCtl;
  return fightCtl;
}

function pauseMenu() {
  const m = document.createElement('div'); m.className = 'pause-menu';
  m.innerHTML = `<div class="box" role="dialog" aria-label="${t('paused')}"><h2 style="margin:0;text-align:center">${t('paused')}</h2>
    <button class="btnx primary" data-r data-testid="resume">${t('resume')}</button><button class="btnx" data-q>${t('quit')}</button></div>`;
  document.body.append(m);
  m.querySelector('[data-r]').addEventListener('click', () => { m.remove(); fightCtl?.resume(); });
  m.querySelector('[data-q]').addEventListener('click', () => { m.remove(); const back = S().career && !S().career.done ? 'hub' : 'title'; show(back); });
  m.querySelector('[data-r]').focus();
}

function playerSource(skill = 'hard') { return AUTO ? makeAI({ skill, seed: 77 }) : 'human'; }

function careerFight(stake) {
  const c = S().career, diff = S().settings.difficulty;
  const cfg = C.boutConfig(c, diff, 1000);
  const rid = C.currentRival(c);
  startFight({
    cfg, venue: C.venueFor(c),
    sources: [playerSource(), makeAI({ skill: diff, seed: cfg.seed + 5 })],
    onEnd: (r) => {
      const result = { won: r.won, ko: r.fight.fighters[r.won ? 1 : 0].hp <= 0, roundsLost: r.roundWinners.filter((w) => w !== 0).length, counters: r.stats.counters };
      const stakeDelta = C.settleStake(S(), stake, result);
      const { reward } = C.finishBout(S(), result);
      store.save();
      show('careerResult', { ...result, rival: rid, reward, stakeDelta, wins: r.wins, stats: r.stats });
    },
  });
}

function exhibitionFight(a, b, diff, venue, watch) {
  const cfg = { seed: Date.now() & 0xffff, a: { id: a, name: byId(a).name }, b: { id: b, name: byId(b).name, mods: DIFFICULTY[diff] } };
  startFight({
    cfg, venue, readSide: watch ? 'both' : 1,
    sources: [watch ? makeAI({ skill: diff, seed: 3 }) : playerSource(), makeAI({ skill: diff, seed: 4 })],
    onEnd: (r) => {
      const w = r.fight.winner;
      render(`<h2>${t('winnerIs', { name: byId(w === 0 ? a : b).name })}</h2><div class="row"><img class="portrait" src="${portrait(w === 0 ? a : b)}" alt=""><b class="grow">${r.wins[0]} – ${r.wins[1]}</b></div>
        <div class="menu" style="margin-top:16px"><button class="btnx primary" data-again data-testid="again">${t('retry')}</button><button class="btnx" data-home data-testid="home">${t('back')}</button></div>`, {
        '[data-again]': () => exhibitionFight(a, b, diff, venue, watch), '[data-home]': () => show('title'),
      });
      current = { name: 'title', args: [] };
      window.__arena.lastExhibition = { winner: w, wins: r.wins };
    },
  });
}

function dailyFight(d) {
  startFight({
    cfg: dailyConfig(d), venue: ['barn', 'square', 'hill'][d.day % 3],
    sources: [playerSource(), makeAI({ skill: 'normal', seed: d.seed })],
    onEnd: (r) => {
      const score = dailyScore(r.fight, 0), D = S().daily;
      D.played++; const best = score > D.best; if (best) D.best = score;
      S().grains += r.won ? 40 : 10; store.save();
      render(`<h2>${r.won ? '🏆 ' + t('youWin') : '💫 ' + t('youLose')}</h2><p class="story">${t('dailyScore', { s: score })}${best ? ' ⭐' : ''}</p><p>${t('dailyBest', { s: D.best })}</p><p>${t('reward', { n: r.won ? 40 : 10 })}</p>
        <div class="menu"><button class="btnx primary" data-again data-testid="again">${t('retry')}</button><button class="btnx" data-home data-testid="home">${t('back')}</button></div>`, {
        '[data-again]': () => dailyFight(d), '[data-home]': () => show('title'),
      });
      current = { name: 'title', args: [] };
      window.__arena.lastDaily = { score, won: r.won };
    },
  });
}

function tutorialFight(after) {
  const tut = createTutorial();
  const me = S().career?.rooster || 'pepe';
  const cfg = { seed: 11, roundTicks: 60 * 60 * 30, a: { id: me, name: byId(me).name }, b: { id: 'ovidio', name: byId('ovidio').name } };
  let ctl = null, finished = false;
  const finish = () => {
    if (finished) return; finished = true;
    S().tutorialDone = true; store.save(); toast(t('tutorialDone'));
    if (after === 'newcup') show('difficulty'); else show('title');
  };
  ctl = startFight({
    cfg, venue: 'barn', speed: AUTO ? 2 : 1, onTick: (f) => tut.onTick(f),
    sources: [AUTO ? tutorialBot(tut) : 'human', tut.teacher],
    hooks: {
      onEvent: (e) => {
        if (tut.onEvent(e)) { audio.play('good'); if (tut.state.finished) { ctl.hint(''); setTimeout(finish, AUTO ? 50 : 700); } else ctl.hint(L(tut.current().hint)); }
      },
    },
    onEnd: () => finish(),
  });
  ctl.hint(L(tut.current().hint));
  const skip = document.createElement('button'); skip.className = 'btnx'; skip.textContent = t('skip'); skip.dataset.testid = 'skip';
  skip.style.cssText = 'position:absolute;left:calc(10px + var(--sal));top:calc(64px + var(--sat));z-index:3;min-height:44px;font-size:14px;padding:6px 12px';
  skip.addEventListener('click', finish);
  ctl.root.append(skip);
}

/* ============================================================ boot */
export function start() {
  setLang(window.ProjectShell?.getLang?.() || (navigator.language || 'it').slice(0, 2));
  document.documentElement.lang = getLang();
  window.addEventListener('project:langchange', (e) => { setLang(e.detail.lang); document.documentElement.lang = getLang(); rerender(); });
  applySettings();
  document.addEventListener('pointerdown', () => audio.unlock(), { once: true, capture: true });
  document.getElementById('boot')?.remove();
  const go = q.get('screen');
  show(go && SCREENS[go] ? go : 'title');
}
