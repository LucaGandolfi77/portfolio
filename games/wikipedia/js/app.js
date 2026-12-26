// Lemma: screens, game runner, settings.
import * as S from './store.js';
import * as C from './content.js';
import * as G from './core/game.js';
import { Countdown } from './core/timer.js';
import { liveClues } from './core/text.js';
import { fetchExtracts, articleUrl, BATCH } from './live.js';
import { t, num, setLang, getLang } from './i18n.js';
import { h, icon, art, btn, press, tint, refreshTints, show, refit, sheet, closeSheet, sheetOpen, say, enter } from './ui.js';
import { initGlass, scan, setTheme, setStill, setEnabled, setMood, tilt, stats, wake } from './glass.js';
import { setReduced, springEl, isReduced } from './spring.js';
import { setSound, play } from './sound.js';
import { duelRound } from './modes/duel.js';
import { cluesRound } from './modes/clues.js';
import { routeRound } from './modes/route.js';

export const NAME = 'Lemma';
const ROUND = { duel: duelRound, clues: cluesRound, route: routeRound };
const TODAY = () => G.dayKey();
const st = S.load();
const save = () => S.save(st);
const root = document.documentElement;
let game = null; // the running game, to stop its clock when leaving

// ---------- look ----------
const mq = { dark: matchMedia('(prefers-color-scheme: dark)'), motion: matchMedia('(prefers-reduced-motion: reduce)'), clear: matchMedia('(prefers-reduced-transparency: reduce)') };
function applyLook() {
  const s = st.settings;
  const dark = s.theme === 'dark' || (s.theme === 'auto' && mq.dark.matches);
  root.dataset.theme = dark ? 'dark' : 'light';
  const calm = s.glass === 'calm' || mq.clear.matches;
  root.dataset.glassMode = calm ? 'calm' : 'full';
  const still = s.motion === 'reduced' || mq.motion.matches;
  setReduced(still); setStill(still); setTheme(dark); setEnabled(!calm); setSound(s.sound); setLang(s.lang);
  for (const m of document.querySelectorAll('meta[name="theme-color"]')) { m.content = dark ? '#071a21' : '#f3ede3'; }
  refreshTints();
}
for (const m of Object.values(mq)) m.addEventListener?.('change', applyLook);
function onTilt(e) { if (e.beta !== null) tilt(e.beta, e.gamma); }
async function setTilt(on) {
  removeEventListener('deviceorientation', onTilt);
  if (!on) return true;
  const D = window.DeviceOrientationEvent;
  if (D?.requestPermission) { try { if (await D.requestPermission() !== 'granted') return false; } catch { return false; } }
  addEventListener('deviceorientation', onTilt); return true;
}
const MOODS = { duel: [0.95, 0.55, 0.35], clues: [0.30, 0.70, 0.62], route: [0.42, 0.55, 0.95], daily: [0.95, 0.75, 0.30], home: [0.55, 0.70, 0.65] };

// ---------- home ----------
function home() {
  leave();
  setMood(MOODS.home);
  const best = (k) => { const r = st.records[k + (st.settings.timer ? '+timer' : '')]; return r ? h('small', { text: t('best', { s: `${num(r.score)}/${num(r.max)}` }) }) : null; };
  const card = (k, img, big) => press(h('button', { class: `card${big ? ' big' : ''}`, type: 'button', 'data-glass': true, 'data-mode': k, onclick: () => { play('tap'); begin(k); } },
    art(img), h('div', {}, h('h2', { text: t(k) }), h('p', { text: k === 'daily' && st.daily[TODAY()] ? t('dailyDone', { s: st.daily[TODAY()].score }) : t(k + 'Sub') }), k === 'daily' ? null : best(k))));
  show(h('section', { class: 'screen home' },
    h('header', {}, h('h1', { tabindex: '-1', text: NAME }), h('p', { 'data-glass': true, text: t('tagline') })),
    h('div', { class: 'cards' }, card('daily', 'daily', true), card('duel', 'everyday'), card('clues', 'history'), card('route', 'space')),
    h('div', { class: 'row' }, btn(t('collection'), () => collection(), { ic: 'grid' }), btn('', () => settings(), { ic: 'gear', aria: t('settings') }), btn('', () => { location.href = '../../games.html'; }, { ic: 'out', aria: t('portfolio') }))));
}

// ---------- games ----------
function begin(kind) {
  if (kind === 'daily' || st.seen[kind]) return start(kind);
  st.seen[kind] = 1; save(); how(kind, () => start(kind));
}
function how(kind, go) {
  const dlg = sheet(t(kind), [art({ duel: 'everyday', clues: 'history', route: 'space' }[kind], 'hero'), h('ol', { class: 'how' }, t(kind + 'How').map((x) => h('li', { text: x })))],
    { actions: [btn(go ? t('start') : t('close'), () => { closeSheet(); go?.(); }, { glass: false, cls: 'solid' })] });
  dlg.querySelector('.sheet-foot button').focus();
}
const seedNow = () => `${Date.now()}-${Math.random()}`;

async function rounds(kind) {
  const lang = getLang(), avoid = new Set(st.recent), related = C.related(lang), seed = seedNow();
  if (kind === 'duel') return G.buildDuels(C.ATLAS, C.views[lang], seed, G.DUEL_STEPS, { avoid }).map((d) => ({ kind, d }));
  if (kind === 'route') {
    const graph = C.graph(lang), out = [], used = new Set(avoid);
    for (const par of [2, 3, 4]) { const r = G.buildRoute(graph, par, seed + par, used); if (r) { used.add(r.from); out.push({ kind, d: { ...r, graph } }); } }
    return out;
  }
  if (kind === 'clues') {
    const own = G.buildClues(C.CORE, seed, 5, { avoid, related }).map((d) => ({ kind, d }));
    if (st.settings.live && navigator.onLine) {
      // two of the five come from the live text of lesser known articles
      const picks = G.buildClues(C.EXTRA, seed, 6, { avoid, related });
      const texts = await fetchExtracts(lang, picks.map((p) => C.articleTitle(p.article.id, lang)).slice(0, BATCH), { timeout: 2500 });
      let slot = 1;
      for (const p of picks) {
        const row = texts.get(C.articleTitle(p.article.id, lang));
        const live = row && liveClues(row.text, lang, ...C.names(p.article.id, lang));
        if (!live) continue;
        own[slot] = { kind, d: { ...p, options: G.buildOptions(p.article, C.ATLAS, seed, related), live } };
        slot += 2; if (slot > 3) break;
      }
    }
    return own;
  }
  const day = G.buildDaily(TODAY(), { core: C.CORE, atlas: C.ATLAS, views: C.views, graph: C.graph('both'), related: C.related('en') });
  return [...day.duels.map((d) => ({ kind: 'duel', d })), ...day.clues.map((d) => ({ kind: 'clues', d })), ...(day.route ? [{ kind: 'route', d: { ...day.route, graph: C.graph('both') } }] : [])];
}

async function start(kind) {
  leave();
  const me = game = { kind, over: false, results: [], added: [], timed: st.settings.timer && kind !== 'daily', stop: () => 0 };
  setMood(MOODS[kind]);
  const list = await rounds(kind);
  if (me.over || game !== me) return;
  const dots = h('span', { class: 'dots', role: 'img' }), sum = h('span', { text: '0' });
  const bar = h('i'), time = h('div', { class: 'time', hidden: !me.timed }, bar), stage = h('div', { class: 'stage' });
  const screen = h('section', { class: 'screen game' }, h('div', { class: 'bar' }, btn('', () => home(), { ic: 'back', aria: t('home') }), h('div', { class: 'mid', 'data-glass': true }, dots, sum),
    btn('', () => how(list[me.results.length]?.kind || list[0].kind), { ic: 'hint', aria: t('how') })), time, stage);

  for (let i = 0; i < list.length; i++) {
    const { kind: k, d } = list[i];
    dots.replaceChildren(...list.map((_, j) => h('i', { class: j < i ? (me.results[j].right ? 'on' : 'miss') : j === i ? 'now' : '' })));
    dots.setAttribute('aria-label', t('step', { a: i + 1, b: list.length }));
    setMood(MOODS[k]);
    let cd = null, tick = 0;
    const ctx = {
      mount(el) { stage.replaceChildren(el); if (screen.isConnected) { refit(screen); refreshTints(screen); enter([...el.querySelectorAll('[data-glass]')]); } else show(screen); el.querySelector('h2')?.focus({ preventScroll: true }); },
      rescan() { refit(screen); },
      clock(late) {
        if (!me.timed) return;
        cd = new Countdown(G.TIME[k]);
        tick = setInterval(() => {
          if (document.hidden || sheetOpen()) { cd.pause(); return; }
          cd.start(); bar.style.transform = `scaleX(${cd.ratio()})`;
          if (cd.expired) { clearInterval(tick); late(); }
        }, 100);
        me.stop = () => clearInterval(tick);
      },
      stop() { clearInterval(tick); const r = cd ? cd.ratio() : 0; cd?.pause(); return r; },
      /** Shows points and the dot at once, together with the answer. */
      mark(right, score) {
        sum.textContent = num(me.results.reduce((s, x) => s + x.score, score));
        dots.children[i].className = right ? 'now on' : 'now miss';
      },
      verdict(right, title, body, a, next) {
        const lang = getLang();
        const go = btn(i + 1 < list.length ? t('next') : t('finish'), next, { ic: 'next', glass: false, cls: 'solid' });
        // on short screens only the text scrolls: the title and the buttons always stay in view
        const why = h('div', { class: 'why' }, body);
        const el = h('section', { class: 'verdict', 'data-glass': true }, h('h2', {}, icon(right ? 'check' : 'cross'), title), why,
          h('div', { class: 'row' }, h('a', { class: 'btn plain', href: articleUrl(lang, C.articleTitle(a.id, lang)), target: '_blank', rel: 'noopener' }, t('read')), go));
        if (!isReduced()) springEl(el, { y: 60, o: 0 }, { y: 0, o: 1 }, { stiffness: 220, damping: 20 });
        setTimeout(() => {
          if (!go.isConnected) return;
          if (why.scrollHeight > why.clientHeight + 1) why.tabIndex = 0; // reachable from the keyboard
          go.focus({ preventScroll: true });
        }, 60);
        return el;
      }
    };
    const r = await ROUND[k](ctx, d);
    if (me.over) return;
    me.results.push(r);
    me.added.push(...S.discover(st, r.ids, TODAY())); save();
  }
  results(me);
}
function leave() { if (game) { game.over = true; game.stop(); game = null; } closeSheet(); }

function results(me) {
  const lang = getLang(), score = me.results.reduce((s, r) => s + r.score, 0), max = me.results.reduce((s, r) => s + r.max, 0);
  let best = false;
  if (me.kind === 'daily') { if (!st.daily[TODAY()]) st.daily[TODAY()] = { score, max }; } else best = S.record(st, me.kind + (me.timed ? '+timer' : ''), score, max, TODAY());
  save(); game = null; play('end');
  const p = score / max, ids = [...new Set(me.results.flatMap((r) => r.ids))], fresh = new Set(me.added);
  const big = h('b', { text: num(score) });
  const acts = [btn(t('home'), () => home()), btn(t('again'), () => start(me.kind), { kind: 'primary' })];
  if (me.kind === 'daily') acts.unshift(btn(t('share'), (e) => share(me, score, e.currentTarget), { ic: 'share' }));
  show(h('section', { class: 'screen long results' },
    h('div', { class: 'score', 'data-glass': true }, h('h1', { class: 'sr-only', tabindex: '-1', text: `${t('results')}: ${score} ${t('of')} ${max}` }), big, h('p', { text: `${t('of')} ${num(max)} ${t('points')}` }),
      h('p', {}, h('strong', { text: best ? t('newBest') + '. ' : '' }), t(p >= 0.9 ? 'r3' : p >= 0.65 ? 'r2' : p >= 0.35 ? 'r1' : 'r0'))),
    h('div', { class: 'row' }, acts),
    h('div', { class: 'panel', 'data-glass': true }, h('h2', { text: t('discovered') }), fresh.size ? h('p', { class: 'muted', text: t('newOnes', { n: fresh.size }) }) : null,
      h('ul', { class: 'found' }, ids.map((id) => h('li', {}, h('button', { class: 'entry', type: 'button', onclick: () => detail(id) }, art(C.BY_ID.get(id).cat), h('span', {}, C.BY_ID.get(id)[lang].label, fresh.has(id) ? h('em', { text: lang === 'it' ? 'nuova' : 'new' }) : null)))))),
    me.kind === 'duel' || me.kind === 'daily' ? h('p', { class: 'panel muted', 'data-glass': true, text: t('period') }) : null));
}
async function share(me, score, button) {
  const by = (k) => me.results.filter((r) => r.kind === k), ro = by('route')[0];
  const text = G.shareText({ name: NAME, number: G.dayNumber(TODAY()), duels: by('duel').map((r) => r.right), clues: by('clues').map((r) => r.clues), route: ro?.right ? { moves: ro.moves, par: ro.par } : null, score,
    url: location.origin.startsWith('http') ? location.origin + location.pathname.replace(/index\.html$/, '') : '', words: { duel: t('duel'), clues: t('clues'), route: t('route'), points: t('points') } });
  try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); button.lastChild.textContent = t('copied'); say(t('copied')); } catch { sheet(t('share'), [h('textarea', { rows: 7, readonly: true, style: 'width:100%;font:16px var(--sans);padding:12px;border-radius:14px' }, text)]); }
}

// ---------- collection ----------
function collection() {
  leave(); setMood(MOODS.clues);
  const lang = getLang(), n = Object.keys(st.found).filter((id) => C.BY_ID.has(id)).length;
  show(h('section', { class: 'screen long' },
    h('div', { class: 'bar' }, btn('', () => home(), { ic: 'back', aria: t('home') }), h('div', { class: 'mid', 'data-glass': true }, h('h1', { tabindex: '-1', style: 'font-size:22px', text: t('collection') }), h('span', { text: `${n}/${C.ATLAS.length}`, 'aria-label': t('found', { a: n, b: C.ATLAS.length }) }))),
    h('p', { class: 'panel', 'data-glass': true, text: t('collectionSub') }),
    C.CATEGORIES.map((cat) => {
      const list = C.ATLAS.filter((a) => a.cat === cat), got = list.filter((a) => st.found[a.id]);
      return h('section', { class: 'panel', 'data-glass': true }, h('div', { class: 'shelf-head' }, art(cat), h('h2', { text: t('catalog')[cat] }), h('span', { text: `${got.length}/${list.length}` })),
        h('div', { class: 'shelf' }, got.map((a) => h('button', { type: 'button', onclick: () => detail(a.id), text: a[lang].label })), got.length < list.length ? h('div', { text: `${list.length - got.length} · ${t('unknown')}` }) : null));
    })), { stagger: false });
}
function detail(id) {
  const lang = getLang(), a = C.BY_ID.get(id), title = C.articleTitle(id, lang), url = articleUrl(lang, title);
  const live = h('div', { style: 'display:grid;gap:8px' });
  const load = btn(t('load'), async () => {
    load.disabled = true; load.lastChild.textContent = t('loading');
    const row = (await fetchExtracts(lang, [title])).get(title);
    if (!row) { load.disabled = false; load.lastChild.textContent = t('load'); live.replaceChildren(h('p', { class: 'muted', role: 'status', text: t('offline') }), load); return; }
    const cut = row.text.length > 620 ? row.text.slice(0, row.text.lastIndexOf(' ', 600)) + '…' : row.text;
    live.replaceChildren(h('h3', { text: t('extract') }), h('p', { class: 'live-text', text: cut }), h('p', { class: 'muted' }, t('credit') + ' ', h('a', { href: 'https://creativecommons.org/licenses/by-sa/4.0/', target: '_blank', rel: 'noopener', text: 'CC BY-SA 4.0' }), ' · ', h('a', { href: `https://${lang}.wikipedia.org/w/index.php?title=${encodeURIComponent(title.replace(/ /g, '_'))}&action=history`, target: '_blank', rel: 'noopener', text: t('authors') })));
  }, { glass: false, cls: 'plain' });
  live.append(load);
  const links = C.linksOf(id, lang).filter((x) => st.found[x]).slice(0, 8), v = C.views[lang](id);
  sheet(a[lang].label, [art(a.cat, 'hero'), h('p', { text: a[lang].line }), C.factOf(id, lang) ? h('p', { text: C.factOf(id, lang) }) : null, v ? h('p', { class: 'muted', text: t('views', { n: num(v) }) }) : null,
    links.length ? h('div', {}, h('p', { class: 'muted', text: t('linksTo') }), h('div', { class: 'chips' }, links.map((x) => h('span', { text: C.BY_ID.get(x)[lang].label })))) : null, live],
  { actions: [h('a', { class: 'btn solid', href: url, target: '_blank', rel: 'noopener' }, icon('out'), t('read'))] });
}

// ---------- settings ----------
function settings() {
  const s = st.settings;
  const redraw = () => { save(); applyLook(); home(); settings(); };
  const seg = (label, key, opts) => h('div', { class: 'set' }, h('span', { text: label }), h('div', { class: 'seg', role: 'group', 'aria-label': label }, opts.map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String(s[key] === v), onclick: () => { s[key] = v; if (key === 'lang') { try { localStorage.setItem('site_lang', v); localStorage.setItem('lang', v); } catch { /* private mode */ } } redraw(); }, text: l }))));
  const sw = (label, sub, key, before) => {
    const b = h('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': String(s[key]), 'aria-label': label, onclick: async () => {
      const v = !s[key]; if (before && !(await before(v))) { note.textContent = t('tiltNo'); return; }
      s[key] = v; b.setAttribute('aria-checked', String(v)); save(); applyLook(); } }, h('i'));
    const note = h('small', { text: sub || '' });
    return h('div', { class: 'set' }, h('span', {}, label, note), b);
  };
  const old = S.oldRecords();
  sheet(t('settings'), [
    h('div', {}, seg(t('sLang'), 'lang', [['it', 'Italiano'], ['en', 'English']]), seg(t('sTheme'), 'theme', [['auto', t('auto')], ['light', t('light')], ['dark', t('dark')]]),
      seg(t('sGlass'), 'glass', [['full', t('full')], ['calm', t('calm')]]), seg(t('sMotion'), 'motion', [['auto', t('auto')], ['reduced', t('reduced')]]),
      sw(t('sTimer'), t('sTimerSub'), 'timer'), sw(t('sSound'), '', 'sound'), sw(t('sLive'), t('sLiveSub'), 'live'),
      'DeviceOrientationEvent' in window && matchMedia('(pointer: coarse)').matches ? sw(t('sTilt'), t('sTiltSub'), 'tilt', setTilt) : null),
    old.length ? h('section', {}, h('h3', { text: t('old') }), h('p', { class: 'muted', text: t('oldSub') }), h('div', { class: 'chips' }, old.map((r) => h('span', { text: `${r.mode} · ${r.preset}: ${num(r.score)}` })))) : null,
    h('section', {}, h('h3', { text: t('about') }), h('p', { class: 'muted', text: t('aboutText') }), h('p', { class: 'muted', text: t('period') }))
  ]);
}

// ---------- start ----------
initGlass(document.getElementById('glass'));
applyLook();
home();
if (st.settings.tilt) addEventListener('pointerup', () => setTilt(true), { once: true });
let rs = 0;
addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => refit(), 120); });
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !new URLSearchParams(location.search).has('nosw')) navigator.serviceWorker.register('./sw.js').catch(() => {});
// for the automated tests: read-only
window.__lemma = { stats, state: () => structuredClone(st), game: () => game && { kind: game.kind, results: game.results }, content: C, core: G };
