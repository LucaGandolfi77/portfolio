/* DOM helpers and every 2D screen: title, hub (town map), dialogue, quiz, menu panels. */
import { t, i18n } from './strings.js';
import { CAST, LINKS, THRESH } from './data/cast.js';
import { STAT_IDS, STAT_ICON, STAT_COLOR, statLevel, statProgress } from './data/stats.js';
import { LOC_POS, CLUBS } from './data/activities.js';
import { ITEMS } from './data/items.js';
import * as CAL from './calendar.js';
import * as SIM from './sim.js';
import { IT_LINES } from './story-it.js';
import * as AUDIO from './music.js';

export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v; else if (k === 'html') el.innerHTML = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; } } else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
  return el;
}
const root = () => $('#ui');
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const nameOf = (id, s) => id === 'me' ? (s?.name || 'You') : (CAST[id]?.short || CAST[id]?.name || id);
export const loc = (text) => (i18n.getLang() === 'it' && IT_LINES[text]) || text;   // story line -> Italian if translated

export function wipe() { const w = $('#wipe'); if (reduced()) return Promise.resolve(); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); return new Promise((r) => setTimeout(r, 300)); }
export async function screen(node, { instant = false } = {}) {
  if (!instant) await wipe();
  document.body.classList.remove('in3d');
  root().replaceChildren(node);
  return node;
}
export function toast(msg, cls = '') { const el = h('div', { class: 'toast ' + cls }, msg); $('#toasts').append(el); setTimeout(() => el.remove(), 3200); }

/* ---------- portraits ---------- */
const SKIN = { me: '#e8b88a', tank: '#a5673f', priya: '#b97b52', raven: '#e9c9ad', amara: '#6a3f2a', bea: '#f0c9a4', abe: '#8a5a3a', ortega: '#c98e63', scrap: '#e8863a', coach: '#d8a47a', brock: '#e6b894', vivian: '#f1d2b8', dunbar: '#e0b28e', mom: '#e9bf9b', crane: '#e9c9a8', theo: '#ecd0b0', dani: '#7a4a30', hale: '#d9a47a' };
const HAIR = { me: '#3a2a1c', tank: '#1a1410', priya: '#150f12', raven: '#0e0e16', amara: '#1a110c', bea: '#e0b050', abe: '#c8c8c8', ortega: '#3a1d14', scrap: '#c95e1a', coach: '#5a4430', brock: '#b88a40', vivian: '#6a1d2f', dunbar: '#b8b8b8', mom: '#6a4430', crane: '#8a6a3a', theo: '#14110f', dani: '#1a110c', hale: '#8a8a8a' };
export function fallbackSVG(id) {
  const c = CAST[id]?.color || '#888', sk = SKIN[id] || '#e0b090', hr = HAIR[id] || '#222', ini = (CAST[id]?.short || CAST[id]?.name || '?')[0];
  const mascot = id === 'scrap';
  return `<svg viewBox="0 0 120 160" xmlns="http://www.w3.org/2000/svg"><path d="M10 160 Q12 112 60 106 Q108 112 110 160Z" fill="${c}"/><path d="M52 104h16v14h-16z" fill="${sk}"/>` +
    (mascot ? `<ellipse cx="60" cy="62" rx="44" ry="40" fill="${sk}"/><path d="M22 36 L30 8 L48 30Z M98 36 L90 8 L72 30Z" fill="${hr}"/><circle cx="44" cy="58" r="9" fill="#fff"/><circle cx="76" cy="58" r="9" fill="#fff"/><circle cx="46" cy="59" r="4.5" fill="#111"/><circle cx="74" cy="59" r="4.5" fill="#111"/><path d="M52 78 Q60 86 68 78" stroke="#111" stroke-width="3" fill="none"/>` :
    `<ellipse cx="60" cy="64" rx="30" ry="36" fill="${sk}"/><path d="M28 62 Q26 20 60 20 Q94 20 92 62 Q80 40 60 42 Q40 40 28 62Z" fill="${hr}"/><circle cx="48" cy="68" r="4" fill="#111"/><circle cx="72" cy="68" r="4" fill="#111"/><path d="M50 84 Q60 91 70 84" stroke="#111" stroke-width="3" fill="none" stroke-linecap="round"/>`) +
    `<text x="60" y="150" text-anchor="middle" font-family="Arial Black,sans-serif" font-size="22" fill="rgba(255,255,255,.85)">${ini}</text></svg>`;
}
export function portrait(id, cls = '') {
  const box = h('div', { class: cls });
  const img = new Image(); img.alt = ''; img.decoding = 'async'; img.src = `art/portraits/${id}.png`;
  img.onerror = () => { box.innerHTML = fallbackSVG(id); };
  box.append(img); return box;
}
export function avatar(id) { const a = h('div', { class: 'avatar', style: { '--bg': (CAST[id]?.color || '#999') + '55' } }); a.append(portrait(id)); return a; }

/* ---------- dialogue ---------- */
let skipping = false;
export function dialog(lines, { s, title = '', bg = null, onEvent = null } = {}) {
  return new Promise((resolve) => {
    const ui = root(), pts = { total: 0 };
    const dlg = h('div', { id: 'dlg' }, h('div', { class: 'scenebg', style: bg ? { '--bg': bg } : {} }));
    if (title) dlg.append(h('div', { class: 'title' }, loc(title)));
    ui.append(dlg);
    let i = 0, port = null, side = 0;
    const speed = s?.settings?.fast ? 6 : 18;
    let cur = null;                                        // the active line: { adv(), full() }
    const onKey = (e) => {
      if (!cur) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cur.adv(); }
      else if (e.key === 'Escape') { skipping = true; cur.full(); }
      else if (/^[1-4]$/.test(e.key)) dlg.querySelectorAll('.choices .btn')[Number(e.key) - 1]?.click();
    };
    document.addEventListener('keydown', onKey);
    const finish = () => { document.removeEventListener('keydown', onKey); dlg.remove(); resolve(pts); };
    const step = () => {
      cur = null;
      if (i >= lines.length) return finish();
      const ln = lines[i++];
      if (ln.c) return choose(ln.c);
      if (ln.dance || ln.feast || ln.val || ln.trip || ln.gig || ln.crane) { Promise.resolve(onEvent ? onEvent(ln) : null).then(step); return; }
      showLine(ln);
    };
    function showLine([who, text, mood]) {
      const txt = loc(text).replace('{name}', s?.name || 'Alex');
      dlg.querySelectorAll('.port,.say,.choices').forEach((n) => n.remove());
      if (who) { side = who === 'me' ? 1 : 0; port = h('div', { class: 'port' + (side ? ' right' : '') + (mood ? ' m-' + mood : '') }); port.append(portrait(who)); dlg.append(port); }
      const nm = who ? nameOf(who, s) : '';
      const tx = h('div', { class: 'tx' + (!who ? ' narr' : '') });
      const box = h('div', { class: 'say', role: 'button', tabindex: '0', 'aria-label': t('next') }, nm ? h('div', { class: 'nm' }, nm) : null, tx, h('div', { class: 'more' }, '▼'));
      dlg.append(box);
      let n = 0, done = false, used = false, timer = null;
      const full = () => { clearInterval(timer); tx.textContent = txt; done = true; };
      const adv = () => { if (used) return; if (!done) { full(); return; } used = true; clearInterval(timer); step(); };
      cur = { adv, full };
      if (reduced() || skipping) full(); else timer = setInterval(() => { n += 2; tx.textContent = txt.slice(0, n); if (n >= txt.length) { clearInterval(timer); done = true; } }, 1000 / speed);
      box.addEventListener('click', adv);
      AUDIO.sfx('talk');
    }
    function choose(opts) {
      dlg.querySelectorAll('.choices').forEach((n) => n.remove());
      const wrap = h('div', { class: 'choices' });
      let used = false;
      opts.forEach(([text, p, reply], k) => {
        wrap.append(h('button', { class: 'btn', onclick: () => { if (used) return; used = true; pts.total += p || 0; AUDIO.sfx('pick'); if (reply) lines.splice(i, 0, reply); wrap.remove(); step(); } }, `${k + 1}. `, loc(text)));
      });
      dlg.append(wrap); wrap.firstChild?.focus?.();
    }
    skipping = false; step();
  });
}

/* ---------- title / name entry ---------- */
export function titleScreen({ hasSave, hasLegacy, onNew, onContinue, onSettings, onPlus, onHelp }) {
  const sc = h('section', { class: 'screen', id: 's-title' },
    h('div', { class: 'logo' }, h('span', { class: 'a' }, 'After'), h('span', { class: 'b' }, 'Bell')),
    h('div', { class: 'bell', 'aria-hidden': 'true' }, '🔔'),
    h('div', { class: 'tag' }, t('tagline')),
    h('div', { class: 'menu stack' },
      hasSave ? h('button', { class: 'btn', onclick: onContinue }, t('cont')) : null,
      hasLegacy ? h('button', { class: 'btn', onclick: onPlus }, t('plus.start')) : null,
      h('button', { class: hasSave ? 'btn alt' : 'btn', onclick: onNew }, t('play')),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn pale', onclick: onHelp }, t('tut.open')), h('button', { class: 'btn pale', onclick: onSettings }, t('settings')))),
    h('div', { class: 'credit' }, t('credits')));
  return sc;
}
export function nameScreen(onStart) {
  const inp = h('input', { class: 'field', maxlength: '12', value: '', placeholder: t('name_default'), 'aria-label': t('name_prompt'), autocomplete: 'off' });
  const go = () => onStart((inp.value.trim() || t('name_default')));
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  return h('section', { class: 'screen pad' }, h('div', { class: 'center stack', style: { margin: 'auto' } },
    h('h2', { class: 'display', style: { fontSize: 'clamp(28px,8vw,44px)', color: 'var(--navy)' } }, t('name_prompt')), inp,
    h('button', { class: 'btn alt', onclick: go }, t('start'))));
}

/* ---------- hub: the town map ---------- */
const SLOT_TINT = { morning: 'rgba(255,230,160,.18)', after: 'rgba(255,190,90,.20)', afternoon: 'rgba(255,225,150,.12)', evening: 'rgba(30,40,110,.38)' };
function mapSVG(inf) {
  const fall = inf.season === 'fall', winter = inf.season === 'winter';
  const grass = winter ? '#e9f0f4' : fall ? '#c9d38a' : '#a9d27a', leaf = winter ? '#d7e2ea' : fall ? ['#e0742c', '#d9a02a', '#b8432a'] : ['#4a9a55', '#5eb06a', '#3d8a4a'];
  const tree = (x, y, k) => `<circle cx="${x}" cy="${y}" r="3.1" fill="${Array.isArray(leaf) ? leaf[k % 3] : leaf}" stroke="#14233f" stroke-width=".4"/>`;
  const trees = [[8, 10], [22, 36], [38, 62], [62, 12], [92, 40], [64, 64], [30, 92], [90, 90], [6, 58], [58, 92], [74, 34], [40, 8]].map(([x, y], k) => tree(x, y, k)).join('');
  const bld = (x, y, w, hh, c, roof) => `<g><rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${c}" stroke="#14233f" stroke-width=".6"/><path d="M${x - 1} ${y} L${x + w / 2} ${y - 5} L${x + w + 1} ${y}Z" fill="${roof}" stroke="#14233f" stroke-width=".6"/></g>`;
  const snow = winter ? '<rect width="100" height="100" fill="rgba(255,255,255,.28)"/>' : '';
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="100" fill="${grass}"/>
    <path d="M-5 70 C 20 60, 35 78, 55 70 S 90 62, 110 70 L110 80 C 90 74, 70 84, 55 80 S 20 70, -5 80Z" fill="#7cc1e6" stroke="#14233f" stroke-width=".5"/>
    <path d="M0 45 H100 M50 20 V100 M20 52 V78 M80 22 V60" stroke="#d8cfb8" stroke-width="4" fill="none"/><path d="M0 45 H100 M50 20 V100" stroke="#8a8272" stroke-width=".4" stroke-dasharray="2 2" fill="none"/>
    ${trees}${bld(43, 22, 14, 9, '#b6452f', '#14233f')}${bld(14, 46, 12, 6, '#f2d27a', '#c4412b')}${bld(74, 46, 12, 6, '#7fb3d6', '#14233f')}${bld(66, 70, 16, 7, '#e8c0b0', '#14233f')}${bld(24, 11, 12, 5, '#d9c9a0', '#6a4a3a')}${bld(80, 15, 11, 6, '#e8e0cf', '#c4412b')}
    <ellipse cx="14" cy="80" rx="8" ry="4" fill="#9fe1ff" stroke="#14233f" stroke-width=".5"/>${snow}</svg>`;
}
export function hubScreen(s, acts, handlers) {
  const inf = SIM.infoOf(s), slot = SIM.slotOf(s), hol = inf.holiday;
  const byLoc = {};
  for (const a of acts) (byLoc[a.loc] = byLoc[a.loc] || []).push(a);
  const wx = { clear: '☀️', cloudy: '☁️', rain: '🌧️', snow: '❄️' }[inf.weather];
  const dueIn = Object.entries(CAL_DEADLINES(s)).map(([k, v]) => ({ k, v })).sort((a, b) => a.v.days - b.v.days)[0];
  const head = h('div', { class: 'datebar' },
    h('div', { class: 'dateplate' }, h('span', { class: 'm' }, t('mon3.' + CAL.MONTHS[inf.month - 1])), h('span', { class: 'd' }, String(inf.date)), h('span', { class: 'w' }, t('dows.' + inf.dowName))),
    h('div', { class: 'slotplate' }, h('b', null, t('slot.' + slot)), h('span', null, `${wx} ${t('weather.' + inf.weather)} · ${t('season.' + inf.season)}${hol ? ' · ' + t('holiday.' + hol.id) : ''}`)));
  const chips = h('div', { class: 'chips' }, h('span', { class: 'chip gold' }, `$${s.money}`), h('span', { class: 'chip' }, t('stamp', { n: s.day + 1 })),
    inf.exam ? h('span', { class: 'chip red' }, t('exam.' + inf.exam)) : null,
    dueIn ? h('span', { class: 'chip red' }, `⏳ ${t('dg.' + dueIn.k)}: ${dueIn.v.days}d`) : null);
  const map = h('div', { class: 'mapwrap', style: { filter: slot === 'evening' ? 'brightness(.78) saturate(.9)' : '' } }, h('div', { html: mapSVG(inf) }),
    h('div', { style: { position: 'absolute', inset: 0, background: SLOT_TINT[slot], pointerEvents: 'none' } }));
  for (const [id, pos] of Object.entries(LOC_POS)) {
    const list = byLoc[id] || [];
    const has = list.some((a) => a.ok && (a.kind === 'link' || a.kind === 'dungeon' || a.ready));
    const pin = h('button', { class: 'pin' + (has ? ' has' : '') + (!list.length ? ' dim' : '') + (list.some((a) => a.kind === 'dungeon' && a.deadline) ? ' alert' : ''), style: { left: pos[0] + '%', top: pos[1] + '%' }, onclick: () => handlers.place(id, list) }, t('locs.' + id));
    map.append(pin);
  }
  const bar = h('div', { class: 'bottombar' }, h('button', { class: 'btn pale', onclick: handlers.menu }, '📱 ' + t('menu.phone')), h('button', { class: 'btn pale', onclick: handlers.calendar }, '🗓 ' + t('menu.calendar')), h('button', { class: 'btn pale', onclick: handlers.store }, '🛒 ' + t('menu.shop')));
  return h('section', { class: 'screen' }, h('div', { class: 'stripe' }), head, chips, map, bar);
}
function CAL_DEADLINES(s) {
  const out = {}, today = CAL.isoOfDay(s.day);
  for (const id of ['gym', 'cafe', 'aud', 'field', 'stacks', 'tower', 'deep', 'studio']) {
    const d = DUNG[id]; if (!d || !s.flags[d.openFlag] || s.flags[d.bossFlag]) continue;
    out[id] = { days: Math.max(0, CAL.dayOfISO(d.deadline) - CAL.dayOfISO(today)) };
  }
  return out;
}
import { DUNGEONS as DUNG } from './data/dungeons.js';
export const deadlines = CAL_DEADLINES;

export function actLabel(a, s) {
  const [k, arg] = a.id.split(':');
  if (k === 'dungeon') return t('dg.' + arg);
  if (k === 'job') return t('jobn.' + arg);
  if (k === 'club') return t('act.club') + ' · ' + t('club.' + arg);
  if (k === 'free') return t('freen.' + arg);
  if (k === 'link') return t('act.hangout', { name: CAST[arg].short });
  if (k === 'clubs') return t('act.clubs_join');
  if (k === 'remix') return t('act.remix');
  return a.id;
}
export function actDetail(a) {
  const bits = [];
  if (a.gains) bits.push(Object.entries(a.gains).map(([k, n]) => `${STAT_ICON[k]} ${t('stat.' + k)} +${n}`).join('  '));
  if (a.pay) bits.push(`💵 $${a.pay}`);
  if (a.cost) bits.push(`−$${a.cost}`);
  if (a.deadline) bits.push('⏳ ' + a.deadline.slice(5));
  if (a.note) bits.push(a.note);
  if (a.kind === 'link') bits.push(a.ready ? '⭐ ' + t('link.ready') : `${t('link.rank')} ${a.rank}`);
  return bits.join('  ·  ');
}
/** A yes/no question in the game's own style (instead of the browser's native dialog). Resolves true or false. */
export function ask(question, yesLabel = t('yes'), noLabel = t('no')) {
  return new Promise((res) => { let done = false; const end = (v) => { if (!done) { done = true; res(v); } };
    const close = sheet(question, [{ label: yesLabel, alt: true, run: () => end(true) }, { label: noLabel, run: () => end(false) }], () => end(false), { back: false }); void close; });
}
export function sheet(titleText, actions, onClose, { back = true } = {}) {
  const host = root().firstChild;
  const veil = h('div', { class: 'veil', onclick: () => { close(); onClose?.(); } });
  const box = h('div', { class: 'sheet', role: 'dialog', 'aria-label': titleText }, h('h2', { class: 'display' }, titleText));
  const close = () => { veil.remove(); box.remove(); };
  for (const a of actions) {
    box.append(h('button', { class: 'btn' + (a.ok === false ? ' off' : '') + (a.alt ? ' alt' : ''), disabled: a.ok === false, onclick: () => { close(); a.run(); } },
      a.label, a.tag ? h('span', { class: 'tag' + (a.red ? ' red' : '') }, a.tag) : null, a.detail ? h('small', null, a.detail) : null));
  }
  if (back) box.append(h('button', { class: 'btn pale', onclick: () => { close(); onClose?.(); } }, t('back')));
  host.append(veil, box);
  return close;
}

/* ---------- quiz ---------- */
export function quizScreen({ title, q, options, hide = null, header = '' }) {
  return new Promise((resolve) => {
    const stack = h('div', { class: 'center stack' }, header ? h('div', { class: 'chip red' }, header) : null, h('div', { class: 'chip gold' }, title), h('div', { class: 'quizq' }, q));
    options.forEach((o, i) => stack.append(h('button', { class: 'btn' + (hide === i ? ' off' : ''), disabled: hide === i, onclick: () => resolve(i) }, `${'ABC'[i]}.  `, o)));
    const sc = h('section', { class: 'screen pad' }, h('div', { class: 'stripe' }), stack);
    screen(sc);
  });
}
export function noticeScreen(big, text, label = t('ok')) {
  return new Promise((resolve) => screen(h('section', { class: 'screen pad' }, h('div', { class: 'center', style: { margin: 'auto' } },
    h('div', { class: 'bigcard' }, h('div', { class: 'g' }, big), h('p', null, text)), h('button', { class: 'btn alt', onclick: resolve }, label)))));
}

/* ---------- menu panels ---------- */
export function menuScreen(s, ctx, tab = 'stats') {
  const body = h('div', { class: 'panelbody' });
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const names = ['stats', 'links', 'party', 'echoes', 'yearbook', 'journal', 'items', 'calendar', 'options'];
  const sc = h('section', { class: 'screen' }, h('div', { class: 'panelhead' }, h('h2', null, t('menu.' + (tab === 'options' ? 'options' : tab))), h('button', { class: 'x', onclick: () => ctx.close() }, '✕')), tabs, body);
  const render = (name) => {
    tabs.replaceChildren(...names.map((n) => h('button', { class: 'tab' + (n === name ? ' on' : ''), role: 'tab', onclick: () => { sc.querySelector('.panelhead h2').textContent = t('menu.' + n); render(n); } }, t('menu.' + n))));
    body.replaceChildren(PANELS[name](s, ctx, () => render(name)));
  };
  render(tab); return sc;
}
export const PANELS = {
  stats: (s) => h('div', null, ...STAT_IDS.map((id) => {
    const lv = statLevel(s.stats[id]);
    return h('div', { class: 'card' }, h('div', { class: 'statrow' }, h('span', { class: 'ic' }, STAT_ICON[id]), h('div', null, h('b', null, t('stat.' + id)), h('div', { class: 'muted' }, t('statlv.' + id)[lv - 1])), h('b', { class: 'display' }, 'Lv.' + lv),
      h('div', { class: 'bar' }, h('i', { style: { width: Math.round(statProgress(s.stats[id]) * 100) + '%', '--c': STAT_COLOR[id] } }))));
  })),
  links: (s) => {
    const wrap = h('div', null);
    const ids = Object.keys(LINKS);
    for (const id of ids) {
      const li = SIM.linkInfo(s, id);
      if (!li) { wrap.append(h('div', { class: 'card muted' }, '???')); continue; }
      const next = THRESH[li.rank + 1];
      const status = li.maxed ? t('link.max') : li.ready ? '⭐ ' + t('link.ready') : li.blockedByStat ? Object.entries(li.req).filter(([k, v]) => statLevel(s.stats[k]) < v).map(([k, v]) => t('link.needstat', { stat: t('stat.' + k), lv: v })).join(', ') : t('link.need', { pts: Math.max(0, next - li.pts) });
      wrap.append(h('div', { class: 'card' }, h('div', { class: 'linkrow' }, avatar(id), h('div', { class: 'grow' }, h('b', { class: 'display', style: { fontSize: '17px' } }, CAST[id].name), h('div', { class: 'muted' }, t('arcana.' + LINKS[id].arcana)),
        h('div', { class: 'pips' }, ...[1, 2, 3, 4, 5].map((r) => h('i', { class: r <= li.rank ? 'on' : '' }))), h('div', { class: 'muted' }, status)))));
    }
    return wrap;
  },
  items: (s) => {
    const rows = Object.entries(s.items).filter(([id]) => ITEMS[id] && !['prop', 'gear'].includes(ITEMS[id].kind));
    return h('div', null, rows.length ? rows.map(([id, n]) => h('div', { class: 'card row' }, h('span', { style: { fontSize: '26px' } }, ITEMS[id].icon || '🎒'), h('div', { class: 'grow' }, h('b', null, t('item.' + id)), h('div', { class: 'muted' }, t('itemd.' + id) === 'itemd.' + id ? '' : t('itemd.' + id))), h('b', null, '×' + n))) : h('p', { class: 'muted' }, t('nothing')));
  },
  calendar: (s) => calendarPanel(s),
  party: (s, ctx) => (ctx.partyPanel ? ctx.partyPanel(s) : h('div')),
  echoes: (s, ctx) => (ctx.echoPanel ? ctx.echoPanel(s) : h('div', { class: 'muted' }, '—')),
  journal: (s, ctx) => (ctx.journalPanel ? ctx.journalPanel(s) : h('div', { class: 'muted' }, '—')),
  yearbook: (s, ctx) => (ctx.yearbookPanel ? ctx.yearbookPanel(s) : h('div', { class: 'muted' }, '—')),
  options: (s, ctx) => ctx.optionsPanel(s),
};
function calendarPanel(s) {
  const inf = SIM.infoOf(s), wrap = h('div', null);
  const dl = Object.fromEntries(Object.values(DUNG).filter((d) => d.deadline && s.flags[d.openFlag]).map((d) => [d.deadline, 1]));
  for (const [y, m] of [[inf.year, inf.month]]) {
    wrap.append(h('h3', { class: 'display', style: { margin: '4px 0 8px', color: 'var(--navy)' } }, `${t('month.' + CAL.MONTHS[m - 1])} ${y}`));
    const grid = h('div', { class: 'cal' }, ...['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].map((d) => h('div', { class: 'h' }, t('dows.' + d).slice(0, 2))));
    for (const d of CAL.monthGrid(y, m)) {
      if (!d) { grid.append(h('div', { class: 'c off' })); continue; }
      const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, day = CAL.dayOfISO(iso), ci = day >= 0 ? CAL.info(day, s.seed) : { weekend: false, holiday: HOLI(iso), exam: null };
      const hol = ci.holiday || HOLI(iso);
      grid.append(h('div', { class: 'c' + (day === s.day ? ' today' : '') + (day < s.day ? ' past' : '') + (ci.weekend ? ' we' : '') + (hol ? ' hol' : '') + (ci.exam ? ' exam' : '') + (dl[iso] ? ' dl' : ''), title: hol ? t('holiday.' + hol.id) : '' }, String(d), hol?.icon ? h('small', null, hol.icon) : ci.exam ? h('small', null, '✏️') : dl[iso] ? h('small', null, '⏳') : null));
    }
    wrap.append(grid);
  }
  wrap.append(h('div', { class: 'legend' }, h('span', null, '🟨 ' + t('hud.today')), h('span', null, '✏️ ' + t('exam.midterm') + ' / ' + t('exam.finals')), h('span', null, '⏳ Deadline')));
  const nav = h('div', { class: 'btn-row', style: { marginTop: '12px' } });
  return h('div', null, wrap, nav);
}
const HOLI = (iso) => CAL.HOLIDAYS[iso] || null;
