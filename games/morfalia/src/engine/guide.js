/* ===== MORFALIA · Orsola's guide: what to do now, and where =====
 * guideFor(sim) reads the current quest and the save and answers with
 *   { hint, x, y, dock }  a short line, an optional place in the world, an optional dock button to light.
 * Nothing is stored: an old save gets the right hint too.
 */
import { ITEMS, RECIPES } from '../data/items.js';
import { REGIONS } from '../data/config.js';
import { BIOMINI_BY_ID } from '../data/biomini.js';

const NODE_OF = {
  wood: 'node_wood', stone: 'node_stone', clay: 'node_clay', herb: 'node_herb', berry: 'node_berry', sand_ore: 'node_sand',
  shell: 'node_shell', iron_ore: 'node_iron', spark_core: 'node_spark', glow_mushroom: 'node_mushroom', pollen: 'node_pollen', crystal: 'node_crystal'
};
const RECIPE_OF = Object.fromEntries(RECIPES.map((r) => [r.out, r]));
const VISIT = { q2_visit_costa: 'costa', q3_visit_creste: 'creste', q4_visit_foresta: 'foresta', q5_visit_isole: 'isole' };
const TOWER = { q1_sanctuary: 'landa', q2_sanctuary: 'costa', q3_sanctuary: 'creste', q4_sanctuary: 'foresta', q5_sanctuary: 'isole' };

function nearest(sim, type) {
  const p = sim.state.player;
  let best = null, bd = Infinity;
  for (const o of Object.values(sim.region.objects)) {
    if (o.type !== type) continue;
    const d = Math.hypot(o.x + 0.5 - p.x, o.y + 0.5 - p.y);
    if (d < bd) { bd = d; best = o; }
  }
  return best && { x: best.x + 0.5, y: best.y + 0.5 };
}

const goTo = (sim, region) => ({ hint: `Apri la Mappa: ${REGIONS.find((r) => r.id === region).name}`, dock: 'map' });

/** How to get `n` of an item: gather it, or craft it (looking into its recipe). */
function obtain(sim, id, n) {
  const have = sim.state.inventory[id] || 0;
  if (have >= n) return null;
  const it = ITEMS[id];
  if (NODE_OF[id]) {
    const at = nearest(sim, NODE_OF[id]);
    if (at) return { hint: `Tocca per raccogliere: ${it.icon} ${it.name} ${have}/${n}`, ...at };
    const home = { sand_ore: 'costa', shell: 'costa', iron_ore: 'creste', spark_core: 'creste', glow_mushroom: 'foresta', pollen: 'foresta', crystal: 'isole' }[id] || 'landa';
    if (sim.state.currentRegion !== home && sim.state.unlockedRegions.includes(home)) return { ...goTo(sim, home), hint: `${it.icon} ${it.name}: si trova in ${REGIONS.find((r) => r.id === home).name}` };
    return { hint: `${it.icon} ${it.name}: ricrescono col nuovo giorno` };
  }
  const rec = RECIPE_OF[id];
  if (!rec) return { hint: `Serve ${it.icon} ${it.name} ${have}/${n}` };
  for (const [k, q] of Object.entries(rec.cost)) {
    const g = obtain(sim, k, q);
    if (g) return g;
  }
  return { hint: `Crea: ${it.icon} ${it.name} ${have}/${n}`, dock: 'craft' };
}

const placed = (sim, type) => Object.values(sim.region.objects).some((o) => o.type === type);

export function guideFor(sim) {
  const s = sim.state;
  const q = sim.getCurrentQuest();
  if (!q) return null;
  if (s.buildItemId) return { hint: 'Tocca una casella libera, anche lontana' };
  if (VISIT[q.id]) return goTo(sim, VISIT[q.id]);

  if (q.id === 'q1_gather') {
    if (!s.tutWalk && !s.stats.gathered.wood) return { hint: 'Tocca il terreno per camminare', x: 30.5, y: 28.5 };
    const g = s.stats.gathered;
    const id = (g.wood || 0) < 4 ? 'wood' : 'stone';
    const at = nearest(sim, NODE_OF[id]);
    return { hint: id === 'wood' ? 'Tocca i rami per raccoglierli' : 'Ora le pietre', ...(at || {}) };
  }
  if (q.id === 'q1_first_friend') {
    if (!s.befriended.includes('fogliolo')) {
      const f = sim.region.residents.find((r) => r.id === 'fogliolo');
      if (f) return { hint: 'Tocca Fogliolo: vuole conoscerti', x: f.x, y: f.y };
    }
    for (const id of ['campfire', 'log_bench']) {
      if (placed(sim, id)) continue;
      const g = obtain(sim, id, 1);
      return g || { hint: `Posa ${ITEMS[id].icon} ${ITEMS[id].name}${id === 'log_bench' ? ' vicino al Falò' : ''}`, dock: 'bag' };
    }
    return { hint: 'Falò e Panchina devono stare vicini' };
  }
  if (TOWER[q.id]) {
    const region = TOWER[q.id];
    const r = REGIONS.find((x) => x.id === region);
    if (!s.regions[region].sanctuaryRepaired) {
      for (const [id, n] of Object.entries(r.sanctuaryCost)) {
        const g = obtain(sim, id, n);
        if (g) return g;
      }
      if (s.currentRegion !== region) return goTo(sim, region);
      return { hint: `Hai tutto! Ripara: ${r.sanctuaryName}`, x: r.sanctuaryPos.x + 0.5, y: r.sanctuaryPos.y + 0.5 };
    }
  }
  if (q.id === 'q1_harmony' || TOWER[q.id]) {
    const gift = sim.region.residents.find((x) => x.hasGift);
    if (gift) return { hint: `${BIOMINI_BY_ID[gift.id]?.name || 'Un Biomino'} ha un dono per te`, x: gift.x, y: gift.y };
    return { hint: s.unlockedPowers.includes('sprout') ? 'Un Habitat nuovo, o fiori con Germoglio' : 'Costruisci un Habitat nuovo', dock: 'habitats' };
  }
  return { hint: 'Guarda che cosa serve negli Habitat', dock: 'habitats' };
}

/** Which dock buttons make sense yet: the interface grows with the game. */
export function dockFor(sim) {
  const s = sim.state;
  const past = s.chapter > 1;
  const gathered = Object.keys(s.stats.gathered).length > 0;
  return {
    story: true,
    bag: true,
    craft: past || gathered,
    dex: past || s.befriended.length > 0,
    habitats: past || s.completedQuests.includes('q1_gather'),
    map: past || s.unlockedRegions.length > 1
  };
}
