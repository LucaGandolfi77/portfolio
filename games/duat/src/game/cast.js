/* Who looks like what, how they stand, and which clip each blow uses. Pure data. */
export const NPC = {
  behemoth: { model: 'behemoth', clip: 'ready', talk: 'talk', scale: 0.95 },
  kharon: { model: 'kharon', clip: 'staff', talk: 'talk', scale: 1.08, hold: null },
  minos: { model: 'minos', clip: 'staff', talk: 'talk', scale: 1.75 },
  lovers: { pair: [{ model: 'pahotep', x: -0.75, clip: 'scribe', yaw: 0.25 }, { model: 'franseshet', x: 0.75, clip: 'harp', yaw: -0.25 }] },
  farinata: { model: 'farinata', clip: 'idle', talk: 'talk', prop: 'sarcophagus_open', lift: 0.25, scale: 1.12 },
  ugonebu: { model: 'ugonebu', clip: 'huddle', prop: 'tomb', lift: 1.5 },
  ulyses: { model: 'ulyses', clip: 'staff', talk: 'talk', scale: 1.2, flame: true },
  ra: { model: 'ra', clip: 'staff', talk: 'talk', scale: 1.5 },
  osiris: { model: 'osiris', clip: 'sit', scale: 1.7, prop: 'throne', lift: 0.6, back: 0.2 },
  anubis: { model: 'anubis', clip: 'staff', talk: 'talk', scale: 1.35 },
  thoth: { model: 'thoth', clip: 'staff', talk: 'talk', scale: 1.3 },
  refuser: { model: 'ushabti', clip: 'idle', talk: 'talk' },
  isis: { model: 'isis', clip: 'chant', scale: 1.35 },
  soul_f: { model: 'soul_f', clip: 'idle', talk: 'talk' }, soul_m: { model: 'soul_m', clip: 'idle', talk: 'talk' }, soul_old: { model: 'soul_old', clip: 'staff', talk: 'talk' },
  musician: { model: 'musician', clip: 'harp' }, scribe: { model: 'ibis_scribe', clip: 'scribe', scale: 1.05 }, gate: { model: 'serpent_gate', clip: 'ready', scale: 2.0 },
};

/* enemy.model -> { model, scale, moves: { attack name: clip }, walk } */
const human = { walk: 'walk', run: 'run', idle: 'idle', ready: 'ready' };
export const FOE = {
  jackal: { model: 'jackal', scale: 1.02, ...human, moves: { thrust: 'thrust', sweep: 'sweep' } },
  jackal_archer: { model: 'jackal_archer', scale: 0.98, ...human, moves: { shot: 'shoot', kick: 'light1' } },
  guardian: { model: 'guardian', scale: 1.32, ...human, moves: { cleave: 'heavy', 'double sweep': 'sweep', stomp: 'slam' } },
  ushabti: { model: 'ushabti', scale: 1.04, ...human, moves: { 'hoe chop': 'heavy', 'flail spin': 'whirl' } },
  mummy: { model: 'mummy', scale: 1.0, walk: 'shamble', run: 'shamble', idle: 'shamble', ready: 'shamble', still: true, moves: { grab: 'slam', slap: 'light2' } },
  shade: { model: 'soul_f', scale: 1, ghost: 0.8, ...human, moves: {} },
  clay: { model: 'clay', scale: 0.95, ...human, walk: 'stalk', moves: {} },
  overseer: { model: 'overseer', scale: 1.7, ...human, moves: {} },
  kharon: { model: 'kharon', scale: 1.08, ...human, moves: { 'oar sweep': 'sweep', 'oar jab': 'thrust' } },
  ulyses: { model: 'ulyses', scale: 1.7, ...human, flame: true, moves: { 'sun beam': 'cast', 'counsel volley': 'cast', 'five-word volley': 'chant', 'sweeping noon': 'sweep', 'solar pulse': 'slam', 'oar of light': 'heavy' } },
  babi: { model: 'babi', scale: 1.75, ...human, moves: {} },
  ibis: { model: 'ibis_scribe', scale: 1.05, ...human, moves: {} },
  croc: { model: 'croc', scale: 1.15, walk: 'walk', run: 'run', idle: 'ready', ready: 'ready', moves: { bite: 'bite', tail: 'tail' } },
  maga: { model: 'maga', scale: 1, walk: 'walk', run: 'run', idle: 'ready', ready: 'ready', moves: {} },
  herald: { model: 'herald', scale: 1, walk: 'walk', run: 'run', idle: 'ready', ready: 'ready', moves: { bite: 'bite', tail: 'tail', charge: 'charge', snap: 'snap', quake: 'quake', pounce: 'pounce' } },
  ammit: { model: 'ammit', scale: 1.1, walk: 'walk', run: 'run', idle: 'ready', ready: 'ready', moves: {} },
  cobra: { model: 'cobra', scale: 1, walk: 'walk', run: 'walk', idle: 'ready', ready: 'ready', moves: {} },
  broodling: { model: 'broodling', scale: 0.85, walk: 'walk', run: 'walk', idle: 'ready', ready: 'ready', moves: {} },
  apep: { model: 'apep', scale: 1.15, walk: 'walk', run: 'walk', idle: 'ready', ready: 'ready', moves: { strike: 'bite', 'coil lash': 'tail', 'venom spit': 'spit', 'double strike': 'snap', 'night tide': 'quake', eclipse: 'beam' } },
  scorpion: { model: 'scorpion', scale: 1, walk: 'walk', run: 'walk', idle: 'ready', ready: 'ready', moves: { sting: 'sting', pinch: 'pinch' } },
  ba: { model: 'ba', scale: 1.25, walk: 'walk', run: 'walk', idle: 'ready', ready: 'ready', fly: 1.5, moves: {} },
};
export const foeLook = d => FOE[d.model] || FOE.jackal;
/* creatures an hour needs before it can be shown */
export function castOf(z, enemies) {
  const s = new Set(['hero']);
  const foe = t => { const d = enemies[t]; if (!d || d.object) return; s.add(foeLook(d).model); if (d.summon) foe(d.summon.type); };
  for (const e of [...z.enemies, ...z.ngEnemies]) foe(e.type);
  if (z.boss) foe(z.boss.type);
  if (z.ammit) foe('ammit');
  for (const g of Object.values(z.ambush || {})) for (const e of g) foe(e.type);
  if (z.enemies.some(e => e.type === 'jackal_sentinel')) foe('anubis_guardian');
  for (const m of z.mech) { for (const w of m.waves || []) for (const f of w.foes) foe(f.type); if (m.kind === 'moulds') foe(m.type || 'clay_servant'); for (const f of m.wrong || []) foe(f.type); }
  const npc = id => { const n = NPC[id] || NPC.soul_m; for (const q of n.pair || [n]) s.add(q.model); };
  for (const n of z.npcs) { npc(n.look || n.id); if (enemies[n.id]) foe(n.id); }
  for (const e of z.extras || []) npc(e.look);
  return [...s];
}

/* which skeleton each creature wears; the rest share the human one */
export const RIGS = { croc: 'croc', maga: 'maga', herald: 'herald', ammit: 'ammit', cobra: 'cobra', broodling: 'cobra', serpent_gate: 'cobra', apep: 'apep', scorpion: 'scorpion', ba: 'ba', behemoth: 'cat' };
