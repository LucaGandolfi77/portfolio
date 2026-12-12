/* The pictures of the dreams: flat, soft, pastel SVG scenes drawn in code (no image files). art(id, colours) returns
   { svg, cams }: the markup (viewBox 160x100) and one camera per beat ({x, y, s}: a pan and zoom of the whole picture).
   Parts of a scene that appear or disappear carry data-b="2 3": the beats in which they are visible (CSS fades them).
   Pip wears the player's own coat colours. Pure strings: the tests check that every scene is well formed. */
const rng = (seed) => { let s = (seed >>> 0) || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };
const n1 = (v) => Math.round(v * 10) / 10;
export const VIEW = { w: 160, h: 100 };
/** A camera that puts point (fx, fy) in the upper middle of the frame at zoom s (the picture scales around its centre). */
export const focus = (fx, fy, s = 1) => ({ x: n1(-s * (fx - 80)) || 0, y: n1(-s * (fy - 50) - 13) || 0, s });   // 13 units up: the words cover the bottom of the screen

const grad = (id, stops) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const circ = (x, y, r, fill, extra = '') => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${fill}" ${extra}/>`;
const bg = (id, stops) => rect(-70, -50, 300, 200, `url(#${id})`);
const stars = (n, seed, x0, x1, y0, y1, color = '#fff6d8') => { const r = rng(seed); let o = ''; for (let i = 0; i < n; i++) o += `<circle class="tw" style="animation-delay:${n1(r() * 3)}s" cx="${n1(x0 + r() * (x1 - x0))}" cy="${n1(y0 + r() * (y1 - y0))}" r="${n1(0.25 + r() * 0.55)}" fill="${color}"/>`; return o; };
/** A soft rolling ridge from x0 to x1 whose top wanders around y. */
function ridge(y, amp, color, seed, x0 = -70, x1 = 230, step = 18) {
  const r = rng(seed), pts = []; for (let x = x0; x <= x1 + step; x += step) pts.push([x, y + (r() - 0.5) * 2 * amp]);
  let d = `M${x0} 160 L${pts[0][0]} ${n1(pts[0][1])}`; for (let i = 0; i < pts.length - 1; i++) d += ` Q${pts[i][0]} ${n1(pts[i][1])} ${n1((pts[i][0] + pts[i + 1][0]) / 2)} ${n1((pts[i][1] + pts[i + 1][1]) / 2)}`;
  return `<path d="${d} L${x1 + step} 160Z" fill="${color}"/>`;
}
/** A row of buildings with a few lit windows. */
function city(seed, base, color, lit, x0 = -60, x1 = 220, hMin = 12, hMax = 36) {
  const r = rng(seed); let o = '', x = x0;
  while (x < x1) {
    const w = 8 + r() * 12, h = hMin + r() * (hMax - hMin); o += rect(n1(x), n1(base - h), n1(w), n1(h + 40), color);
    for (let wy = base - h + 3; wy < base - 2; wy += 5) for (let wx = x + 2; wx < x + w - 3; wx += 4.4) if (r() < 0.32) o += `<rect class="tw" style="animation-delay:${n1(r() * 4)}s" x="${n1(wx)}" y="${n1(wy)}" width="2" height="2.6" fill="${lit}"/>`;
    x += w + r() * 2;
  } return o;
}
const rain = (n, seed, color = '#cfe0ff') => { const r = rng(seed); let o = '<g class="rainfall" opacity=".55">'; for (let i = 0; i < n; i++) { const x = n1(-30 + r() * 220), y = n1(-30 + r() * 140); o += `<path d="M${x} ${y} l-1.6 6" stroke="${color}" stroke-width=".35" stroke-linecap="round"/>`; } return o + '</g>'; };
const firefly = (n, seed, x0, x1, y0, y1) => { const r = rng(seed); let o = ''; for (let i = 0; i < n; i++) { const x = n1(x0 + r() * (x1 - x0)), y = n1(y0 + r() * (y1 - y0)); o += `<g class="tw" style="animation-delay:${n1(r() * 4)}s">${circ(x, y, 2.2, '#fff3a8', 'opacity=".22"')}${circ(x, y, 0.7, '#fffbe0')}</g>`; } return o; };
const cloud = (x, y, s, color, op = 1) => `<g transform="translate(${x} ${y}) scale(${s})" opacity="${op}" fill="${color}"><ellipse cx="0" cy="0" rx="12" ry="4.2"/><ellipse cx="-6" cy="-3" rx="6.5" ry="4"/><ellipse cx="3" cy="-4" rx="7.5" ry="4.6"/></g>`;

/* ------------------------------------------------------------------ Pip, in four poses (feet at y = 0, up is negative) */
function cat({ x = 0, y = 0, s = 1, pose = 'back', c, flip = false, boots = false, hat = false, cls = '' }) {
  const { coat, stripe, trim } = c, ink = '#3a2a3a', pink = '#f2a6b8'; let b = '';
  if (pose === 'back') b = `<path d="M5 -1.5 C13 -1 15 -9 11.5 -14" fill="none" stroke="${coat}" stroke-width="3.2" stroke-linecap="round"/>${circ(11.5, -14, 1.7, trim)}
    <path d="M-7.2 0 C-9 -8 -6.5 -15 0 -15 C6.5 -15 9 -8 7.2 0Z" fill="${coat}"/><path d="M-3.5 -12 L-6 -10.5 M3.5 -12 L6 -10.5 M-2 -8 L-6.8 -6.2 M2 -8 L6.8 -6.2" stroke="${stripe}" stroke-width="1.1" stroke-linecap="round"/>
    ${circ(0, -18.5, 5.6, coat)}<path d="M-5.2 -21 L-4.8 -27.2 L-0.8 -23.2Z M5.2 -21 L4.8 -27.2 L0.8 -23.2Z" fill="${coat}"/><path d="M-4.4 -22.2 L-4.2 -25.4 L-2 -23.4Z M4.4 -22.2 L4.2 -25.4 L2 -23.4Z" fill="${pink}" opacity=".75"/>
    <ellipse cx="-4.2" cy="-.7" rx="3.2" ry="1.6" fill="${trim}"/><ellipse cx="4.2" cy="-.7" rx="3.2" ry="1.6" fill="${trim}"/>`;
  else if (pose === 'side') b = `<path d="M-6 -1 C-14 -2 -15 -12 -10 -15" fill="none" stroke="${coat}" stroke-width="3.2" stroke-linecap="round"/>${circ(-10, -15, 1.7, trim)}
    <path d="M-7 0 C-9 -8 -6 -15 0 -15 C6 -15 8 -8 6 0Z" fill="${coat}"/><ellipse cx="3.4" cy="-8" rx="2.6" ry="5.2" fill="${trim}"/><path d="M-3 -13 L-5.6 -10.6 M-1 -9.6 L-5.8 -7" stroke="${stripe}" stroke-width="1.1" stroke-linecap="round"/>
    <ellipse cx="4.2" cy="-.7" rx="3.4" ry="1.5" fill="${trim}"/>
    ${circ(3, -17.4, 5.4, coat)}<path d="M-.8 -20.6 L0 -26.4 L4 -21.8Z M5 -21.8 L8.2 -26.2 L8.6 -20.2Z" fill="${coat}"/><path d="M0.2 -21.6 L0.5 -24.4 L2.6 -22.2Z" fill="${pink}" opacity=".75"/>
    ${circ(5.5, -18, 0.8, ink)}${circ(8.2, -16.6, 0.7, '#f08aa6')}<path d="M7.6 -15.6 L11.6 -16.4 M7.6 -15.2 L11.4 -14.2" stroke="#fff" stroke-width=".3" opacity=".7"/>
    ${boots ? `<path d="M-1.2 -.2 L-1.2 -4.4 L3.2 -4.4 L3.2 -.2Z M4.6 -.2 L4.6 -4.4 L9 -4.4 L9 -.2Z" fill="#8a5a3c"/><rect x="-1.6" y="-5.4" width="5.2" height="1.5" rx=".6" fill="#b0764e"/><rect x="4.2" y="-5.4" width="5.2" height="1.5" rx=".6" fill="#b0764e"/>` : ''}
    ${hat ? `<path d="M.8 -22 C1.4 -29 7 -29 8 -22Z" fill="#7a4e8c"/><rect x="-.6" y="-23" width="10" height="1.6" rx=".8" fill="#5e3a70"/><path d="M7 -26 C11 -30 14 -29 15 -26" fill="none" stroke="#ff8fb4" stroke-width="1" stroke-linecap="round"/>` : ''}`;
  else if (pose === 'sleep') b = `<path d="M12 -1 C16 -2 13 3.4 3 2.4" fill="none" stroke="${coat}" stroke-width="3.1" stroke-linecap="round"/>
    <path d="M-12 0 C-14 -8 -6 -11 2 -10.5 C10 -10 14 -6 12 0Z" fill="${coat}"/><path d="M-1 -10 L-2 -6.6 M3.6 -9.6 L3 -6 M8 -8 L7.6 -4.6" stroke="${stripe}" stroke-width="1.1" stroke-linecap="round"/>
    ${circ(-9, -5.6, 5, coat)}<path d="M-13 -8.6 L-12.6 -13.6 L-9 -10Z M-6.4 -9.8 L-4.4 -13.6 L-3.6 -8.6Z" fill="${coat}"/>
    <path d="M-11 -5.8 q1.2 1 2.4 0 M-8 -5.8 q1.2 1 2.4 0" fill="none" stroke="${ink}" stroke-width=".6" stroke-linecap="round"/>${circ(-8.6, -4, 0.6, '#f08aa6')}
    <g class="float"><text x="-3" y="-15" font-size="4.6" font-family="Georgia,serif" font-style="italic" fill="#fff" opacity=".9">z</text><text x="1.6" y="-19.6" font-size="3.4" font-family="Georgia,serif" font-style="italic" fill="#fff" opacity=".7">z</text></g>`;
  else if (pose === 'sphinx') b = `<path d="M-13 -1 C-18 -2 -17 4 -8 3" fill="none" stroke="${coat}" stroke-width="3" stroke-linecap="round"/>
    <path d="M-13 0 C-14 -7 -6 -9 2 -9 L10 -9 L10 0Z" fill="${coat}"/><rect x="6" y="-3.4" width="11" height="3.4" rx="1.7" fill="${coat}"/><ellipse cx="16" cy="-1.7" rx="2" ry="1.7" fill="${trim}"/>
    <path d="M-6 -9 L-7 -5.6 M-1.6 -9 L-2.4 -5.4" stroke="${stripe}" stroke-width="1" stroke-linecap="round"/>
    ${circ(7.4, -14.4, 5.2, coat)}<path d="M3.2 -17.4 L3.6 -23 L7.2 -18.8Z M9.4 -18.8 L12.6 -22.8 L12.6 -16.8Z" fill="${coat}"/>
    <path class="tw" d="M5.2 -15.4 l.5 1.1 1.1 .1 -.8 .8 .2 1.1 -1 -.6 -1 .6 .2 -1.1 -.8 -.8 1.1 -.1z M10.2 -15.4 l.5 1.1 1.1 .1 -.8 .8 .2 1.1 -1 -.6 -1 .6 .2 -1.1 -.8 -.8 1.1 -.1z" fill="#ffe27a"/>${circ(9.4, -12.6, 0.6, '#f08aa6')}`;
  return `<g class="${cls}" transform="translate(${n1(x)} ${n1(y)}) scale(${flip ? -s : s} ${s})">${b}</g>`;
}
/** Dot: the little glowing drone, here a round light with an eye. */
const dot = (x, y, s = 1, extra = '') => `<g transform="translate(${x} ${y}) scale(${s})" ${extra}><g class="float">${circ(0, 0, 9, '#7fe3d1', 'opacity=".2"')}${circ(0, 0, 5.4, '#7fe3d1', 'opacity=".35"')}${circ(0, 0, 3.4, '#d6fff6')}${circ(0.6, 0.2, 1.2, '#2c5a66')}<ellipse cx="-4.6" cy="-2.6" rx="1.6" ry=".7" fill="#d6fff6" opacity=".8" transform="rotate(-20 -4.6 -2.6)"/><ellipse cx="4.6" cy="-2.6" rx="1.6" ry=".7" fill="#d6fff6" opacity=".8" transform="rotate(20 4.6 -2.6)"/></g></g>`;

/* ------------------------------------------------------------------ the scenes */
const SCENES = {
  prologue: (c) => ({
    defs: grad('g', [[0, '#231e4f'], [0.55, '#5f4a8c'], [1, '#f1a98d']]),
    body: `${bg('g')}${stars(26, 3, -30, 190, -10, 40)}${cloud(40, 14, 1.4, '#4a3d7c', 0.8)}${cloud(120, 24, 1.8, '#4a3d7c', 0.7)}
      ${ridge(62, 2, '#3f3470', 7)}${city(11, 68, '#35296a', '#ffd88a', -60, 230, 10, 30)}${city(5, 78, '#221c47', '#ffd88a', -60, 230, 8, 22)}
      ${rect(-30, 74, 230, 40, '#1a1636')}${rect(40, 66, 3, 9, '#2c2557')}${rect(112, 62, 14, 12, '#2c2557')}${rect(110, 60, 18, 2.4, '#2c2557')}
      ${cat({ x: 84, y: 74, s: 1.4, c })}${rain(70, 9)}<g data-b="3">${dot(62, 54, 1.2)}</g>`,
    cams: [focus(80, 52, 1), focus(86, 56, 1.3), focus(76, 54, 1.25)],
  }),
  rooftop: (c) => ({
    defs: grad('g', [[0, '#1b1850'], [0.5, '#5b4a9e'], [1, '#f7b98c']]),
    body: `${bg('g')}${stars(50, 5, -40, 200, -20, 52)}<g data-b="2 3 4">${circ(118, 20, 7, '#fff4d0')}${circ(115.6, 18.4, 6.2, '#e9d9ff', 'opacity=".25"')}
      ${ridge(58, 4, '#7a66b8', 21)}${ridge(64, 5, '#5f4f9c', 22)}${ridge(70, 5, '#463a80', 23)}</g>
      <g data-b="3 4">${rect(-70, 56, 300, 120, '#1c2a6e')}${rect(-70, 56, 300, 20, '#2c3f94', 'opacity=".6"')}${'<path d="M-40 66 q10 -3 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0" fill="none" stroke="#9fb4ff" stroke-width=".5" opacity=".5"/>'}${'<path d="M-40 74 q10 -3 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0" fill="none" stroke="#9fb4ff" stroke-width=".5" opacity=".4"/>'}
        <path d="M110 58 l14 0 M112 64 l10 0 M113 70 l8 0" stroke="#fff4d0" stroke-width="1" stroke-linecap="round" opacity=".5"/>${cat({ x: 78, y: 82, s: 1.1, pose: 'sleep', c })}${rect(66, 80, 24, 6, '#f6a8bf', 'rx="3"')}</g>
      <g data-b="1 2">${ridge(80, 3, '#2a2358', 31)}${cat({ x: 80, y: 86, s: 1.5, c })}${rect(-70, 90, 300, 60, '#1f1a48')}</g>
      <g data-b="1">${ridge(62, 3, '#2f6a4a', 41)}<path d="M-60 60 q10 -8 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 L200 100 L-60 100Z" fill="#2c6a48"/></g>`,
    cams: [focus(80, 64, 1.15), focus(80, 44, 1.1), focus(80, 66, 1.25), focus(80, 60, 1)],
  }),
  alley: (c) => ({
    defs: grad('g', [[0, '#3a1f6e'], [0.6, '#b0508f'], [1, '#ffb59a']]),
    body: `${bg('g')}${stars(24, 8, -30, 190, -10, 40, '#ffe3f6')}${circ(120, 22, 9, '#ffe9c8', 'opacity=".9"')}
      ${ridge(70, 3, '#5a2f78', 12)}${rect(-70, 84, 300, 60, '#2c1752')}
      <path d="M62 100 C60 80 64 66 70 54 C72 46 66 38 56 36 M70 54 C82 50 92 52 104 46 C116 40 124 40 132 32 M104 46 C106 38 100 30 94 26" fill="none" stroke="#2a1450" stroke-width="5" stroke-linecap="round"/>
      <path d="M56 36 C50 30 40 30 36 24 M132 32 C140 26 150 28 156 22" fill="none" stroke="#2a1450" stroke-width="3" stroke-linecap="round"/>
      ${firefly(10, 19, 20, 150, 20, 70)}
      <g data-b="1">${cat({ x: 92, y: 50, s: 1.3, pose: 'side', c })}</g>
      <g data-b="2 3 4"><path d="M84 43 Q92 53 100 43 Q92 49 84 43Z" fill="#fff"/><path d="M86 44 l.4 2 M89 46 l.2 2 M92 47 l0 2 M95 46 l-.2 2 M98 44 l-.4 2" stroke="#d8b0d0" stroke-width=".5"/>
        <ellipse cx="86.6" cy="38.4" rx="1.9" ry="1.2" fill="#ffe36b"/><ellipse cx="97.4" cy="38.4" rx="1.9" ry="1.2" fill="#ffe36b"/><circle cx="86.6" cy="38.4" r=".4" fill="#4a2a60"/><circle cx="97.4" cy="38.4" r=".4" fill="#4a2a60"/></g>
      <g data-b="3 4" class="float"><rect x="30" y="52" width="14" height="24" rx="7" fill="#7a3d8f"/><rect x="32.4" y="55" width="9.2" height="21" rx="4.6" fill="#ffd6a8" opacity=".85"/><circle cx="40" cy="66" r=".9" fill="#7a3d8f"/>
        <g transform="translate(120 56) rotate(20)"><circle cx="0" cy="0" r="2.6" fill="none" stroke="#ffd36b" stroke-width="1"/><path d="M2.6 0 L9 0 M6.4 0 L6.4 2 M8.6 0 L8.6 1.6" stroke="#ffd36b" stroke-width="1" stroke-linecap="round"/></g></g>`,
    cams: [focus(92, 46, 1.6), focus(92, 42, 2.1), focus(80, 52, 1.2), focus(80, 50, 1.1)],
  }),
  market: (c) => ({
    defs: grad('g', [[0, '#ffd9a0'], [0.6, '#f7a78a'], [1, '#d77fa0']]),
    body: `${bg('g')}${circ(130, 26, 10, '#fff2c8', 'opacity=".8"')}
      <g data-b="2 3 4">${ridge(58, 3, '#e8a0a0', 51)}<path d="M104 58 L104 36 L108 36 L108 40 L112 40 L112 36 L116 36 L116 40 L120 40 L120 36 L124 36 L124 58Z M100 58 L100 30 L104 26 L104 58Z" fill="#c4708f"/><path d="M110 36 L110 28 L118 31 L110 34" fill="#ff8f8f"/>
        <rect x="108" y="46" width="4" height="8" rx="2" fill="#7a3d6a"/></g>
      ${ridge(70, 2, '#c4709a', 53)}
      <path d="M-20 18 Q30 34 80 18 T180 18" fill="none" stroke="#7a3d5a" stroke-width=".5"/>${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<g class="tw" style="animation-delay:${i * 0.4}s">${circ(-10 + i * 21, 24 + Math.sin(i * 1.3) * 5, 3.4, '#ffd36b', 'opacity=".3"')}${circ(-10 + i * 21, 24 + Math.sin(i * 1.3) * 5, 1.5, '#fff2a8')}</g>`).join('')}
      ${[[16, '#ff8fb4'], [52, '#7fe3d1'], [112, '#ffcf6b'], [146, '#b79bff']].map(([x, f]) => `${rect(x - 14, 68, 28, 22, '#8a4a6a')}<path d="M${x - 16} 68 L${x - 12} 60 L${x + 12} 60 L${x + 16} 68Z" fill="${f}"/><path d="M${x - 16} 68 q4 4 8 0 t8 0 t8 0 t8 0" fill="${f}"/>`).join('')}
      ${rect(-70, 88, 300, 60, '#6a3458')}
      <g data-b="3 4"><path d="M58 88 C54 76 62 72 66 74 L66 88Z" fill="#c49a6a"/><path d="M60 74 q4 -3 8 0" fill="none" stroke="#8a6a3a" stroke-width="1"/></g>
      ${cat({ x: 84, y: 86, s: 1.25, pose: 'side', boots: true, hat: true, c })}
      <g data-b="3 4" class="float"><path d="M118 70 L121 63 L125 68 L129 63 L132 70Z" fill="#ffd36b"/><rect x="118" y="70" width="14" height="2.4" rx="1" fill="#e8a83a"/>${circ(121, 63, 1, '#ff8fb4')}${circ(129, 63, 1, '#ff8fb4')}</g>`,
    cams: [focus(84, 70, 1.3), focus(100, 58, 1.15), focus(96, 66, 1.25), focus(90, 66, 1.2)],
  }),
  undercroft: (c) => ({
    defs: grad('g', [[0, '#080b22'], [0.6, '#1d1d55'], [1, '#3a2a70']]) + `<radialGradient id="h" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#7fe3d1" stop-opacity=".5"/><stop offset="1" stop-color="#7fe3d1" stop-opacity="0"/></radialGradient>`,
    body: `${bg('g')}${stars(10, 61, -20, 180, -10, 20, '#7a7ad0')}
      ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => { const x = -30 + i * 20 + ((i * 7) % 5), h = 50 + ((i * 13) % 17); return `<path d="M${x} 100 L${x} ${100 - h} M${x} ${95 - h * .6} l-8 -9 M${x} ${90 - h * .8} l9 -8" stroke="#12123a" stroke-width="${3.4 - (i % 3) * .5}" stroke-linecap="round" fill="none"/>`; }).join('')}
      <ellipse cx="60" cy="86" rx="60" ry="8" fill="#6a5ab0" opacity=".25"/><ellipse cx="130" cy="82" rx="50" ry="6" fill="#6a5ab0" opacity=".2"/>
      <path d="M-70 100 Q40 84 80 92 T230 88 L230 130 L-70 130Z" fill="#0e0d30"/>
      <g data-b="2 3 4">${circ(108, 58, 22, 'url(#h)')}${dot(108, 58, 1.2)}</g>
      <g data-b="3 4"><path d="M128 90 L128 56 Q140 36 152 56 L152 90 L146 90 L146 58 Q140 46 134 58 L134 90Z" fill="#2a2475"/><path d="M127 90 L127 56 Q140 33 153 56 L153 90" fill="none" stroke="#7fe3d1" stroke-width=".6" opacity=".8"/><path d="M134 50 l2 0 M138 47 l2.4 0 M142 47 l2 0 M144 50 l2 0" stroke="#7fe3d1" stroke-width=".7" stroke-linecap="round" opacity=".9"/></g>
      ${cat({ x: 66, y: 86, s: 1.1, c })}`,
    cams: [focus(78, 68, 1.1), focus(88, 62, 1.3), focus(108, 62, 1.25), focus(100, 64, 1.15)],
  }),
  tower: (c) => ({
    defs: grad('g', [[0, '#070a2e'], [0.5, '#1e2a78'], [1, '#6a5ab8']]),
    body: `${bg('g')}${stars(120, 77, -60, 220, -40, 70)}<path d="M20 12 L40 24" stroke="#fff" stroke-width=".6" stroke-linecap="round" opacity=".8" class="tw"/>${circ(32, 30, 6, '#fff4d0', 'opacity=".9"')}${circ(29.6, 28.6, 5.4, '#2a3590', 'opacity=".28"')}
      ${ridge(88, 3, '#241f66', 81)}
      <g data-b="1 2"><path d="M-70 -50 H230 V150 H-70Z M80 30 m-15 0 a15 15 0 1 0 30 0 a15 15 0 1 0 -30 0Z" fill="#0b0824" fill-rule="evenodd"/><path d="M66 34 C70 46 90 50 96 38 M70 44 C76 54 96 56 100 46" fill="none" stroke="#3a2f88" stroke-width="1" opacity=".7"/></g>
      <g data-b="3 4">${rect(-70, 84, 300, 60, '#1b1850')}${cat({ x: 72, y: 84, s: 1.25, c })}${dot(94, 68, 1.1)}</g>`,
    cams: [focus(80, 56, 1.1), focus(80, 32, 2.4), focus(80, 62, 1.15), focus(82, 66, 1.2)],
  }),
  garden: (c) => ({
    defs: grad('g', [[0, '#3d2a7a'], [0.5, '#c46a9a'], [1, '#ffbf8f']]) + grad('d', [[0, '#5a3f93'], [0.55, '#c26f8c'], [1, '#f2a65e']]),
    body: `${bg('g')}${stars(22, 91, -30, 190, -10, 34, '#ffeedd')}${circ(30, 24, 6, '#fff1d0', 'opacity=".9"')}
      <g data-b="1">${ridge(62, 2, '#3f7a5a', 92)}${rect(-70, 74, 300, 90, '#2a5a42')}${firefly(16, 93, 10, 150, 30, 80)}${cat({ x: 78, y: 86, s: 1.4, pose: 'sleep', c })}${rect(62, 84, 30, 5, '#f6a8bf', 'rx="2.5"')}
        <g fill="#ff8fb4"><circle cx="30" cy="84" r="1.6"/><circle cx="36" cy="88" r="1.4"/><circle cx="130" cy="86" r="1.6"/><circle cx="124" cy="90" r="1.3"/></g></g>
      <g data-b="2 3 4"><rect x="-70" y="-50" width="300" height="200" fill="url(#d)"/>${stars(36, 95, -30, 190, -10, 40, '#fff6d8')}${circ(40, 28, 8, '#fff6d0', 'opacity=".95"')}
        <path d="M-70 78 Q-20 66 30 76 T130 74 T230 76 L230 150 L-70 150Z" fill="#a85a55"/><path d="M-70 90 Q-10 82 50 90 T170 88 T230 90 L230 150 L-70 150Z" fill="#7d3f4e"/>
        <path d="M120 60 L130 60 L132 52 L128 46 L124 44" fill="none"/>${cat({ x: 84, y: 82, s: 1.7, pose: 'sphinx', c })}
        <g class="float">${[0, 1, 2, 3, 4, 5, 6].map((i) => circ(54 + i * 8, 74 + (i % 3) * 3, 0.5, '#fff6b0')).join('')}</g></g>`,
    cams: [focus(78, 76, 1.3), focus(84, 70, 1.4), focus(92, 62, 1.7), focus(84, 70, 1.2)],
  }),
  cafe: (c) => ({
    defs: grad('g', [[0, '#5a2f4a'], [1, '#c4806a']]),
    body: `${bg('g')}${rect(-70, 74, 300, 90, '#6a3a30')}
      ${[0, 1, 2].map((i) => `<g>${rect(-50 + i * 6, 6, 56, 4, '#4a2a2a')}${[0, 1, 2, 3, 4, 5, 6].map((k) => rect(-48 + i * 6 + k * 7.6, -2 - (k % 3) * 2, 6.2, 8 + (k % 3) * 2, ['#ff8fb4', '#7fe3d1', '#ffcf6b', '#b79bff', '#ff9a6b'][(k + i) % 5])).join('')}</g>`).slice(0, 1).join('')}
      <g>${rect(-30, 14, 70, 3.4, '#4a2a2a')}${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => rect(-27 + k * 7.4, 2 - (k % 4) * 2, 6.2, 12 + (k % 4) * 2, ['#ff8fb4', '#7fe3d1', '#ffcf6b', '#b79bff', '#ff9a6b'][k % 5])).join('')}
        ${rect(-30, 36, 70, 3.4, '#4a2a2a')}${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => rect(-27 + k * 7.4, 24 - (k % 3) * 2, 6.2, 12 + (k % 3) * 2, ['#b79bff', '#ffcf6b', '#ff9a6b', '#7fe3d1', '#ff8fb4'][k % 5])).join('')}</g>
      <rect x="108" y="14" width="40" height="44" rx="3" fill="#2a2450"/><rect x="111" y="17" width="34" height="38" rx="2" fill="#3d3a7a"/>${rain(26, 99, '#aeb8ff').replace('opacity=".55"', 'opacity=".5" clip-path="url(#w)"')}
      <clipPath id="w"><rect x="111" y="17" width="34" height="38"/></clipPath><path d="M128 17 V55 M111 36 H145" stroke="#2a2450" stroke-width="1.4"/>
      <g>${circ(70, 42, 24, '#ffd9a0', 'opacity=".12"')}${circ(70, 42, 14, '#ffd9a0', 'opacity=".12"')}</g><path d="M70 0 L70 30" stroke="#2a1a1a" stroke-width=".6"/><path d="M62 38 L66 30 L74 30 L78 38Z" fill="#ffcf6b"/>
      ${rect(-70, 80, 300, 70, '#4a2a22')}${rect(36, 70, 90, 10, '#7a4a3a', 'rx="4"')}
      <g><path d="M42 72 L80 66 L80 80 L42 80Z" fill="#fff6e0"/><path d="M118 72 L80 66 L80 80 L118 80Z" fill="#fffaf0"/><path d="M48 73 L76 69 M48 76 L76 72 M84 69 L112 73 M84 72 L112 76" stroke="#d8c8b0" stroke-width=".5"/></g>
      ${cat({ x: 82, y: 70, s: 1.4, pose: 'side', c })}
      <g data-b="2 3 4"><path d="M88 54 C104 46 104 66 96 66" fill="none" stroke="#fff" stroke-width=".8" opacity=".9" class="draw"/><path d="M104 44 C110 30 118 26 124 24 C118 32 112 40 106 46Z" fill="#fff6e0" transform="translate(-12 6) rotate(-12 110 36)"/></g>
      <g data-b="1 2"><rect x="60" y="22" width="22" height="10" rx="2" fill="#fff6e0"/><text x="71" y="29.6" text-anchor="middle" font-size="7" font-family="Georgia,serif" fill="#8a5a6a">?</text></g>
      <g data-b="3 4"><rect x="58" y="22" width="26" height="10" rx="2" fill="#fff6e0"/><text x="71" y="29.6" text-anchor="middle" font-size="7" font-weight="700" font-family="Georgia,serif" fill="#c0507a">Pip</text></g>`,
    cams: [focus(78, 40, 1.1), focus(86, 56, 1.5), focus(72, 38, 1.25), focus(76, 46, 1.2)],
  }),
  epilogue: (c) => ({
    defs: grad('g', [[0, '#0f0c3a'], [0.6, '#3b2c86'], [1, '#d78ab0']]),
    body: `${bg('g')}${stars(90, 111, -50, 210, -30, 80)}<g>${circ(128, 24, 12, '#fff4d0')}${circ(124, 21, 11, '#4a3a9a', 'opacity=".55"')}</g>
      ${cloud(30, 70, 2.2, '#8a74c8', 0.5)}${cloud(130, 78, 2.6, '#a48ad8', 0.5)}${cloud(80, 90, 3.4, '#c8a0e0', 0.6)}
      <g class="float">${cloud(80, 74, 1.7, '#fff0f6')}${rect(62, 70, 36, 6, '#f6a8bf', 'rx="3"')}${cat({ x: 80, y: 70, s: 1.35, pose: 'sleep', c })}</g>
      <g data-b="3 4">${[[40, 36], [58, 20], [112, 30], [134, 50], [28, 58], [100, 14]].map(([x, y], i) => `<g class="float" style="animation-delay:${i * 0.5}s">${circ(x, y, 5, '#ffd36b', 'opacity=".25"')}${circ(x, y, 2.2, '#fff0a8')}</g>`).join('')}</g>
      <g data-b="2 3 4">${firefly(8, 113, 10, 150, 30, 70)}</g>`,
    cams: [focus(80, 56, 1), focus(80, 56, 1.4), focus(80, 50, 1.05), focus(80, 56, 1.15)],
  }),
};

export const SCENE_IDS = Object.keys(SCENES);
/** The picture of a dream: { svg, cams }. colours = { coat, stripe, trim } (Pip's own). */
export function art(id, colours = { coat: '#f7b866', stripe: '#d98a2c', trim: '#fff1de' }) {
  const mk = SCENES[id]; if (!mk) return { svg: '', cams: [] };
  const sc = mk(colours), cams = sc.cams, last = cams[cams.length - 1];
  return { svg: `<svg viewBox="0 0 ${VIEW.w} ${VIEW.h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs>${sc.defs}</defs><g class="cam">${sc.body}</g></svg>`, cams: [...cams, last].slice(0, Math.max(4, cams.length)) };
}
export { cat as catArt, dot as dotArt };
