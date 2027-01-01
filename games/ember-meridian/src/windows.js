/**
 * The flight windows: with a mouse each one can be dragged by its title, put away and brought back
 * from the icon bar. Places are remembered. On touch screens windows stay where the layout puts them.
 */
import { t } from './i18n.js';
import { icon } from './icons.js';

const KEY = 'ember_meridian_windows_v1';
const el = (id) => document.getElementById(id);

/** id of the window, its element, its icon, its name. */
export const WINDOWS = [
  ['user', 'userCard', 'user', 'winUser'],
  ['ship', 'shipCard', 'ship', 'winShip'],
  ['map', 'mapCard', 'compass', 'winMap'],
  ['log', 'commsLog', 'log', 'log'],
  ['story', 'missionCard', 'flag', 'winStory'],
  ['bounty', 'bountyCard', 'bounty', 'bounty'],
  ['radar', 'radarCard', 'radar', 'radar'],
  ['squad', 'squadCard', 'squad', 'act_squad'],
];
/** Shortcuts to the command deck: tab, section, icon. */
export const LINKS = [
  ['hangar', 'ship', 'hangar'], ['hangar', 'gear', 'repair'], ['hangar', 'drones', 'nest'], ['shop', 'ammo', 'shop'], ['shop', 'auction', 'auction'],
  ['starmap', '', 'map'], ['growth', 'tech', 'upgrade'], ['growth', 'pilot', 'pilot'], ['growth', 'kite', 'kite'], ['growth', 'orbital', 'orbital'],
  ['growth', 'clan', 'clan'], ['missions', 'quests', 'scroll'], ['missions', 'crucibles', 'portal'], ['missions', 'events', 'events'],
];
const TITLE = '.win-title, .ops-row:first-child, .ops-head';

/** The button that puts a window away; windows redrawn as text carry it in their text. */
export const shutButton = (id) => `<button class="win-min" data-win="${id}" aria-label="${t('winShut')}" title="${t('winShut')}"></button>`;

let places = {};
try { places = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(places)); } catch {} };
const place = (id) => (places[id] ||= { x: 0, y: 0, shut: false });

/** Puts a window in its place, never outside the screen. */
function settle([id, node]) {
  const p = places[id];
  const n = el(node);
  n.classList.toggle('shut', !!p?.shut);
  if (!p) { n.style.translate = ''; return; }
  n.style.translate = `${p.x}px ${p.y}px`;
  const r = n.getBoundingClientRect();
  if (!r.width || document.body.classList.contains('touch')) return;
  const dx = Math.max(0, -r.left) - Math.max(0, r.right - innerWidth);
  const dy = Math.max(0, -r.top) - Math.max(0, r.bottom - innerHeight);
  if (!dx && !dy) return;
  p.x += dx;
  p.y += dy;
  n.style.translate = `${p.x}px ${p.y}px`;
}

export function settleWindows() {
  WINDOWS.forEach(settle);
  for (const b of document.querySelectorAll('#menuBar [data-win]')) b.setAttribute('aria-pressed', String(!places[b.dataset.win]?.shut));
}

function toggleWindow(id) {
  const p = place(id);
  p.shut = !p.shut;
  save();
  settleWindows();
}

export function tidyWindows() {
  places = {};
  save();
  settleWindows();
}

export function drawMenu() {
  const tip = (text) => `aria-label="${text}" title="${text}"`;
  el('menuBar').innerHTML = `<div>${WINDOWS.map(([id, , ico, name]) => `<button class="menu-btn" data-win="${id}" aria-pressed="true" ${tip(t(name))}>${icon(ico)}</button>`).join('')}</div>
    <div>${LINKS.map(([tab, section, ico]) => `<button class="menu-btn link" data-deck="${tab}:${section}" ${tip(t(section ? `sec_${section}` : `tab_${tab}`))}>${icon(ico)}</button>`).join('')}</div>`;
  for (const b of document.querySelectorAll('#hud .win-min:empty')) { b.title = t('winShut'); b.setAttribute('aria-label', t('winShut')); }
  settleWindows();
}

export function wireWindows(openDeck) {
  el('menuBar').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.win) toggleWindow(b.dataset.win);
    else openDeck(...b.dataset.deck.split(':'));
  });

  let drag = null;
  let moved = false;
  const hud = el('hud');
  hud.addEventListener('pointerdown', (e) => {
    moved = false;
    if (e.pointerType !== 'mouse' || e.button) return;
    const shut = e.target.closest('.win-min');
    // Some windows redraw between press and release, so the press alone counts
    if (shut) { e.preventDefault(); toggleWindow(shut.dataset.win); return; }
    const title = e.target.closest(TITLE);
    const win = title && WINDOWS.find(([, node]) => el(node).contains(title));
    if (!win || e.target.closest('.mini-btn')) return;
    const p = place(win[0]);
    drag = { win, p, x: e.clientX - p.x, y: e.clientY - p.y };
  });
  hud.addEventListener('click', (e) => {
    const shut = e.target.closest('.win-min');
    if (shut && e.detail === 0) toggleWindow(shut.dataset.win); // keyboard
    if (moved) { e.stopPropagation(); moved = false; } // the end of a drag is not a click
  }, true);
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const x = e.clientX - drag.x;
    const y = e.clientY - drag.y;
    if (!moved && Math.hypot(x - drag.p.x, y - drag.p.y) < 4) return;
    moved = true;
    drag.p.x = x;
    drag.p.y = y;
    settle(drag.win);
  });
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => { if (drag && moved) save(); drag = null; });
  window.addEventListener('resize', settleWindows);
}
