/* Headless checks that the map is geographically true: real distances, real places, real mountains. */
import { test, eq, ok, near, summary } from '../../_kit/test-harness.js';
import { readFileSync } from 'node:fs';
import { meta, vectors } from './load-geo.mjs';
import { WORLD, AIRPORTS } from '../js/config.js';
import { geoToWorld, worldToGeo, distanceKm, elevationAt, isWater, terrainHeight, insideItaly } from '../js/geo.js';
import { project, unproject } from '../js/projection.js';

let passed = 0, total = 0;
const run = (name, fn) => { total++; if (test(name, fn)) passed++; };

const city = name => {
  const c = vectors.cities.find(c => c.name === name);
  if (!c) throw new Error('no city ' + name);
  return c;
};
const worldKm = (a, b) => {
  const p = geoToWorld(a.lon, a.lat), q = geoToWorld(b.lon, b.lat);
  return Math.hypot(p.x - q.x, p.z - q.z) * WORLD.metresPerUnit / 1000;
};

run('projection round-trips', () => {
  for (const [lon, lat] of [[12.5, 42], [7, 45.9], [18.5, 40.1], [12.6, 35.5], [8.2, 39.1]]) {
    const back = unproject(project(lon, lat).x, project(lon, lat).y);
    near(back.lon, lon, 1e-9); near(back.lat, lat, 1e-9);
    const w = geoToWorld(lon, lat), g = worldToGeo(w.x, w.z);
    near(g.lon, lon, 1e-9); near(g.lat, lat, 1e-9);
  }
});

run('distances in the world match great-circle distances within 1% on city pairs', () => {
  const pairs = [['Milano', 'Roma'], ['Torino', 'Napoli'], ['Bolzano', 'Palermo'], ['Roma', 'Cagliari'], ['Milano', 'Torino'],
    ['Trieste', 'Bari'], ['Aosta', 'Reggio Calabria'], ['Genova', 'Venezia'], ['Firenze', 'Catania'], ['Sassari', 'Lecce']];
  for (const [a, b] of pairs) {
    const real = distanceKm(city(a), city(b)), world = worldKm(city(a), city(b));
    ok(Math.abs(world / real - 1) < 0.01, `${a}–${b}: ${world.toFixed(1)} km in the world, ${real.toFixed(1)} km real`);
  }
});

run('the well-known distances come out right', () => {
  /* Milano–Roma is about 477 km in a straight line. */
  const mr = worldKm(city('Milano'), city('Roma'));
  ok(mr > 470 && mr < 484, `Milano–Roma ${mr.toFixed(1)} km`);
  const south = worldKm(city('Aosta'), city('Reggio Calabria'));
  ok(south > 1050 && south < 1110, `Aosta–Reggio Calabria ${south.toFixed(0)} km`);
});

run('scale is the same in every direction (no stretched axes)', () => {
  const from = { lon: 12.5, lat: 42 };
  const north = worldKm(from, { lon: 12.5, lat: 43 }), east = worldKm(from, { lon: 13.5, lat: 42 });
  const northReal = distanceKm(from, { lon: 12.5, lat: 43 }), eastReal = distanceKm(from, { lon: 13.5, lat: 42 });
  ok(Math.abs(north / northReal - 1) < 0.005 && Math.abs(east / eastReal - 1) < 0.005, `${north} ${east}`);
  /* 1° of longitude at 42°N is about 0.74 of 1° of latitude: the old map treated them as equal. */
  ok(east / north < 0.8 && east / north > 0.7, `ratio ${(east / north).toFixed(3)}`);
});

run('the map holds all of Italy, with margin of sea', () => {
  for (const [name, lon, lat] of [['Lampedusa', 12.6, 35.5], ['Vetta d’Italia', 12.2, 47.09], ['Aosta valley', 6.95, 45.8],
    ['Punta Palascia', 18.52, 40.1], ['Capo Passero', 15.13, 36.69], ['Sardegna ovest', 8.15, 39.2], ['Trieste', 13.8, 45.65]]) {
    const p = geoToWorld(lon, lat);
    ok(Math.abs(p.x) < WORLD.width / 2 - 600 && Math.abs(p.z) < WORLD.depth / 2 - 600, `${name} at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
  }
});

run('real summits are in the right place and at the right height', () => {
  /* Peaks from the DEM after smoothing: within 12% of the true height (825 m grid). */
  for (const [name, lon, lat, metres] of [['Monte Bianco', 6.8652, 45.8326, 4806], ['Monte Rosa', 7.8667, 45.9369, 4634],
    ['Gran Paradiso', 7.2656, 45.5178, 4061], ['Gran Sasso', 13.5662, 42.4689, 2912], ['Etna', 14.9934, 37.7510, 3357]]) {
    const e = elevationAt(lon, lat);
    ok(Math.abs(e / metres - 1) < 0.12, `${name}: ${e.toFixed(0)} m, expected about ${metres}`);
  }
});

run('relief is raised by the declared exaggeration only', () => {
  const p = geoToWorld(6.8652, 45.8326);
  near(terrainHeight(p.x, p.z), elevationAt(6.8652, 45.8326) * WORLD.elevScale, 1e-6);
  near(WORLD.elevScale * WORLD.metresPerUnit, 1.2, 1e-9);
});

run('seas and islands are where they should be', () => {
  for (const [name, lon, lat] of [['Tirreno', 11.5, 39.5], ['Adriatico', 14.8, 43.0], ['Ionio', 17.5, 38.3], ['Canale di Sicilia', 12.5, 36.8]]) {
    const p = geoToWorld(lon, lat);
    ok(isWater(p.x, p.z), name);
  }
  for (const [name, lon, lat] of [['Sicilia', 14.2, 37.5], ['Sardegna', 9.0, 40.1], ['Elba', 10.3, 42.78], ['Pianura Padana', 10.5, 45.1], ['Roma', 12.5, 41.9]]) {
    const p = geoToWorld(lon, lat);
    ok(!isWater(p.x, p.z), name);
  }
  /* The lakes Natural Earth maps at 10m (it has no Como, Iseo or Trasimeno). */
  for (const [name, lon, lat] of [['Garda', 10.7, 45.62], ['Maggiore', 8.58, 45.9], ['Bolsena', 11.93, 42.6]]) {
    const p = geoToWorld(lon, lat);
    ok(isWater(p.x, p.z), name);
  }
});

run('borders: Vatican City and San Marino are enclaves inside Italy', () => {
  ok(insideItaly(12.4534, 41.9029), 'Vatican City');
  ok(insideItaly(12.4578, 43.9424), 'San Marino');
  const area = ring => Math.abs(ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
  ok(vectors.borders.vatican[0].length >= 5 && area(vectors.borders.vatican[0]) < 0.0001);
  ok(area(vectors.borders.sanMarino[0]) > 0.003 && area(vectors.borders.sanMarino[0]) < 0.01);
  ok(!insideItaly(10.0, 36.0), 'open sea is not Italy');
});

run('cities: all regional capitals and about a hundred main towns, with real populations', () => {
  const ranks = r => vectors.cities.filter(c => c.rank === r);
  eq(ranks(0).length, 1);
  eq(ranks(1).length, 19);
  ok(ranks(2).length >= 85, `${ranks(2).length} provincial capitals`);
  ok(vectors.cities.length >= 550, `${vectors.cities.length} towns`);
  for (const name of ['Roma', 'Milano', 'Napoli', 'Torino', 'Palermo', 'Genova', 'Bologna', 'Firenze', 'Bari', 'Venezia', 'Trieste',
    'Cagliari', 'Trento', 'Perugia', 'Ancona', 'Catanzaro', 'Potenza', 'Campobasso', 'Aosta', "L'Aquila"]) {
    ok(city(name).rank <= 1, `${name} is a regional capital`);
  }
  const big = [['Roma', 2.3e6, 3.0e6], ['Milano', 1.2e6, 1.5e6], ['Napoli', 8e5, 1.0e6], ['Torino', 8e5, 9e5], ['Palermo', 6e5, 7e5]];
  for (const [name, lo, hi] of big) ok(city(name).pop > lo && city(name).pop < hi, `${name} ${city(name).pop}`);
  for (const c of vectors.cities) {
    if (c.name === 'San Marino' || c.name === 'Città del Vaticano') continue;
    const p = geoToWorld(c.lon, c.lat);
    ok(Math.abs(p.x) < WORLD.width / 2 && Math.abs(p.z) < WORLD.depth / 2, c.name);
  }
  ok(vectors.cities.every((c, i, a) => i === 0 || a[i - 1].pop >= c.pop));
});

run('airports sit on land at their real positions and distances', () => {
  const find = code => AIRPORTS.find(a => a.code === code);
  const fco = geoToWorld(find('FCO').lon, find('FCO').lat), mxp = geoToWorld(find('MXP').lon, find('MXP').lat);
  const km = Math.hypot(fco.x - mxp.x, fco.z - mxp.z) * 30 / 1000, real = distanceKm(find('FCO'), find('MXP'));
  ok(Math.abs(km / real - 1) < 0.01 && real > 500 && real < 520, `MXP–FCO ${km.toFixed(0)} km in the world, ${real.toFixed(0)} km real`);
  for (const a of AIRPORTS) { const p = geoToWorld(a.lon, a.lat); ok(!isWater(p.x, p.z), a.code); }
});

run('the 60 m satellite layer covers Italian land and not the open sea', () => {
  const { fine } = JSON.parse(readFileSync(new URL('../data/imagery-manifest.json', import.meta.url), 'utf8'));
  const has = (lon, lat) => {
    const p = geoToWorld(lon, lat), size = fine.tilePx * fine.unitsPerPx;
    return fine.tiles.includes(`${Math.floor((p.x + WORLD.width / 2) / size)}_${Math.floor((p.z + WORLD.depth / 2) / size)}`);
  };
  for (const [name, lon, lat] of [['Roma', 12.5, 41.9], ['Etna', 15.0, 37.75], ['Aosta', 7.32, 45.74], ['Cagliari', 9.11, 39.22],
    ['Venezia', 12.33, 45.44], ['Bari', 16.87, 41.12], ['Lecce', 18.17, 40.35], ['Bolzano', 11.35, 46.5], ['Trapani', 12.5, 38.02]]) {
    ok(has(lon, lat), name);
  }
  ok(!has(11.5, 39.5), 'open Tyrrhenian sea');
  ok(!has(17.5, 38.3), 'open Ionian sea');
});

summary(passed, total);
