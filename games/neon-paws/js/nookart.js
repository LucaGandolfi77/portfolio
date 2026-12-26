/* The nook: a little room drawn in SVG (viewBox 160x100). Pure strings; the furniture pieces are each drawn with their base on y. */
import { catArt, dotArt } from './dreamart.js';
import { SLOTS } from './extras.js';
import { vaseArt } from './sillart.js';
import { themeOf } from './roomlook.js';

const n1 = (v) => Math.round(v * 10) / 10;
const R = (x, y, w, h, f, e = '') => `<rect x="${n1(x)}" y="${n1(y)}" width="${w}" height="${h}" fill="${f}" ${e}/>`;
const C = (x, y, r, f, e = '') => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${r}" fill="${f}" ${e}/>`;
const E = (x, y, rx, ry, f, e = '') => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${rx}" ry="${ry}" fill="${f}" ${e}/>`;

/** Each piece: (x, y) = bottom centre. */
export const PIECES = {
  cushion: (x, y) => `<g>${E(x, y - 0.4, 14, 1.8, '#00000022')}${E(x, y - 4, 13, 4.6, '#d96a86')}${E(x, y - 5, 12, 3.8, '#f08aa6')}<ellipse cx="${x}" cy="${y - 5}" rx="10" ry="2.9" fill="none" stroke="#ffe0e8" stroke-width=".6" stroke-dasharray="1.4 1"/>${E(x, y - 5.4, 1.2, 0.6, '#ffe2a8')}</g>`,
  lamp: (x, y) => `<g>${R(x - 1, y - 20, 2, 20, '#7a5668')}${E(x, y, 6, 1.6, '#7a5668')}<path d="M${x - 8} ${y - 20}L${x - 5} ${y - 30}H${x + 5}L${x + 8} ${y - 20}Z" fill="#ffd36b"/>${C(x, y - 25, 14, '#ffe9a8', 'opacity=".22"')}</g>`,
  plant: (x, y) => `<g>${R(x - 5, y - 9, 10, 9, '#c6785a', 'rx="2"')}<path d="M${x} ${y - 9}C${x - 12} ${y - 14} ${x - 10} ${y - 26} ${x - 3} ${y - 28}C${x - 4} ${y - 20} ${x - 1} ${y - 16} ${x} ${y - 9}Z" fill="#4fae6d"/><path d="M${x} ${y - 9}C${x + 12} ${y - 14} ${x + 10} ${y - 26} ${x + 3} ${y - 28}C${x + 4} ${y - 20} ${x + 1} ${y - 16} ${x} ${y - 9}Z" fill="#6fcf86"/><path d="M${x} ${y - 9}V${y - 30}" stroke="#3d9a5c" stroke-width="1.4" fill="none"/></g>`,
  rug: (x, y) => `<g>${E(x, y - 2, 21, 4.6, '#2f7f86')}${E(x, y - 2, 18, 3.8, '#fff0d8')}${E(x, y - 2, 15, 3.1, '#e0607e')}${E(x, y - 2, 9, 1.8, '#eab04a')}${E(x, y - 2, 4, 0.8, '#fff0d8')}</g>`,
  musicbox: (x, y) => `<g>${R(x - 8, y - 10, 16, 10, '#c98b5a', 'rx="2"')}${R(x - 8, y - 12, 16, 3, '#e0a574', 'rx="1.5"')}<path d="M${x + 8} ${y - 6}h4v-4" stroke="#7a5668" stroke-width="1.2" fill="none"/>${C(x, y - 5, 1.6, '#ffe08a')}</g>`,
  radio: (x, y) => `<g>${R(x - 10, y - 14, 20, 14, '#7fc7c2', 'rx="3"')}${C(x - 4, y - 7, 4, '#fff6e0')}${R(x + 2, y - 11, 6, 1.6, '#fff6e0')}${R(x + 2, y - 7, 6, 1.6, '#fff6e0')}<path d="M${x + 6} ${y - 14}l5-8" stroke="#5a8a86" stroke-width="1.2"/></g>`,
  painting: (x, y) => `<g>${R(x - 11, y - 38, 22, 18, '#8a5a3c', 'rx="1.5"')}${R(x - 9, y - 36, 18, 14, '#9bd7ff')}<path d="M${x - 9} ${y - 22}l6-8 5 5 4-4 4 7z" fill="#ff9a6b"/>${C(x + 4, y - 32, 2, '#fff1c4')}</g>`,
  bookshelf: (x, y) => `<g>${R(x - 12, y - 34, 24, 34, '#9a6b4a', 'rx="1.5"')}${R(x - 10, y - 32, 20, 9, '#6a4632')}${R(x - 10, y - 21, 20, 9, '#6a4632')}${R(x - 10, y - 10, 20, 8, '#6a4632')}${[['#ff8fb4', -9, 29], ['#7fe3d1', -5, 27], ['#ffcf6b', -1, 30], ['#b79bff', 3, 28], ['#ff9a6b', 7, 29]].map(([f, dx, h]) => R(x + dx, y - h, 3, h - 22, f)).join('')}${[['#7fe3d1', -9], ['#ffcf6b', -5], ['#ff8fb4', 2]].map(([f, dx]) => R(x + dx, y - 20, 3.4, 8, f)).join('')}</g>`,
  teapot: (x, y) => `<g>${E(x, y - 5, 7, 5, '#fff1e6')}${R(x - 3, y - 11, 6, 2, '#ffd0de', 'rx="1"')}<path d="M${x + 6} ${y - 6}q6-2 4-6" stroke="#fff1e6" stroke-width="1.8" fill="none"/><path d="M${x - 6} ${y - 7}l-4-2" stroke="#fff1e6" stroke-width="1.8"/><path d="M${x - 2} ${y - 14}q-2-3 0-5M${x + 2} ${y - 14}q2-3 0-5" stroke="#fff" stroke-opacity=".6" stroke-width="1" fill="none"/></g>`,
  lights: (x, y) => `<g><path d="M${x - 24} ${y - 50}Q${x} ${y - 42} ${x + 24} ${y - 50}" stroke="#7a5668" stroke-width=".8" fill="none"/>${[-18, -9, 0, 9, 18].map((d, i) => C(x + d, y - 47 + (i % 2 ? 1.5 : 0) + Math.abs(d) * -0.06 + 3, 2, ['#ffd45e', '#ff8fb4', '#7fe3d1', '#ffd45e', '#b79bff'][i])).join('')}</g>`,
  jar: (x, y) => `<g>${R(x - 6, y - 15, 12, 15, '#cfeaff', 'rx="3" fill-opacity=".5" stroke="#9fcbe8" stroke-width=".8"')}${R(x - 4.5, y - 17.5, 9, 3, '#9a6b4a', 'rx="1"')}${[[-2, 5], [2, 8], [0, 11], [-3, 12]].map(([dx, dy]) => C(x + dx, y - dy, 1.1, '#fff39a', 'class="tw"')).join('')}</g>`,
  bowl: (x, y) => `<g>${C(x, y - 8, 8, '#bfe8ff', 'fill-opacity=".55" stroke="#8cc7e6" stroke-width=".8"')}<path d="M${x - 4} ${y - 8}q3-3 6 0q-3 3-6 0zM${x + 2} ${y - 8}l3-2v4z" fill="#ff9a6b"/>${R(x - 5, y - 1.2, 10, 1.4, '#8cc7e6', 'rx=".7"')}</g>`,
  piano: (x, y) => `<g>${R(x - 11, y - 12, 22, 12, '#ff8fb4', 'rx="2"')}${R(x - 9, y - 10, 18, 6, '#fff6e0')}${[-6, -2, 2, 6].map((d) => R(x + d - 0.8, y - 10, 1.6, 3.6, '#5a3a52')).join('')}${R(x - 9, y - 4, 18, 1, '#f1d9c6')}</g>`,
  vase: (x, y) => vaseArt(x, y),
  yarn: (x, y) => `<g>${C(x, y - 6, 6, '#ff7a9a')}<path d="M${x - 5} ${y - 6}q5-4 10 0M${x - 4} ${y - 3}q4-4 8-1M${x - 2} ${y - 10}q4 2 5 6" stroke="#ffb0c4" stroke-width=".9" fill="none"/><path d="M${x + 6} ${y - 3}q8 2 12 0" stroke="#ff7a9a" stroke-width="1" fill="none"/></g>`,
};
export const PIECE_IDS = Object.keys(PIECES);

const SLOT_AT = [[24, 70], [56, 70], [104, 70], [136, 70], [22, 94], [52, 94], [108, 94], [138, 94]];   // bottom centres: four on the wall line, four on the floor
export const slotAt = (i) => SLOT_AT[i] || SLOT_AT[0];

const AVATAR = ['#ff9ac2', '#7fe3d1', '#ffcf6b', '#b79bff', '#ff9a6b', '#9bd7ff'];
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
/** A small round Tinker (a visitor), coloured by its id. */
export const visitorArt = (id, x, y) => `<g class="visitor" data-id="${id}" tabindex="0" role="button" transform="translate(${x} ${y})">${E(0, 0.5, 6, 1.4, '#00000022')}<g class="float">${C(0, -7, 6.2, AVATAR[hash(id) % AVATAR.length])}${C(-2.2, -8, 1.1, '#2a1f3a')}${C(2.2, -8, 1.1, '#2a1f3a')}<path d="M-1.6 -5.6q1.6 1.4 3.2 0" stroke="#2a1f3a" stroke-width=".7" fill="none"/>${C(0, -14.6, 1.2, '#fff6c0')}</g></g>`;

/** What is seen through the window pane (x 69..91, y 11..35): the sun or moon, stars at night, rain or snow. */
function skyBits(v) {
  const [sx, sy, sc] = v.sun, x = 69 + sx * 22, y = 11 + sy * 24, stars = v.phase === 'night' ? [[72, 14], [86, 16], [75, 26], [88, 30], [82, 20]].map(([a, b]) => C(a, b, 0.7, '#fff6d8')).join('') : '';
  const body = v.phase === 'night' ? C(x, y, 3.2, sc) + C(x + 1.4, y - 0.6, 2.8, '#1d2760') : C(x, y, v.phase === 'day' ? 3.2 : 4, sc);
  const rain = v.rain ? [72, 76, 80, 84, 88].map((a, i) => `<path d="M${a} ${13 + (i % 2) * 4}l-1.4 5M${a + 2} ${24 + (i % 3) * 2}l-1.4 5" stroke="#cfe6ff" stroke-width=".7" stroke-linecap="round"/>`).join('') : '';
  const snow = v.snow ? [[72, 14], [77, 20], [83, 15], [88, 22], [74, 28], [81, 31], [86, 12], [90, 29]].map(([a, b]) => C(a, b, 0.8, '#ffffff')).join('') : '';
  const cloud = v.rain || v.snow ? `<g opacity=".85">${E(76, 14, 7, 3, '#e8eef7')}${E(85, 15, 6, 2.6, '#dde6f2')}</g>` : '';
  return stars + body + cloud + rain + snow;
}
/** Walls and floor: wallpaper with small sewn crosses, a beam with a string of thread, a tiled dado, boards that run towards us. */
function room(th) {
  let o = R(0, 0, 160, 72, 'url(#nkw)');
  for (let j = 0; j < 5; j++) for (let i = 0; i < 14; i++) { const x = 6 + i * 11.6 + (j % 2) * 5.8, y = 11 + j * 9; o += `<path d="M${n1(x - 1)} ${y - 1}l2 2m0-2l-2 2" stroke="${th.rail}" stroke-width=".5" stroke-linecap="round" opacity=".2"/>`; }
  o += R(0, 0, 160, 5, th.rail) + R(0, 4.2, 160, 1, '#00000022') + [20, 62, 104, 146].map((x) => `<path d="M${x} 5l5 0l-5 6z" fill="${th.rail}"/>`).join('');
  o += R(0, 54, 160, 17, th.floorA, 'opacity=".55"') + R(0, 53, 160, 1.6, th.rail);
  for (let i = 0; i < 20; i++) o += R(i * 8 + 0.5, 55.4, 7, 6.6, '#fff8ec', `opacity="${i % 3 ? 0.34 : 0.5}" rx=".6"`) + R(i * 8 + 0.5, 62.8, 7, 6.6, '#fff8ec', `opacity="${(i + 1) % 3 ? 0.34 : 0.5}" rx=".6"`) + (i % 3 === 0 ? C(i * 8 + 4, 58.7, 1.5, th.rail, 'opacity=".35"') : '');
  o += R(0, 70, 160, 2.4, th.rail) + R(0, 72, 160, 28, 'url(#nkf)');
  for (let i = -6; i < 16; i++) o += `<path d="M${n1(80 + (i - 5) * 10)} 72.4L${n1(80 + (i - 5) * 19)} 100" stroke="${th.rail}" stroke-width=".5" opacity=".38"/>`;
  for (const [y, k] of [[78, 0], [86, 1], [94, 0]]) for (let i = 0; i < 9; i++) o += `<path d="M${i * 19 + k * 9} ${y}h7" stroke="${th.rail}" stroke-width=".4" opacity=".3"/>`;
  return o + R(0, 72.4, 160, 2.6, '#00000018');
}
const windowFrame = (th) => R(65, 7.4, 30, 31, th.rail, 'rx="2.4"') + R(67, 9.2, 26, 27.6, '#fff1e6', 'rx="1.4"') + R(62.5, 37.6, 35, 2.4, th.rail, 'rx="1"') + R(63.5, 40, 33, 1, '#00000022');
const curtains = (th) => [[-1, 66], [1, 94]].map(([s, x]) => `<path d="M${x - s * 3} 8.5H${x + s * 7}Q${x + s * 7} 22 ${x - s * 1.5} 27Q${x + s * 1.5} 32 ${x} 37.5H${x - s * 4.5}Q${x - s * 5} 22 ${x - s * 3} 8.5Z" fill="${th.wallB}" stroke="#fff8ec" stroke-width=".7" stroke-dasharray="1.6 1"/><path d="M${x - s * 4} 27h${s * 3.4}" stroke="#e0607e" stroke-width="1.3"/>`).join('') + `<path d="M59 8.4H101" stroke="${'#7a4a34'}" stroke-width="1.2" stroke-linecap="round"/>`;
/** The whole room: placed = SLOTS ids (null = empty), visitors = ids, colours = Pip's coat colours. */
export function roomArt(placed = [], visitorIds = [], colours = { coat: '#f7b866', stripe: '#d98a2c', trim: '#fff1de' }, look = {}) {
  const th = themeOf(look.theme), view = look.view || null, list = Array.from({ length: SLOTS }, (_, i) => (placed || [])[i] || null);
  const wall = `<defs><linearGradient id="nkw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${th.wallA}"/><stop offset="1" stop-color="${th.wallB}"/></linearGradient><linearGradient id="nkf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${th.floorA}"/><stop offset="1" stop-color="${th.floorB}"/></linearGradient>${view ? `<linearGradient id="nks" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${view.top}"/><stop offset="1" stop-color="${view.bottom}"/></linearGradient>` : ''}</defs>`
    + room(th) + `<g>${windowFrame(th)}${R(69, 11, 22, 24, view ? 'url(#nks)' : '#9bd7ff')}${view ? skyBits(view) : C(76, 17, 2.4, '#fff6c0')}${R(79.3, 11, 1.4, 24, '#fff1e6')}${R(69, 22.3, 22, 1.4, '#fff1e6')}${curtains(th)}</g>`
    + (!view || view.phase !== 'night' ? `<path d="M66 74L94 74L108 99L58 99Z" fill="#fff3c4" opacity="${view && (view.rain || view.snow) ? 0.1 : 0.26}"/>` : '');
  const back = list.map((f, i) => (f && i < 4 && ['lights', 'painting'].includes(f) ? PIECES[f](slotAt(i)[0], slotAt(i)[1]) : '')).join('');
  const items = list.map((f, i) => (f && PIECES[f] && !['lights', 'painting'].includes(f) ? PIECES[f](slotAt(i)[0], slotAt(i)[1]) : '')).join('');
  const floorItems = list.map((f, i) => (f && i >= 4 && ['lights', 'painting'].includes(f) ? PIECES[f](slotAt(i)[0], slotAt(i)[1] - 22) : '')).join('');
  const cushion = list.includes('cushion');
  const pip = `<g data-pip>${cushion ? '' : E(80, 93, 13, 3, '#00000020')}${catArt({ x: 80, y: 92, s: 0.9, pose: view && view.phase === 'night' ? 'sleep' : 'sphinx', c: colours })}</g>`;
  const dotG = dotArt(122, 40, 0.9);
  const vis = (visitorIds || []).slice(0, 3).map((id, i) => visitorArt(id, [46, 114, 80][i], i === 2 ? 74 : 80)).join('');
  return `<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" role="img" aria-hidden="false">${wall}${back}${items}${floorItems}${pip}${vis}${dotG}${view && view.night ? R(0, 0, 160, 100, '#10163a', `opacity="${view.night}" pointer-events="none"`) : ''}</svg>`;
}
