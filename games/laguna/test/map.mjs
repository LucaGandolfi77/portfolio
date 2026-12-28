// Prints the lagoon as text at each level: node test/map.mjs [--quiet]
import * as W from '../src/sim/world.js';
for (const L of [0, 1, 2]) {
  const seen = W.flood(W.cellOf(...W.PLACES.ruota), L); let s = `livello ${L}\n`, foot = 0, boat = 0;
  for (let j = 0; j < W.N; j += 2) { for (let i = 0; i < W.N; i++) { const c = j * W.N + i;
    if (seen[c]) W.afloat(c, L) ? boat++ : foot++;
    s += W.deck[c] ? '=' : W.kind[c] === 1 ? '#' : !seen[c] ? 'x' : W.afloat(c, L) ? '~' : W.depth(c, L) > 0 ? ',' : '.'; } s += '\n'; }
  if (!process.argv.includes('--quiet')) console.log(s); console.log('livello', L, 'a piedi', foot, 'in barca', boat);
  console.log(Object.entries(W.PLACES).concat(W.DOCKS.map((d) => ['pontile ' + d.id, [d.x, d.z]])).filter(([, p]) => !seen[W.cellOf(...p)]).map(([k]) => k).join(' ') || 'tutti i luoghi raggiungibili');
}
