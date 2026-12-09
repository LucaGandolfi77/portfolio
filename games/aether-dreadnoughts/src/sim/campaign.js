/* Campaign: eight missions that string the modes, theaters and bosses into a war. Each mission is a match recipe plus up to two
 * bonus objectives (3 stars = win + both). Pure data and pure checks, so it runs in Node tests. */

const NEVER_LOST = { id: 'noloss', text: 'Lose no ship of your fleet' };

export const MISSIONS = [
  { id: 'first-light', n: 1, title: 'First Light', theater: 'sunset', mode: 'domination',
    brief: 'The Iron Syndicate probes the Crown skies. A light squadron, a gentle sunset: take the three beacons and learn your ship.',
    scenario: { allies: ['frigate', 'skiff'], foes: ['skiff', 'skiff', 'frigate'], skill: 0.55 },
    bonus: [{ id: 'time', max: 420, text: 'Win in under 7 minutes' }, NEVER_LOST],
    reward: { sov: 250, xp: 120 }, unlock: { skin: 'verdigris' } },
  { id: 'canyon-gold', n: 2, title: 'Canyon Gold', theater: 'sunset', mode: 'escort',
    brief: 'A bullion zeppelin must run the Rock Canyon. Raider waves are expected from the far end. Keep it afloat.',
    scenario: { skill: 0.6 },
    bonus: [{ id: 'cargo', min: 0.7, text: 'Deliver the cargo with 70% hull' }, { id: 'kills', min: 4, text: 'Sink at least 4 raiders yourself' }],
    reward: { sov: 350, xp: 160 }, unlock: { ship: 'frigate' } },
  { id: 'stormbreakers', n: 3, title: 'Stormbreakers', theater: 'thunderhead', mode: 'domination',
    brief: 'The Tesla storm has driven both fleets low. Lightning picks off whoever climbs: fight in the clouds and mind the glowing columns.',
    scenario: { allies: ['cruiser', 'frigate', 'skiff'], foes: ['cruiser', 'frigate', 'skiff', 'battlecruiser'], skill: 0.65 },
    bonus: [{ id: 'time', max: 480, text: 'Win in under 8 minutes' }, { id: 'hull', min: 0.5, text: 'Finish with 50% hull or more' }],
    reward: { sov: 450, xp: 220 }, unlock: { head: 'serpent' } },
  { id: 'gear-chase', n: 4, title: 'The Gear Chase', theater: 'maelstrom', mode: 'intercept',
    brief: 'A treasury zeppelin is slipping through the Maelstrom of Gears. The current will drag your shells: lead the target and sink it.',
    scenario: { skill: 0.65 },
    bonus: [{ id: 'time', max: 330, text: 'Sink it in under 5½ minutes' }, { id: 'hull', min: 0.6, text: 'Finish with 60% hull or more' }],
    reward: { sov: 500, xp: 250 }, unlock: { skin: 'midnight' } },
  { id: 'lantern-raid', n: 5, title: 'Lantern Raid', theater: 'midnight', mode: 'domination',
    brief: 'Night. Detection is halved and only captured beacons light the enemy. Strike hard from the dark.',
    scenario: { allies: ['cruiser', 'battlecruiser', 'frigate', 'skiff'], foes: ['dread', 'cruiser', 'cruiser', 'frigate', 'skiff'], skill: 0.7 },
    bonus: [{ id: 'time', max: 540, text: 'Win in under 9 minutes' }, NEVER_LOST],
    reward: { sov: 600, xp: 300 }, unlock: { ship: 'cruiser' } },
  { id: 'orbital-duel', n: 6, title: 'Orbital Duel', theater: 'ring', mode: 'domination',
    brief: 'Thin air, low gravity, meteors on a timer. Shells fly long and flat up here: out-range them.',
    scenario: { allies: ['battlecruiser', 'cruiser', 'frigate'], foes: ['monitor', 'dread', 'cruiser', 'skiff'], skill: 0.75 },
    bonus: [{ id: 'kills', min: 3, text: 'Sink at least 3 ships yourself' }, { id: 'hull', min: 0.4, text: 'Finish with 40% hull or more' }],
    reward: { sov: 750, xp: 380 }, unlock: { skin: 'ember' } },
  { id: 'halcyon-gambit', n: 7, title: 'The Halcyon Gambit', theater: 'sunset', mode: 'carrier',
    brief: 'The Syndicate flagship is a flying hangar. While three or more drones fly, its Aegis turns shells aside. Clear the swarm, then crack the hull.',
    scenario: { skill: 0.75 },
    bonus: [{ id: 'time', max: 600, text: 'Sink it in under 10 minutes' }, { id: 'noloss', text: 'Lose no ship of your fleet' }],
    reward: { sov: 1000, xp: 500 }, unlock: { skin: 'ivory', head: 'valkyrie' } },
  { id: 'leviathan', n: 8, title: 'The Brass Leviathan', theater: 'maelstrom', mode: 'colossus',
    brief: 'The war ends here. The Leviathan rises over the Maelstrom, its Aether Core hanging bare. Put armour-piercing shells through it.',
    scenario: { skill: 0.8 },
    bonus: [{ id: 'time', max: 840, text: 'Sink it in under 14 minutes' }, { id: 'core', min: 6, text: 'Land 6 Aether Core hits' }],
    reward: { sov: 2000, xp: 900 }, unlock: { skin: 'aurora' } }
];

export function mission(id) { return MISSIONS.find(m => m.id === id) || null; }

/* Is this mission open? The first always is, each next one needs the one before cleared. */
export function isOpen(camp, id) {
  const i = MISSIONS.findIndex(m => m.id === id);
  if (i < 0) return false;
  return i === 0 || !!(camp.done[MISSIONS[i - 1].id]);
}

/* Match options for a mission: pass to createMatch(mission.mode, ...). */
export function missionOptions(m, save) {
  const d = save.d;
  return { ...m.scenario, theater: m.theater, playerClass: d.ship, up: d.up, figurehead: d.head };
}

/* Evaluate a finished match against a mission: { won, stars, objectives:[{text, ok}] }. */
export function evaluate(m, w) {
  const p = w.player, won = !!(w.result && p && w.result.winner === p.team);
  const lost = w.ships.filter(s => s.team === (p ? p.team : 0) && s !== p && !s.alive).length;
  const objectives = m.bonus.map(o => {
    let ok = false;
    if (won) {
      if (o.id === 'time') ok = w.time <= o.max;
      else if (o.id === 'noloss') ok = lost === 0 && p.alive;
      else if (o.id === 'hull') ok = p.alive && p.hp / p.maxHp >= o.min;
      else if (o.id === 'cargo') ok = !!(w.cargo && w.cargo.alive && w.cargo.hp / w.cargo.maxHp >= o.min);
      else if (o.id === 'kills') ok = p.stat.kills >= o.min;
      else if (o.id === 'core') ok = p.stat.cit >= o.min;
    }
    return { text: o.text, ok };
  });
  const stars = won ? 1 + objectives.filter(o => o.ok).length : 0;
  return { won, stars, objectives };
}
