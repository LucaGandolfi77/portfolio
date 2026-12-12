#!/usr/bin/env node
/*
 * patch-fidenza-landmarks.mjs — fixes the historic Palazzo Comunale footprint
 * (missing from the OSM snapshot because it is a courtyard multipolygon, recovered
 * directly from DBTR Regione Emilia-Romagna EDI_Edificio at 1 m precision) and
 * aligns the Piazza Garibaldi / Obelisco coordinates with the real map.
 *
 *   node scripts/patch-fidenza-landmarks.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const file = join(root, 'src', 'data', 'fidenza.json');
const data = JSON.parse(readFileSync(file, 'utf8'));

// 1. Demote the modern municipal offices annex north of Piazza Garibaldi
//    (building 182280562 at 25.1, -70.6) from landmark='comunale' to a normal civic building.
for (const b of data.buildings) {
  if (b.id === '182280562') {
    b.landmark = null;
    b.name = 'Uffici Comunali';
  }
}

// 2. Upsert the true historic Palazzo Comunale (Piazza Garibaldi, 1 — south side of
//    Piazza Garibaldi, 44.86606° N, 10.06091° E) extracted from DBTR EDI_Edificio.
const PALAZZO_ID = 'dbtr-palazzo-comunale';
const palazzoPoly = [-34.3, 40.3, -5.2, 52.1, -21.3, 92.1, -50.4, 80.3];
const existingIdx = data.buildings.findIndex((b) => b.id === PALAZZO_ID);
const palazzoRecord = {
  id: PALAZZO_ID,
  kind: 'civic',
  name: 'Palazzo Comunale',
  x: -27.8,
  z: 66.2,
  h: 17.5,
  area: 1360.5,
  landmark: 'comunale',
  poly: palazzoPoly,
  roof: 0xa45d43
};
if (existingIdx >= 0) data.buildings[existingIdx] = palazzoRecord;
else data.buildings.push(palazzoRecord);

// 3. Ensure churches in the centre/periphery carry clean landmark tags where helpful
for (const b of data.buildings) {
  if (b.name === 'Chiesa del Sacro Cuore' && !b.landmark) b.landmark = 'sacro-cuore';
  if (b.name === 'San Paolo' && !b.landmark) b.landmark = 'sanpaolo';
}

// 4. Correct stale place coordinates for Palazzo Comunale and Obelisco di Garibaldi
for (const place of data.places) {
  if (place.id === 'comunale') {
    place.x = -27.8;
    place.z = 66.2;
  } else if (place.id === 'obelisco') {
    place.x = -13.4;
    place.z = 32.7;
  } else if (place.id === 'piazza-garibaldi') {
    place.x = -13.4;
    place.z = 26.0;
  }
}

data.meta.counts.buildings = data.buildings.length;

writeFileSync(file, JSON.stringify(data));
console.log(
  `Patched ${file}: restored historic Palazzo Comunale at (${palazzoRecord.x}, ${palazzoRecord.z}), total buildings=${data.buildings.length}`
);
