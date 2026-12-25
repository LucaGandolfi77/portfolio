#!/usr/bin/env node
/* Valida tutti i casi di Voci di Nebbia. Uso: node games/csi-fidenza/tools/validate-cases.mjs */
import { CASES } from '../js/cases/index.js';
import { validateCase } from '../js/engine/validate.js';
let bad = 0;
for (const cd of CASES) {
  const r = validateCase(cd, { walks: 600 });
  const st = ['easy', 'normal', 'hard'].map((d) => r.stats[d] ? `${d} ${r.stats[d].minMinutes}/${r.stats[d].budget}min` : `${d} -`).join(', ');
  console.log(`${r.ok ? 'OK  ' : 'FAIL'} ${cd.id}: ${st}; ${r.stats.walks || 0} walks, ${r.stats.states || 0} states`);
  for (const e of r.errors) console.log('   error:', e);
  for (const w of r.warnings) console.log('   warn: ', w);
  if (!r.ok) bad++;
}
process.exit(bad ? 1 : 0);
