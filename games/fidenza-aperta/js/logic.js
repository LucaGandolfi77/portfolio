/**
 * FIDENZA APERTA — pure rules of the game, with no three.js and no DOM, so
 * they run in the browser and in the Node tests alike.
 */

/* ------------------------------------------------------------------ clock */
// The game clock counts minutes from Monday 00:00. One real second is one
// game minute: a day lasts 24 minutes.
export const DAY = 24 * 60;
export const WEEK = 7 * DAY;
export const DAYS = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
export const DAYS_SHORT = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

export const wrapWeek = (m) => ((m % WEEK) + WEEK) % WEEK;
export const dayOf = (m) => Math.floor(wrapWeek(m) / DAY);
export const minuteOfDay = (m) => wrapWeek(m) % DAY;
export function clockText(m) {
  const t = Math.floor(minuteOfDay(m));
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}
export const dayText = (m) => DAYS[dayOf(m)];
/** Minutes to add to reach the next given time of day (0 when already there). */
export function untilTime(m, hh, mm = 0) {
  const now = minuteOfDay(m), at = hh * 60 + mm;
  return (at - now + DAY) % DAY;
}
/** 0 at midnight, 1 at noon: drives the sun, the sky and the street lamps. */
export function daylight(m) {
  const t = minuteOfDay(m) / 60;
  if (t < 5.5 || t > 20.5) return 0;
  if (t < 7.5) return (t - 5.5) / 2;
  if (t > 18.5) return (20.5 - t) / 2;
  return 1;
}

/* ------------------------------------------------------------------ opening hours */
const DAY_KEYS = { Mo: 0, Tu: 1, We: 2, Th: 3, Fr: 4, Sa: 5, Su: 6 };
const hm = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + (m || 0); };

/**
 * Reads the common forms of OpenStreetMap opening_hours ("Mo-Sa 07:00-20:00;
 * Su 08:00-13:00", "Tu-Su 12:00-14:30,19:00-23:00", "24/7", "Mo off").
 * Returns, for each weekday, the list of [from, to] minutes (to may pass
 * midnight), or null when the text is not understood.
 */
export function parseHours(text) {
  if (!text) return null;
  const t = text.trim();
  if (t === '24/7') return Array.from({ length: 7 }, () => [[0, DAY]]);
  const week = Array.from({ length: 7 }, () => []);
  let understood = false;
  for (const rule of t.split(';').map((r) => r.trim()).filter(Boolean)) {
    if (/^PH\b/.test(rule)) continue;
    const m = rule.match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?,?)+)?\s*(.*)$/);
    if (!m) return null;
    const days = [];
    if (m[1]) {
      for (const part of m[1].split(',').filter(Boolean)) {
        const [a, b] = part.split('-');
        let i = DAY_KEYS[a];
        const j = b ? DAY_KEYS[b] : i;
        if (i === undefined || j === undefined) return null;
        days.push(i);
        while (i !== j) { i = (i + 1) % 7; days.push(i); }
      }
    } else days.push(0, 1, 2, 3, 4, 5, 6);
    const rest = m[2].trim();
    if (rest === 'off' || rest === 'closed') { for (const d of days) week[d] = []; understood = true; continue; }
    const spans = [];
    for (const span of rest.split(',').map((s) => s.trim()).filter(Boolean)) {
      const s = span.match(/^(\d{1,2}:\d{2})-(\d{1,2}:\d{2})\+?$/);
      if (!s) return null;
      let a = hm(s[1]), b = hm(s[2]);
      if (b <= a) b += DAY;
      spans.push([a, b]);
    }
    if (!spans.length) return null;
    for (const d of days) week[d] = spans.slice();
    understood = true;
  }
  return understood ? week : null;
}

/** Hours when OpenStreetMap does not know them: typical for the kind of place. */
export function defaultHours(kind) {
  const all = (spans, closed = []) => Array.from({ length: 7 }, (_, d) => (closed.includes(d) ? [] : spans.map((s) => s.slice())));
  switch (kind) {
    case 'cafe': case 'bar': return all([[6 * 60 + 30, 20 * 60 + 30]]);
    case 'pub': return all([[18 * 60, 26 * 60]], [0]);
    case 'ice_cream': return all([[11 * 60, 23 * 60 + 30]]);
    case 'fast_food': return all([[11 * 60 + 30, 23 * 60 + 30]]);
    case 'restaurant': return all([[12 * 60, 14 * 60 + 30], [19 * 60, 23 * 60 + 30]], [0]);
    default: return all([[9 * 60, 12 * 60 + 30], [15 * 60 + 30, 19 * 60 + 30]], [6]);
  }
}

export function isOpen(week, m) {
  if (!week) return false;
  const d = dayOf(m), t = minuteOfDay(m);
  if (week[d].some(([a, b]) => t >= a && t < b)) return true;
  const prev = week[(d + 6) % 7];
  return prev.some(([, b]) => b > DAY && t < b - DAY);
}

/** Minutes until a place opens (0 if open now), looking a week ahead. */
export function opensIn(week, m) {
  if (!week) return Infinity;
  for (let k = 0; k < WEEK; k += 5) if (isOpen(week, m + k)) return k;
  return Infinity;
}

/* ------------------------------------------------------------------ random */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/* ------------------------------------------------------------------ road graph */
/**
 * Builds the adjacency of the road graph from world.json: for each node the
 * list of [neighbour, length, roadIndex]. Motorways are left to cars only.
 */
export function buildGraph(world) {
  const adj = world.nodes.map(() => []);
  world.roads.forEach((r, ri) => {
    const ids = r.slice(4);
    for (let k = 0; k < ids.length - 1; k++) {
      const a = ids[k], b = ids[k + 1];
      const [ax, az] = world.nodes[a], [bx, bz] = world.nodes[b];
      const L = Math.hypot(bx - ax, bz - az);
      adj[a].push([b, L, ri]);
      adj[b].push([a, L, ri]);
    }
  });
  return adj;
}

/** A* on the graph. ok(roadIndex) filters usable roads. Returns node ids or null. */
export function findPath(world, adj, from, to, ok = () => true) {
  if (from === to) return [from];
  const N = world.nodes;
  const h = (i) => Math.hypot(N[i][0] - N[to][0], N[i][1] - N[to][1]);
  const g = new Map([[from, 0]]);
  const came = new Map();
  const open = [[h(from), from]];
  const closed = new Set();
  let guard = 0;
  while (open.length && guard++ < 60000) {
    // a small binary heap keeps long trips quick
    const [, cur] = heapPop(open);
    if (cur === to) {
      const path = [cur];
      let c = cur;
      while (came.has(c)) { c = came.get(c); path.push(c); }
      return path.reverse();
    }
    if (closed.has(cur)) continue;
    closed.add(cur);
    for (const [nb, L, ri] of adj[cur]) {
      if (!ok(ri) || closed.has(nb)) continue;
      const ng = g.get(cur) + L;
      if (ng < (g.get(nb) ?? Infinity)) {
        g.set(nb, ng);
        came.set(nb, cur);
        heapPush(open, [ng + h(nb), nb]);
      }
    }
  }
  return null;
}
function heapPush(h, v) {
  h.push(v);
  let i = h.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (h[p][0] <= h[i][0]) break;
    [h[p], h[i]] = [h[i], h[p]];
    i = p;
  }
}
function heapPop(h) {
  const top = h[0];
  const last = h.pop();
  if (h.length) {
    h[0] = last;
    let i = 0;
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      let m = i;
      if (l < h.length && h[l][0] < h[m][0]) m = l;
      if (r < h.length && h[r][0] < h[m][0]) m = r;
      if (m === i) break;
      [h[m], h[i]] = [h[i], h[m]];
      i = m;
    }
  }
  return top;
}

/* ------------------------------------------------------------------ vigili (heat) */
export const HEAT_MAX = 5;
export const OFFENCE = {
  urto: { heat: 1, text: 'Urto con un\'auto' },
  pedone: { heat: 2, text: 'Hai travolto un passante' },
  furto: { heat: 1, text: 'Auto presa con il guidatore a bordo' },
  velocita: { heat: 1, text: 'Eccesso di velocità' },
  ztl: { heat: 1, text: 'Auto nell\'isola pedonale' },
  vigili: { heat: 2, text: 'Hai urtato i vigili' },
};
/** Heat only rises when a vigile (or a camera of the story) sees it. */
export function addHeat(heat, kind, seen) {
  if (!seen) return heat;
  return Math.min(HEAT_MAX, heat + (OFFENCE[kind]?.heat ?? 1));
}
/** Seconds out of sight needed to shake off the vigili at a given heat. */
export const loseAfter = (heat) => 8 + heat * 6;
export const fineFor = (heat) => 40 * heat + 20;

/* ------------------------------------------------------------------ money and fame */
/** Euros the Italian way: € 12.500 for round sums, € 1,20 when there are cents. */
export function euro(v) {
  const c = Math.round(v * 100);
  if (c % 100 === 0) return `€ ${(c / 100).toLocaleString('it-IT')}`;
  return `€ ${(c / 100).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
export const RANKS = [
  [0, 'Forestiero'], [15, 'Faccia nota'], [35, 'Uno del borgo'], [60, 'Amico di tutti'], [90, 'Leggenda di Fidenza'],
];
export const rankOf = (fame) => RANKS.filter(([f]) => fame >= f).pop()[1];

/** Delivery pay: base by distance, a tip when early, more at aperitivo time. */
export function deliveryPay(distance, secondsLeft, secondsTotal, aperitivo = false) {
  const base = 6 + distance * 0.012;
  const speed = Math.max(0, secondsLeft / secondsTotal);
  const tip = Math.round(base * speed * 0.8);
  return { base: Math.round(base), tip: aperitivo ? tip * 2 : tip };
}

/* ------------------------------------------------------------------ save */
export const SAVE_KEY = 'fidenza-aperta.save.v1';
export function newSave() {
  return {
    v: 1, money: 30, fame: 0, clock: 2 * DAY + 7 * 60 + 30,  // Wednesday 07:30, market day
    story: 0, done: [], anolini: [], bars: [], deliveries: 0, races: {}, flights: {},
    upgrades: { motore: 0, vernice: null, clacson: false }, energy: 100, coffee: 1, cat: -1,
    pos: null, stats: { km: 0, fines: 0, coffees: 0, dances: 0 }, hints: [], owned: false, radio: 0, seen: [],
  };
}
/** Takes whatever was stored and returns a valid save, keeping what it can. */
export function cleanSave(raw) {
  const base = newSave();
  if (!raw || typeof raw !== 'object' || raw.v !== 1) return base;
  const out = { ...base };
  for (const k of Object.keys(base)) {
    if (raw[k] === undefined) continue;
    if (typeof base[k] === 'number' && Number.isFinite(raw[k])) out[k] = raw[k];
    else if (typeof base[k] === 'boolean') out[k] = raw[k] === true;
    else if (Array.isArray(base[k]) && Array.isArray(raw[k])) out[k] = raw[k].filter((x) => typeof x === 'string' || typeof x === 'number');
    else if (k === 'pos' && Array.isArray(raw.pos) && raw.pos.length === 3 && raw.pos.every(Number.isFinite)) out.pos = raw.pos;
    else if (base[k] && typeof base[k] === 'object' && raw[k] && typeof raw[k] === 'object') out[k] = { ...base[k], ...raw[k] };
  }
  out.money = Math.max(0, Math.min(999999, out.money));
  out.fame = Math.max(0, Math.min(200, out.fame));
  out.energy = Math.max(0, Math.min(100, out.energy));
  out.coffee = Math.max(0, Math.min(5, Math.floor(out.coffee)));
  out.clock = wrapWeek(out.clock);
  return out;
}
