#!/usr/bin/env node
/* Validates Scarlius dialogue data, IT/EN copy, node targets and Fidenza copy.
 * Run: node scripts/check-copy.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';

const ROOT = new URL('..', import.meta.url);
const data = fs.readFileSync(new URL('js/data.js', ROOT), 'utf8');
const sandbox = {
  window: {},
  localStorage: { getItem: () => null, setItem: () => {} },
  console
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(data, sandbox);

const SC = sandbox.SCARLIUS;
const problems = [];
const special = new Set(['@end', '@flair', '@basket', '@dj', '@finale']);
const nodeIds = Object.keys(SC.DATA.nodes).filter((id) => id !== 'items');
let dialogueNodes = 0;

for (const [id, node] of Object.entries(SC.DATA.nodes)) {
  if (id === 'items') continue;
  if (!node.t || !node.t.it || !node.t.en) problems.push(`${id}: missing IT/EN text`);
  if (node.t && (node.t.it.trim().length < 8 || node.t.en.trim().length < 8)) problems.push(`${id}: text too short`);
  for (const opt of node.opts || []) {
    dialogueNodes++;
    if (!opt.l || !opt.l.it || !opt.l.en) problems.push(`${id}: option missing IT/EN`);
    if (!special.has(opt.go) && !SC.DATA.nodes[opt.go]) problems.push(`${id}: dangling option target ${opt.go}`);
  }
}

const allText = JSON.stringify(SC.DATA);
for (const wrong of ['Milano', 'Milan']) {
  if (allText.includes(wrong)) problems.push(`wrong city still present: ${wrong}`);
}
for (const required of ['Fidenza', 'Duomo', 'Via Emilia', 'La Playa']) {
  if (!allText.includes(required)) problems.push(`missing Fidenza detail: ${required}`);
}
for (const [id, room] of Object.entries(SC.DATA.roomMeta)) {
  if (!room.it || !room.en) problems.push(`room ${id}: missing IT/EN name`);
}
for (const [id, item] of Object.entries(SC.DATA.items)) {
  if (!item.name.it || !item.name.en) problems.push(`item ${id}: missing IT/EN name`);
}

const readme = fs.readFileSync(new URL('README.md', ROOT), 'utf8');
const manifest = fs.readFileSync(new URL('manifest.webmanifest', ROOT), 'utf8');
if (/Milano|Milan/.test(readme)) problems.push('README still says Milano/Milan');
if (!/Fidenza/.test(manifest)) problems.push('manifest does not mention Fidenza');

console.log(`Scarlius copy: ${nodeIds.length} nodes, ${dialogueNodes} dialogue options`);
console.log(`Rooms: ${Object.keys(SC.DATA.roomMeta).length}, items: ${Object.keys(SC.DATA.items).length}`);
if (problems.length) {
  console.error('Copy check failed:\n  - ' + problems.join('\n  - '));
  process.exit(1);
}
console.log('All Scarlius dialogue and Fidenza copy verified.');
