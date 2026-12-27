// OPIS' — handwriting. A small single-stroke Cyrillic alphabet drawn for this film (no font, nothing downloaded),
// so the inventory can be written stroke by stroke and every hand looks different.
// Glyph units: cap height 10, baseline 0, y up. Strokes are separated by "|"; "~" marks a smooth (curved) stroke.

const UP = {
  "А": [7, "0,0 3.5,10 7,0|1.3,3.6 5.7,3.6"], "Б": [6.6, "6.2,10 .5,10 .5,0|~.5,5.6 4,5.6 6.2,4 6,1.3 4,0 .5,0"],
  "В": [6.4, ".5,0 .5,10|~.5,10 4,9.8 5.4,7.8 4,5.7 .5,5.3|~.5,5.3 4.6,5 6.2,2.7 4.6,.2 .5,0"], "Г": [5.8, ".5,0 .5,10 5.8,10"],
  "Д": [7.6, "0,-2 0,0 7.4,0 7.4,-2|1.3,0 2.4,10 6.2,10 6.2,0"], "Е": [6, "5.8,10 .5,10 .5,0 6,0|.5,5.2 5,5.2"],
  "Ё": [6, "5.8,10 .5,10 .5,0 6,0|.5,5.2 5,5.2|1.8,12.4 2,12.9|4.2,12.4 4.4,12.9"], "Ж": [9, "4.5,10 4.5,0|0,10 4.5,5 0,0|9,10 4.5,5 9,0"],
  "З": [6, "~.3,8.6 2.5,10 5.2,9.2 5.2,6.6 2.4,5.3|~2.4,5.3 5.8,4.4 5.9,1.2 3,0 0,1.4"], "И": [7, ".5,10 .5,0 6.5,10 6.5,0"],
  "Й": [7, ".5,10 .5,0 6.5,10 6.5,0|~2,13 3.5,11.8 5,13"], "К": [6.4, ".5,10 .5,0|6,10 .5,5 6.3,0"], "Л": [7, "0,0 1,1 3,10 6.5,10 6.5,0"],
  "М": [9, ".3,0 .9,10 4.5,3 8.1,10 8.7,0"], "Н": [7, ".5,10 .5,0|6.5,10 6.5,0|.5,5.2 6.5,5.2"], "О": [7.6, "O3.8,5,3.6,5"],
  "П": [7, ".5,0 .5,10 6.5,10 6.5,0"], "Р": [6, ".5,0 .5,10|~.5,10 4.2,9.9 5.8,7.4 4.2,4.8 .5,4.5"], "С": [6.6, "~6.4,8.3 4,10 .9,8 .4,4.5 1.5,1 4.2,0 6.5,1.8"],
  "Т": [7, "0,10 7,10|3.5,10 3.5,0"], "У": [6.6, "0,10 3.4,4|6.6,10 2.6,0 .8,0"], "Ф": [8.4, "4.2,11 4.2,-.6|O4.2,5.4,4,3.3"], "Х": [6.6, "0,10 6.6,0|6.6,10 0,0"],
  "Ц": [7.6, ".5,10 .5,0 7.2,0 7.2,-2.2|6.3,10 6.3,0"], "Ч": [6.4, "~.4,10 .6,6 3,4.6 6,5.4|6,10 6,0"], "Ш": [9, ".5,10 .5,0 8.5,0 8.5,10|4.5,10 4.5,0"],
  "Щ": [9.8, ".5,10 .5,0 9.4,0 9.4,-2.2|4.5,10 4.5,0|8.5,10 8.5,0"], "Ъ": [7.6, "0,10 2,10 2,0|~2,5.4 5.6,5.2 7.2,2.7 5.6,.2 2,0"],
  "Ы": [8.4, ".5,10 .5,0|~.5,5.4 3.8,5.2 5.4,2.7 3.8,.2 .5,0|7.9,10 7.9,0"], "Ь": [6, ".5,10 .5,0|~.5,5.4 4,5.2 5.7,2.7 4,.2 .5,0"],
  "Э": [6.6, "~.2,8.3 2.6,10 5.7,8 6.2,4.5 5.1,1 2.4,0 .1,1.8|2,5.2 6.1,5.2"], "Ю": [9.4, ".5,10 .5,0|.5,5.2 2.8,5.2|O6,5,3.2,5"],
  "Я": [6.4, "5.9,0 5.9,10|~5.9,10 2.2,9.9 .6,7.4 2.2,4.8 5.9,4.5|3.2,4.6 .2,0"],
};
const LOW = {
  "а": [7, "~5.4,8.4 3,10 .4,5 2.6,0 5.4,3|5.5,10 5.5,1.6 6.9,0"], "б": [6.4, "~6,15 2,12.6 .4,6 3,0 5.8,4.5 3,8.8 .6,6.2"],
  "е": [6, "~.5,5 5.5,5.8 4.6,9.4 2.4,9.8 .4,5 2.6,0 5.6,1.8"], "ё": [6, "~.5,5 5.5,5.8 4.6,9.4 2.4,9.8 .4,5 2.6,0 5.6,1.8|1.8,13 2,13.8|4.2,13 4.4,13.8"],
  "р": [6.4, ".8,10 .8,-6|~.8,7.6 3.6,10 5.9,5.4 3.6,0 .8,2"], "у": [6.2, ".3,10 3.1,1.4|5.9,10 2.2,-6 .2,-6"], "ф": [8.4, "4.2,14 4.2,-6|O4.2,5,4,4.8"],
};
const NUM = {
  "0": [6, "O3,5,2.7,5"], "1": [4, ".4,7.4 2.8,10 2.8,0"], "2": [6, "~.4,7.6 2.4,10 5.4,8.4 4.4,5 .2,0|.2,0 5.8,0"],
  "3": [6, "~.3,8.8 2.5,10 5.2,9 4.8,6.4 2.4,5.4|~2.4,5.4 5.8,4.4 5.6,1 2.8,0 0,1.4"], "4": [6.4, "4.4,0 4.4,10 .2,3 6.2,3"],
  "5": [6, "5.4,10 1,10 .7,5.8|~.7,5.8 3.6,6.3 5.8,3.6 4,.3 .2,.9"], "6": [6, "~5,10 1.6,7.4 .4,3.2 2.8,0 5.6,2.8 3.2,5.6 .7,4"], "7": [6, ".2,10 5.8,10 2,0"],
  "8": [6, "O3,7.6,2.2,2.4|O3,2.6,2.8,2.6"], "9": [6, "~5.4,6.4 3,4.6 .5,7.2 3,10 5.5,7 4.6,2.4 1.6,0"],
  ".": [2, "1,0 1.2,.5"], ",": [2.4, "1.4,.6 .8,-1.8"], "-": [5, ".8,4.6 4.2,4.6"], "—": [8, ".6,4.6 7.4,4.6"], "«": [5.4, "2.6,6.6 .4,4 2.6,1.4|5,6.6 2.8,4 5,1.4"], "»": [5.4, ".4,6.6 2.6,4 .4,1.4|2.8,6.6 5,4 2.8,1.4"],
};
const LOWER = 0.66;

const frac = (x) => x - Math.floor(x);
const rnd = (n) => frac(Math.sin(n * 127.1 + 11.7) * 43758.5453);

function strokePoints(src) {
  if (src[0] === "O") {
    const [cx, cy, rx, ry] = src.slice(1).split(",").map(Number);
    return Array.from({ length: 23 }, (_, i) => { const a = Math.PI * (0.62 + (i / 22) * 2.08); return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
  }
  const smooth = src[0] === "~";
  const p = (smooth ? src.slice(1) : src).split(" ").map((q) => q.split(",").map(Number));
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = 6;
    for (let k = 0; k < n; k++) {
      const t = k / n;
      if (!smooth) { out.push([b[0] + (c[0] - b[0]) * t, b[1] + (c[1] - b[1]) * t]); continue; }
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

// hands: slant, tremor (glyph units), letter spacing, ink, pen width (px)
const HANDS = {
  notary: { slant: 0.04, shake: 0.12, gap: 2.0, ink: "#3b3470", pen: 3.4 },
  lyuda: { slant: 0.20, shake: 0.35, gap: 1.5, ink: "#3a3836", pen: 3.6 },
  zoya: { slant: -0.02, shake: 0.45, gap: 2.2, ink: "#22211f", pen: 5.6 },
  arkady: { slant: -0.06, shake: 1.25, gap: 2.4, ink: "#262a3c", pen: 5.0 },
};

// Lays a text out as strokes in canvas pixels: [{pts, len}], plus total length.
function layout(text, x, y, cap, hand, seed) {
  const h = HANDS[hand], s = cap / 10, strokes = [];
  let cx = x, total = 0;
  [...text].forEach((ch, i) => {
    if (ch === " ") { cx += 5.2 * s; return; }
    let g = UP[ch] || NUM[ch] || LOW[ch], k = 1;
    if (LOW[ch]) k = LOWER;
    else if (!g) { g = UP[ch.toUpperCase()]; k = LOWER; }
    if (!g) throw new Error(`no glyph for ${ch}`);
    const drop = (rnd(seed + i * 3.1) - 0.5) * h.shake * 1.6;
    g[1].split("|").forEach((src, si) => {
      const pts = strokePoints(src).map(([gx, gy], j) => {
        const tr = h.shake * (hand === "arkady" ? 1 : 0.35);
        const ux = gx * k + Math.sin(j * 1.9 + i * 2.3 + si) * tr * 0.38, uy = gy * k + drop + Math.sin(j * 2.7 + i * 1.7 + si * 2) * tr * 0.38;
        return [cx + (ux + uy * h.slant) * s, y - uy * s];
      });
      let len = 0;
      for (let j = 1; j < pts.length; j++) len += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
      strokes.push({ pts, len });
      total += len;
    });
    cx += (g[0] * k + h.gap * k) * s;
  });
  return { strokes, total, hand, end: cx };
}

function drawStrokes(ctx, L, progress) {
  const h = HANDS[L.hand];
  ctx.strokeStyle = h.ink; ctx.lineWidth = h.pen; ctx.lineCap = "round"; ctx.lineJoin = "round";
  let left = L.total * progress;
  for (const st of L.strokes) {
    if (left <= 0) break;
    ctx.beginPath(); ctx.moveTo(...st.pts[0]);
    let run = 0;
    for (let j = 1; j < st.pts.length && run < left; j++) {
      run += Math.hypot(st.pts[j][0] - st.pts[j - 1][0], st.pts[j][1] - st.pts[j - 1][1]);
      ctx.lineTo(...st.pts[j]);
    }
    ctx.stroke();
    left -= st.len;
  }
}

function penOf(L, progress) {
  let left = L.total * progress;
  for (const st of L.strokes) {
    if (left <= st.len) return st.pts[Math.min(st.pts.length - 1, Math.max(0, Math.round((left / Math.max(st.len, 0.01)) * (st.pts.length - 1))))];
    left -= st.len;
  }
  const last = L.strokes[L.strokes.length - 1].pts;
  return last[last.length - 1];
}

export const PPM = 2500;                       // canvas pixels per metre
export const SHEET_W = 0.42, SHEET_H = 0.56;
const row = (i) => 246 + (i - 1) * 68;
const TEXTS = {
  head: [["ОПИСЬ ИМУЩЕСТВА", 230, 130, 44, "notary"]],
  1: [["1. Печь кафельная, 1956. Исправна.", 70, row(1), 34, "lyuda"]],
  2: [["2. Стол дубовый, 1 шт.", 70, row(2), 34, "lyuda"]],
  3: [["3. Кровать железная, 1 шт.", 70, row(3), 34, "lyuda"]],
  4: [["4. Самовар, медь, 1938.", 70, row(4), 34, "lyuda"]],
  5: [["5. Ружьё охотничье, 1 ед.", 70, row(5), 34, "lyuda"]],
  6: [["6. Лыжи старые, 1 пара.", 70, row(6), 34, "lyuda"]],
  7: [["7. Граммофон «Колос».", 70, row(7), 34, "lyuda"]],
  8: [["8. Ковёр шерстяной.", 70, row(8), 34, "lyuda"]],
  9: [["9. Часы настенные. Остановлены.", 70, row(9), 34, "lyuda"]],
  10: [["10. Сундук, 1 шт.", 70, row(10), 34, "lyuda"]],
  11: [["11. Швейная машина.", 70, row(11), 34, "lyuda"]],
  12: [["12. Икона Св. Николая, дерев.", 70, row(12), 34, "lyuda"]],
  sale: [["ДОМ ПРОДАН — «ВЕТЛУГА-ЛЕС».", 70, 1120, 38, "notary"]],
  zoya: [["РУСЛАН ГОРБУНОВ, НОЧНОЙ СТОРОЖ.", 60, 1230, 35, "zoya"], ["НЕ ПРОДАЁТСЯ.", 60, 1318, 46, "zoya"]],
};
const LAID = {};
for (const [k, parts] of Object.entries(TEXTS)) {
  const ls = parts.map((p, i) => layout(p[0], p[1], p[2], p[3], p[4], k.length * 7 + (Number(k) || 40) + i));
  LAID[k] = { strokes: ls.flatMap((l) => l.strokes), total: ls.reduce((a, l) => a + l.total, 0), hand: ls[0].hand, end: Math.max(...ls.map((l) => l.end)) };
}
const cross = Array.from({ length: 40 }, (_, i) => [52 + i * 23.4, 1108 - i * 0.35 + Math.sin(i * 0.6) * 1.6]);
LAID.strike = { strokes: [{ pts: cross, len: 914 }], total: 914, hand: "lyuda", end: 966 };
export const SHEET_ENDS = Object.fromEntries(Object.entries(LAID).map(([k, l]) => [k, l.end]));

function paper(ctx, w, h, tint) {
  ctx.fillStyle = tint; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { ctx.fillStyle = `rgba(90,70,40,${0.02 + rnd(i) * 0.04})`; ctx.fillRect(rnd(i + 0.3) * w, rnd(i + 0.7) * h, 2 + rnd(i + 0.1) * 14, 1); }
}

// The inventory. `state` = { key: progress 0..1 }. Returns true when the canvas was redrawn.
export class Sheet {
  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = SHEET_W * PPM; this.canvas.height = SHEET_H * PPM;
    this.sig = ""; this.doneSig = "";
    this.done = document.createElement("canvas"); // paper and finished lines, so only the line in progress is redrawn
    this.done.width = this.canvas.width; this.done.height = this.canvas.height;
  }
  draw(state) {
    const sig = Object.entries(state).map(([k, v]) => `${k}:${v.toFixed(3)}`).join();
    if (sig === this.sig) return false;
    this.sig = sig;
    const finished = Object.keys(state).filter((k) => state[k] >= 1);
    if (finished.join() !== this.doneSig || !this.painted) { this.doneSig = finished.join(); this.painted = true; this._base(finished); }
    const c = this.canvas.getContext("2d");
    c.drawImage(this.done, 0, 0);
    for (const [k, v] of Object.entries(state)) if (v > 0 && v < 1) drawStrokes(c, LAID[k], v);
    return true;
  }
  _base(finished) {
    const c = this.done.getContext("2d");
    paper(c, this.canvas.width, this.canvas.height, "#efe8d4");
    c.strokeStyle = "rgba(70,90,140,.22)"; c.lineWidth = 1.5;
    for (let i = 1; i <= 16; i++) { c.beginPath(); c.moveTo(40, row(i) + 12); c.lineTo(1010, row(i) + 12); c.stroke(); }
    drawStrokes(c, LAID.head, 1);
    drawStrokes(c, LAID.sale, 1);
    for (const k of finished) drawStrokes(c, LAID[k], 1);
  }
  pen(key, progress) { return penOf(LAID[key], progress); }
}
export const LINE_Y = { 12: row(12) };

// Arkady's letter to Tima, written with the left hand.
export function drawLetter() {
  const cv = document.createElement("canvas");
  cv.width = 1000; cv.height = 700;
  const c = cv.getContext("2d");
  paper(c, 1000, 700, "#e9dfc4");
  for (const [text, x, y, cap] of [["Тима.", 90, 170, 80], ["Приезжай домой.", 90, 350, 74], ["Отец.", 520, 550, 84]]) drawStrokes(c, layout(text, x, y, cap, "arkady", x + y), 1);
  return cv;
}
