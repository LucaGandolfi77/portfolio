/** Il Bollettino: one mission a day, the same for everyone, drawn from the date alone. */
import { MISSIONS, mission } from './missions.js'; import { Rng, hash, hyp } from '../sim/math.js'; import { t, pick } from './text.js';
export const keyOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const before = (key, n) => { const [y, m, d] = key.split('-').map(Number); return keyOf(new Date(y, m - 1, d - n, 12)); };
const LIGHTS = { secca: ['mattina', 'giorno', 'oro', 'tramonto'], porto: ['mattina', 'alba'] };
/* what is odd about today: one thing, said in the briefing */
const TWISTS = [
  { id: 'vento', w: ['Vento forte e raffiche.', 'Strong wind, and gusts.'], f: (m) => { m.wind = { ...m.wind, speed: m.wind.speed + 3.2, gust: .5 }; } },
  { id: 'scorte', w: ['Poche scorte: conta i colpi.', 'Short supplies: count your shots.'], f: (m) => { m.stock = Object.fromEntries(Object.entries(m.stock).map(([k, n]) => [k, Math.max(n ? 1 : 0, Math.ceil(n * .7))])); } },
  { id: 'occhi', w: ['Occhi attenti: spostati spesso.', 'Sharp eyes: move often.'], f: (m) => { m.heat = (m.heat ?? 1) * 1.45; } },
  { id: 'rovescio', w: ['Vento al contrario di ieri.', 'The wind has turned round.'], f: (m) => { m.wind = { ...m.wind, dir: m.wind.dir + Math.PI, speed: m.wind.speed + .8 }; } },
];
const NAMES = {
  tiro: [['Tiro al faro', 'Lighthouse targets'], ['Bersagli sparsi sul fondale, vicini e lontani. Colpiscili tutti prima che scada il tempo.', 'Targets scattered over the sea bed, near and far. Hit them all before time runs out.']],
  convoglio: [['Altre cisterne', 'More tankers'], ['Un altro convoglio della Compagnia porta via l’acqua. Stessa strada, altra giornata.', 'Another Company convoy is taking the water away. Same road, another day.']],
  carovana: [['Vele in viaggio', 'Sails on the move'], ['Tre carri a vela passano il valico, e i predoni lo sanno.', 'Three sail wagons are crossing the pass, and the raiders know it.']],
  cieca: [['Aria corta', 'Short of air'], ['Tre compressori soffiano sabbia sui pozzi. Fermali mentre la tempesta copre il rumore.', 'Three compressors are blowing sand over the wells. Stop them while the storm covers the noise.']],
  notte: [['Porto al buio', 'Dark harbour'], ['Due carri devono passare la banchina. Spegni le luci senza toccare nessuno.', 'Two wagons must cross the quay. Put out the lights and touch nobody.']],
  gazza: [['Allenamento con la Gazza', 'Practice with the Magpie'], ['La Gazza vuole la rivincita. Trovala prima che ti trovi.', 'The Magpie wants a rematch. Find her before she finds you.']],
};
const ORDER = ['tiro', 'convoglio', 'gazza', 'carovana', 'cieca', 'tiro', 'convoglio', 'notte', 'gazza', 'carovana', 'cieca'];
function course(r) {
  const map = 'secca', posts = r.pick([['schiena'], ['sella'], ['sperone'], ['faro']]), n = r.int(7, 9), limit = 70 + n * 14;
  return { id: 'tiro', kind: 'tiro', map, light: r.pick(LIGHTS[map]), posts, wind: { speed: r.range(1.5, 5), dir: r.range(-3, 3), gust: r.range(.2, .45) }, stock: { sale: n + 12, punta: 6, fischio: 0 }, heat: 0, par: n, look: null, limit, count: n,
    setup(S) {
      const V = S.V, q = S.rng, e = S.gun.eye; V.L = []; const kinds = ['bottiglia', 'bottiglia', 'gong', 'sagoma', 'sagoma', 'barile', 'lampione']; for (let i = 0, guard = 0; V.L.length < n && guard < 4000; guard++) {
        const k = i < 2 ? 'sagoma' : kinds[(i + n) % kinds.length], near = k === 'bottiglia', d = near ? q.range(90, 210) : q.range(190, 330 + i * 32), a = q.range(-.55, .55), x = e.x + Math.sin(a) * d, z = e.z - Math.cos(a) * d; if (z > e.z - 60 || Math.abs(x) > 480 || z < -760 || z > 0) continue; const y = S.map.height(x, z); const free = (px) => { const py = S.map.height(px, z) + (near ? .95 : .55); return S.clear(e, { x: px, y: py, z }) && !S.meet(e.x, e.y, e.z, px, py, z, 'sale', true); }; if (!free(x) || (i < 2 && (!free(x - 16) || !free(x + 16) || !free(x - 8) || !free(x + 8))) || V.L.some((o) => hyp(o.x - x, o.z - z) < (guard > 2500 ? 7 : 16)) || S.map.solids.some((s) => hyp(s.x - x, s.z - z) < (s.r || 6) + 5)) continue;
        if (near) S.thing('cassa', x, z); const o = S.thing(k, x, z, near ? { y: y + .84 } : { yaw: 0 }); if (i < 2) Object.assign(o, { x0: x, amp: q.range(9, 16), sp: q.range(1.8, 4), ph: q.range(0, 6) }); V.L.push(o); i++;
      } this.count = V.L.length; const m = V.L[V.L.length >> 1]; this.look = [m.x, m.y, m.z];
    },
    tick(S, dt) { for (const o of S.V.L) if (o.amp && !o.gone) { const w = o.sp / o.amp, x = o.x0 + o.amp * Math.sin(S.t * w + o.ph), v = (x - o.x) / dt; o.x = x; o.y = S.map.height(x, o.z); o.v = Math.abs(v); o.vyaw = v > 0 ? Math.PI / 2 : -Math.PI / 2; } },
    left: (S) => S.V.L.filter((o) => !o.gone && !o.rung && o.on !== false),
    marks(S) { return this.left(S).map((o) => ({ x: o.x, y: o.y + (o.D.lift || 0) + o.D.size[1] + .6, z: o.z, o })); }, targets(S, h) { return this.left(S).map((o) => h.thing(o, o.kind === 'barile' ? 'punta' : 'sale')); },
    goals: [{ id: 'tutti', text: [`Colpisci tutti i bersagli`, 'Hit every target'], test: (S) => !S.M.left(S).length || null }, { id: 'tempo', text: [`Entro ${limit} secondi`, `Within ${limit} seconds`], keep: true, test: (S) => (S.t > limit ? false : null) }, { id: 'svelta', optional: true, text: [`Entro ${Math.round(limit * .6)} secondi`, `Within ${Math.round(limit * .6)} seconds`], keep: true, test: (S) => (S.t > limit * .6 ? false : null) }, { id: 'precisa', optional: true, text: [`Al massimo ${n + 3} colpi`, `${n + 3} shots at most`], late: (S) => S.stats.shots <= n + 3, test: () => null }] };
}
export function bulletin(key) {
  const r = new Rng(hash(`bollettino ${key}`)), [y, mo, d] = key.split('-').map(Number), kind = ORDER[Math.floor(Date.UTC(y, mo - 1, d) / 864e5) % ORDER.length], tw = r.pick(kind === 'gazza' || kind === 'tiro' ? TWISTS.filter((q) => q.id !== 'occhi') : TWISTS); let m;
  if (kind === 'tiro') m = course(r); else { m = { ...mission(kind) }; if (['convoglio', 'carovana', 'gazza'].includes(kind)) m.light = r.pick(LIGHTS[m.map]); const p = r.shuffle(m.posts); if (kind === 'gazza') m.posts = p; m.wind = { ...m.wind, speed: m.wind.speed * r.range(.8, 1.3) }; m.stock = { ...m.stock }; }
  tw.f(m); const N = NAMES[kind]; return Object.assign(m, { day: key, seed: hash(`seme ${key}`) || 1, twist: tw.id, final: false, words: { t: N[0], w: [key, key], b: N[1].map((s, i) => `${s} ${tw.w[i]}`), g: {} } });
}
export function page(game, make, esc) {
  const today = keyOf(), open = game.open('carovana'), L = Array.from({ length: 7 }, (_, i) => make(before(today, i))), row = (m, i) => { const s = game.save.days[m.day], [y, mo, d] = m.day.split('-').map(Number), date = new Date(y, mo - 1, d).toLocaleDateString(document.documentElement.lang || 'it', { weekday: 'short', day: 'numeric', month: 'short' }); return `<button type="button" class="${i ? 'row' : 'row today'}" data-k="${m.day}"${open ? '' : ' disabled'}>${esc(i ? date : t('day_today'))} · ${esc(pick(m.words.t))}<small>${esc(i ? '' : pick(m.words.b))}</small>${s ? `<span class="lan">${s}</span>` : ''}</button>`; };
  game.sheet(t('daily'), `<p>${esc(open ? t('day_intro') : t('day_lock'))}</p><div class="chaps">${row(L[0], 0)}</div><h3>${esc(t('day_past'))}</h3><div class="chaps">${L.slice(1).map((m, i) => row(m, i + 1)).join('')}</div>`, () => game.shut()); game.did = (k) => game.brief(null, make(k));
}
export { MISSIONS };
