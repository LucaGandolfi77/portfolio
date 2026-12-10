import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
assert(html.includes('id="menuChip"'), 'menuChip missing in index.html');
assert(html.includes('id="sHotelMenu"'), 'sHotelMenu missing in index.html');
assert(html.includes('id="habboCard"'), 'habboCard missing in index.html');
assert(html.includes('id="chatLog"'), 'chatLog missing in index.html');
assert(html.includes('id="wardrobePrev"'), 'wardrobePrev missing in index.html');
assert(html.includes('src="js/audio.js"'), 'audio.js script tag missing');
assert(!html.includes('Nuida'), 'typo Nuida still present in index.html');

const core = fs.readFileSync(path.join(ROOT, 'js/core.js'), 'utf8');
assert(!core.includes("if (id === 'camera') { openBuilder(); return; }"), 'camera bug still present');
for (const sym of ['findPath', 'ROOM_DOORS', 'ROOM_THEMES', 'openHabboCard', 'giveRespect', 'startMusicalChairs', 'paintWardrobePreview', 'setChipLabel']) {
  assert(core.includes(sym), `missing ${sym} in core.js`);
}

const rooms = ['atrio', 'sala_giochi', 'piscina', 'discoteca', 'giardino', 'bar', 'terrazza', 'cucina', 'stanza_segreta', 'camera', 'sotterraneo'];
for (const r of rooms) {
  const p = path.join(ROOT, 'assets/generated/rooms', r + '.webp');
  assert(fs.existsSync(p), `missing room plate: ${r}.webp`);
}

const propsMeta = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/generated/props/props.json'), 'utf8'));
assert(Object.keys(propsMeta.props).length >= 80, 'expected >= 80 props in props.json');

const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
for (const f of ['./js/gfx.js', './js/audio.js', './js/story-data.js', './js/story.js']) {
  assert(sw.includes(f), `sw.js missing ${f}`);
}

console.log('✓ habbo-test.mjs passed (DOM, core.js fixes, 11 room plates, props, sw.js)');
