// The guiding thread: one small goal at a time. `at` gives the compass something to point to.
import { PLACES, LUMI } from './regions.js';
import { SP } from './species.js';

const near = (s, p, r) => Math.hypot(s.P.x - p.x, s.P.z - p.z) < r;
const L = Object.fromEntries(LUMI.map((l) => [l.id, l]));
const HOME = PLACES.casa;
const built = (t) => (s) => s.base.countOf(t) > 0;

export const QUESTS = [
  { id: 'cammina', text: ['Raggiungi la lampada spenta di Lina', 'Walk to Lina\'s unlit lamp'], at: () => HOME, test: (s) => near(s, HOME, 5), after: 'lampada' },
  { id: 'legna', text: ['Colpisci gli alberi e raccogli 6 legna', 'Hit trees and gather 6 wood'], n: (s) => [Math.min(6, s.S.inv.legno || 0), 6], at: () => ({ x: HOME.x - 23, z: HOME.z - 9 }), test: (s) => (s.S.inv.legno || 0) >= 6 },
  { id: 'accendi', text: ['Accendi la lampada', 'Light the lamp'], at: () => HOME, test: (s) => s.S.base.lamp >= 1, after: 'accesa' },
  { id: 'sassolino', text: ['Offri bacche al Truciolo, poi disegnalo', 'Offer berries to the Shavelamb, then draw it'], at: (s) => s.mobs.find((m) => m.first) || HOME, test: (s) => s.n('friends') >= 1, after: 'primo' },
  { id: 'banco', text: ['Costruisci un Banco da lavoro (Costruisci)', 'Build a Workbench (Build)'], at: () => HOME, test: built('banco'), reward: { legno: 6, pietra: 4 } },
  { id: 'attrezzi', text: ['Al banco: crea fogli o un attrezzo', 'At the bench: make pages or a tool'], at: (s) => pos(s, 'banco'), test: (s) => s.n('crafted') >= 1 || s.n('gear') >= 1 || s.n('made_foglio') >= 1, reward: { fibra: 6 } },
  { id: 'macchiato', text: ['Lava la Macchia da una creatura ostile con il pennello', 'Wash the Stain off a hostile creature with your brush'], at: (s) => s.nearestFoe(s.P.x, s.P.z, 80) || L.pastello, test: (s) => s.n('washed') + s.n('blots') >= 1 },
  { id: 'due', text: ['Fai amicizia con 3 creature', 'Befriend 3 creatures'], n: (s) => [Math.min(3, s.n('friends')), 3], test: (s) => s.n('friends') >= 3, reward: { foglio: 3 } },
  { id: 'cassa', text: ['Costruisci una Cassa e una Ciotola', 'Build a Chest and a Food bowl'], at: () => HOME, test: (s) => built('cassa')(s) && built('ciotola')(s) },
  { id: 'ceppaia', text: ['Impara e costruisci la Ceppaia', 'Learn and build the Logging yard'], at: () => HOME, test: built('ceppaia') },
  { id: 'forbice', text: ['Disegna un Forbicervo: sa tagliare la legna', 'Draw a Shearstag: it can chop wood'], at: (s) => s.mobs.find((m) => m.side === 'wild' && m.sp === 'forbicervo' && !m.boss) || L.pastello, test: (s) => s.S.crew.some((c) => SP[c.sp].jobs.chop) },
  { id: 'lavoro', text: ['Manda il Forbicervo alla base: Creature › Alla base', 'Send the Shearstag to the base: Creatures › To base'], at: () => HOME, test: (s) => s.n('jobs') >= 3 && s.S.crew.some((c) => c.at === 'base' && SP[c.sp].jobs.chop), after: 'base' },
  { id: 'orto', text: ['Orto: semina, innaffia e raccogli (anche a mano)', 'Field: sow, water and harvest (by hand too)'], at: () => HOME, test: (s) => s.n('reaped') >= 1, reward: { barattolo: 3 } },
  { id: 'sella', text: ['Crea la Sella e cavalca un Forbicervo', 'Make the Saddle and ride a Shearstag'], test: (s) => s.n('rides') >= 1 },
  { id: 'boss1', text: ['Affronta il Gran Forbicervo nella Radura delle Forbici', 'Face the Great Shearstag in Scissor Glade'], at: () => PLACES.arena_pastello, test: (s) => s.S.bosses.pastello },
  { id: 'lume1', text: ['Riaccendi il Lume del Prato', 'Relight the Meadow\'s Light'], at: () => L.pastello, test: (s) => s.S.lumi.pastello, after: 'lume1' },
  { id: 'lampada2', text: ['Porta la lampada al livello 2', 'Raise the lamp to level 2'], at: () => HOME, test: (s) => s.S.base.lamp >= 2, after: 'mira1', reward: { foglio: 4, barattolo: 4 } },
  { id: 'lume2', text: ['Bosco di Carta: libera il Gran Trapuntorso e riaccendi il Lume', 'Paper Wood: free the Great Quiltbear and relight the Light'], at: (s) => (s.S.bosses.carta ? L.carta : PLACES.arena_carta), test: (s) => s.S.lumi.carta, after: 'lume2' },
  { id: 'lume3', text: ['Laguna: libera il Gran Lampadipo e riaccendi il Lume', 'Lagoon: free the Great Chandelopus and relight the Light'], at: (s) => (s.S.bosses.acquerello ? L.acquerello : PLACES.arena_acquerello), test: (s) => s.S.lumi.acquerello, after: 'lume3' },
  { id: 'notte', text: ['Difendi la base in una Notte Bianca', 'Defend the base on a White Night'], at: () => HOME, test: (s) => s.S.base.raids >= 1, reward: { colore: 6 } },
  { id: 'catena', text: ['Fondi 6 lingotti alla Fornace: rame e argilla sono nelle Cave di Terracotta', 'Smelt 6 ingots at the Kiln: copper and clay are in the Terracotta Quarries'], n: (s) => [Math.min(6, s.n('made_lingotto')), 6], at: (s) => ((s.S.inv.rame || 0) >= 2 ? HOME : L.terracotta), test: (s) => s.n('made_lingotto') >= 6 },
  { id: 'lume4', text: ['Terracotta: libera il Gran Dondolo e riaccendi il Lume', 'Terracotta: free the Great Rockinghoof and relight the Light'], at: (s) => (s.S.bosses.terracotta ? L.terracotta : PLACES.arena_terracotta), test: (s) => s.S.lumi.terracotta, after: 'lume4' },
  { id: 'lume5', text: ['Carboncino: libera l\'Organodrago e riaccendi il Lume', 'Charcoal: free the Pipewyrm and relight the Light'], at: (s) => (s.S.bosses.carboncino ? L.carboncino : PLACES.arena_carboncino), test: (s) => s.S.lumi.carboncino, after: 'lume5' },
  { id: 'freddo', text: ['Nel Bianco si gela: serve il Cappotto di livello 2', 'The White is freezing: you need the level 2 Coat'], at: () => HOME, test: (s) => (s.S.gear.cappotto || 0) >= 2 || near(s, PLACES.arena_bianco, 60) },
  { id: 'porta', text: ['Raggiungi la porta in cima al mondo', 'Reach the door at the top of the world'], at: () => PLACES.arena_bianco, test: (s) => s.S.flags.fine },
  { id: 'soglia', text: ['Apri la porta', 'Open the door'], at: () => ({ x: PLACES.arena_bianco.x, z: PLACES.arena_bianco.z - 14 }), test: (s) => s.S.flags.epilogo },
  { id: 'dopo', text: ['Il quaderno è tuo. Finisci di disegnarlo.', 'The notebook is yours. Finish drawing it.'], test: () => false }
];

function pos(s, type) { const b = s.base.blds.find((q) => q.type === type); return b ? s.base.world(b) : HOME; }
