/* FIDENZA APERTA — rules and world data, no browser needed. */
import { readFileSync } from 'node:fs';
import {
  DAY, clockText, dayOf, parseHours, defaultHours, isOpen, opensIn, findPath, buildGraph, addHeat, loseAfter, fineFor,
  euro, deliveryPay, newSave, cleanSave, rankOf, untilTime, daylight,
} from '../js/logic.js';

const world = JSON.parse(readFileSync(new URL('../data/world.json', import.meta.url)));
let pass = 0, total = 0;
const t = (name, fn) => {
  total++;
  try { fn(); pass++; } catch (e) { console.error(`FAIL ${name}: ${e.message}`); }
};
const eq = (a, b, m = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m} ${JSON.stringify(a)} !== ${JSON.stringify(b)}`); };
const ok = (v, m = '') => { if (!v) throw new Error(m || 'expected true'); };
const H = (d, h, m = 0) => d * DAY + h * 60 + m;

t('clock text and days', () => {
  eq(clockText(H(2, 7, 30)), '07:30');
  eq(dayOf(H(6, 23, 59)), 6);
  eq(dayOf(H(7, 0, 1)), 0, 'the week wraps');
  eq(untilTime(H(0, 17), 18), 60);
  eq(untilTime(H(0, 19), 18), 23 * 60);
  ok(daylight(H(0, 13)) === 1 && daylight(H(0, 2)) === 0);
});
t('opening hours from OpenStreetMap', () => {
  const w = parseHours('Mo-Sa 07:00-20:00; Su 08:00-13:00');
  ok(isOpen(w, H(0, 7, 30)) && !isOpen(w, H(0, 6, 59)));
  ok(isOpen(w, H(6, 12)) && !isOpen(w, H(6, 14)));
  const split = parseHours('Tu-Su 12:00-14:30,19:00-23:00');
  ok(!isOpen(split, H(0, 13)), 'closed on Monday');
  ok(isOpen(split, H(1, 13)) && !isOpen(split, H(1, 16)) && isOpen(split, H(1, 20)));
  const late = parseHours('Fr-Sa 18:00-02:00');
  ok(isOpen(late, H(5, 1)), 'Friday night runs past midnight into Saturday');
  ok(!isOpen(late, H(4, 1)));
  ok(isOpen(parseHours('24/7'), H(3, 4)));
  eq(parseHours('Mo off; Tu-Su 08:00-12:00')[0], []);
  eq(parseHours('quando ci sono'), null, 'nonsense is not understood');
});
t('typical hours when OSM has none', () => {
  ok(isOpen(defaultHours('cafe'), H(2, 7)));
  ok(!isOpen(defaultHours('restaurant'), H(0, 13)), 'restaurants rest on Monday');
  ok(isOpen(defaultHours('restaurant'), H(1, 13)));
  ok(isOpen(defaultHours('pub'), H(2, 1)), 'pubs close at 2');
  eq(opensIn(defaultHours('cafe'), H(2, 6)), 30);
});
t('every bar and restaurant has a door and hours', () => {
  const food = world.places.filter((p) => p.cat === 'food');
  ok(food.length >= 60, `only ${food.length}`);
  for (const p of food) {
    ok(p.door && p.door.length === 3, `${p.name} has no door`);
    ok(parseHours(p.hours) || defaultHours(p.kind), `${p.name} has no hours`);
  }
});
t('the places of the story exist and have doors', () => {
  for (const id of ['aurora', 'casa', 'officina', 'cantiere', 'duomo', 'piazza-garibaldi', 'piazza-matteotti', 'stazione']) {
    const p = world.places.find((q) => q.id === id);
    ok(p, `${id} missing`);
    if (['aurora', 'casa', 'officina', 'duomo'].includes(id)) ok(p.door, `${id} has no door`);
  }
  ok(world.airfield && Number.isFinite(world.airfield.x), 'no airfield');
});
const adj = buildGraph(world);
const near = (x, z) => {
  let best = -1, bd = Infinity;
  world.nodes.forEach(([a, b], i) => { if (!adj[i].some(([, , ri]) => world.roads[ri][2] >= 1)) return; const d = (a - x) ** 2 + (b - z) ** 2; if (d < bd) { bd = d; best = i; } });
  return best;
};
t('you can drive from the station to every place of the story', () => {
  const car = (ri) => world.roads[ri][2] >= 1;
  const st = world.places.find((p) => p.id === 'stazione');
  const from = near(st.x, st.z);
  for (const id of ['aurora', 'officina', 'cantiere', 'casa']) {
    const p = world.places.find((q) => q.id === id);
    const path = findPath(world, adj, from, near(p.door[0], p.door[1]), car);
    ok(path && path.length > 2, `no road to ${id}`);
  }
  const a = world.airfield;
  ok(findPath(world, adj, from, near(a.x, a.z), car), 'no road to the airfield');
});
t('the vigili: heat, losing them, fines', () => {
  eq(addHeat(0, 'urto', false), 0, 'nobody saw it');
  eq(addHeat(0, 'urto', true), 1);
  eq(addHeat(4, 'pedone', true), 5, 'capped at 5');
  ok(loseAfter(3) > loseAfter(1));
  ok(fineFor(3) > fineFor(1));
});
t('money, fame and pay', () => {
  eq(euro(1.2), '€ 1,20');
  eq(euro(12500), '€ 12.500');
  const slow = deliveryPay(800, 0, 100), fast = deliveryPay(800, 90, 100), ape = deliveryPay(800, 90, 100, true);
  ok(fast.tip > slow.tip && ape.tip === fast.tip * 2 && slow.base === fast.base);
  eq(rankOf(0), 'Forestiero');
  eq(rankOf(95), 'Leggenda di Fidenza');
});
t('saves survive bad data', () => {
  eq(cleanSave(null).money, newSave().money);
  const s = cleanSave({ v: 1, money: -5, fame: 'tanta', anolini: ['a1', { x: 1 }], upgrades: { motore: 2 }, owned: 'yes', pos: [1, 0, NaN] });
  eq(s.money, 0);
  eq(s.fame, 0);
  eq(s.anolini, ['a1']);
  eq(s.upgrades.motore, 2);
  eq(s.upgrades.clacson, false);
  eq(s.owned, false);
  eq(s.pos, null);
  eq(cleanSave({ v: 99, money: 500 }).money, 30, 'unknown versions start over');
});
t('the world data is consistent', () => {
  for (const r of world.roads) for (const id of r.slice(4)) ok(id >= 0 && id < world.nodes.length, 'road points at a missing node');
  ok(world.buildings.length > 4000 && world.buildings.every((b) => b.length >= 7 && b[0] > 0));
  ok(world.parking.length > 500);
});

// the golden anolini: placed from the world data, never inside a building
const { World } = await import('../js/world.js');
const { Missions } = await import('../js/missions.js');
const W = new World(world);
const anolini = Missions.prototype.placeAnolini.call({ game: { world: W } });
t('25 golden anolini, 7 on rooftops, none inside a wall', () => {
  eq(anolini.length, 25);
  eq(anolini.filter((a) => a.roof).length, 7);
  ok(anolini.every((a) => a.roof || !W.blocked(a.x, a.z)));
  ok(anolini.filter((a) => a.roof).every((a) => a.y > 16));
});

t('people and wheels stand on the asphalt, not under it', () => {
  // every road is drawn 0.28-0.70 m above the countryside: its centre must report that height
  let checked = 0;
  for (let ri = 0; ri < world.roads.length; ri += 37) {
    const [a, b] = world.roads[ri].slice(4, 6);
    const x = (world.nodes[a][0] + world.nodes[b][0]) / 2, z = (world.nodes[a][1] + world.nodes[b][1]) / 2;
    ok(W.groundAt(x, z) >= world.surface[ri][0] - 1e-6, `road ${ri} under its surface`);
    checked++;
  }
  ok(checked > 50);
  ok(W.groundAt(3000, 2500) === 0, 'open country is at 0');
});

console.log(`${pass}/${total} tests passed`);
process.exit(pass === total ? 0 : 1);
