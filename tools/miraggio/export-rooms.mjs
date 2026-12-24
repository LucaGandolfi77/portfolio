// Esporta stanze e oggetti di Miraggio Hotel in JSON per gli script Blender.
// node tools/miraggio/export-rooms.mjs  ->  tools/blender/miraggio_rooms.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { ROOMS, PROPS } = await import(path.join(ROOT, 'games/miraggio-hotel/js/content/rooms.js'));
const { FURNITURE } = await import(path.join(ROOT, 'games/miraggio-hotel/js/content/items.js'));
const out = { rooms: ROOMS, props: PROPS, furniture: FURNITURE.map((f) => ({ id: f.id, prop: f.prop || f.id })) };
fs.writeFileSync(path.join(ROOT, 'tools/blender/miraggio_rooms.json'), JSON.stringify(out, null, 1) + '\n');
console.log('rooms', Object.keys(ROOMS).length, 'props', Object.keys(PROPS).length);
