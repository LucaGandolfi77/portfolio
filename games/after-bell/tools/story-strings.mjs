/* Collects every English story string that goes through loc() (dialogue, choices, scene titles, boss speech, quiz). Used by the
   Italian dictionary builder and by test/i18n.test.mjs, which fails when a line has no Italian entry. */
import { BEATS, EPILOGUE, ENDING_TRUE, ENDING_GRAD, graduationScene } from '../js/data/beats.js';
import { LINK_SCENES } from '../js/data/cast.js';
import { CHATS } from '../js/data/chats.js';
import { QUIZ } from '../js/data/quiz.js';
import { TALK_PROMPTS } from '../js/combat.js';
import { SPECIES } from '../js/data/echoes.js';
import { EXTRA_STORY } from '../js/data/story-extra.js';

export function collect() {
  const out = []; const add = (x) => { if (typeof x === 'string' && x && !out.includes(x)) out.push(x); };
  const line = (l) => { if (Array.isArray(l)) { if (typeof l[1] === 'string') add(l[1]); } else if (l && l.c) for (const o of l.c) { add(o[0]); if (o[2]) line(o[2]); } };
  for (const b of BEATS) { add(b.title); if (typeof b.scene !== 'function') b.scene.forEach(line); }
  const s = { links: { tank: { rank: 4 }, priya: { rank: 4 }, raven: { rank: 4 }, amara: { rank: 4 }, bea: { rank: 4 }, abe: { rank: 4 }, ortega: { rank: 4 } }, flags: { tower_boss: true } };
  graduationScene(s).forEach(line); Object.values(EPILOGUE).forEach(add); [...ENDING_TRUE, ...ENDING_GRAD].forEach(line);
  for (const k of Object.keys(LINK_SCENES)) for (const r of Object.keys(LINK_SCENES[k])) { const sc = LINK_SCENES[k][r]; add(sc.title); sc.lines.forEach(line); }
  for (const k of Object.keys(CHATS)) for (const c of CHATS[k]) { c.lines.forEach(line); for (const o of c.c || []) { add(o[0]); if (o[2]) line(o[2]); } }
  for (const q of QUIZ) { add(q.q); q.a.forEach(add); }
  for (const p of TALK_PROMPTS) Object.values(p.a).forEach(add);
  for (const sp of Object.values(SPECIES)) for (const ph of sp.phases || []) add(ph.say);
  EXTRA_STORY.forEach(add);
  return out;
}
