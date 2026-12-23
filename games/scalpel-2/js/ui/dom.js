/** Tiny element builder: h('button.big', {onclick}, 'text', child) */
export function h(sel, attrs, ...kids) {
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c); return e;
}
/** The scar this player really made: same curve, same stitches. */
export function scarSVG(s, cls = '') {
  if (!s) return h('span'); const W = 150, H = 84, hw = 58, b = s.bow / s.half * hw, n = 24, y = (k) => 42 - b * (1 - k * k), seed = (i) => Math.sin(i * 91.7 + s.half * 40) * s.rough * 9;
  let d = ''; for (let i = 0; i <= n; i++) { const k = i / n * 2 - 1; d += `${i ? 'L' : 'M'}${(75 + k * hw).toFixed(1)} ${(y(k) + seed(i)).toFixed(1)}`; }
  const st = s.st.map(([u, e, sl], i) => { const x = 75 + u * hw, yy = y(u) + seed(Math.round((u + 1) * 12)), L = 10 + e * 60, t = sl * 90; return `<path d="M${(x - t).toFixed(1)} ${(yy - L).toFixed(1)}L${(x + t).toFixed(1)} ${(yy + L + (i % 2) * e * 30).toFixed(1)}"/>`; }).join('');
  return h(`span.scar${cls}`, { html: `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><g transform="rotate(${(-s.rot * 18).toFixed(1)} 75 42)"><path class="cut" d="${d}"/><g class="st">${st}</g></g></svg>` });
}
/** Sea state as a mark: flat calm is the best rank. */
export function seaMark(rank) { const a = [9, 5.5, 2.4, 0][rank] ?? 9; let p = ''; for (const y of [14, 25, 36]) { p += `M6 ${y}`; for (let i = 0; i < 4; i++) p += `q6.5 ${-a} 13 0t13 0`.replace('t13 0', `q6.5 ${a} 13 0`); } return h('span.sea', { html: `<svg viewBox="0 0 116 50" aria-hidden="true"><path d="${p}"/></svg>` }); }
