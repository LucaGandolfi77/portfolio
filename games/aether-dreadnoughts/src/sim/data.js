/* Static game data: ship classes, ordnance, tiers, upgrades, figureheads. Pure data, no rendering. */

export const KN = 1.5;                       // metres per second per knot (stylised scale)
export const DT = 1 / 60;                    // fixed simulation step
export const GRAVITY = 40;                   // shell gravity, m/s^2 (stylised)
export const ARENA = 3400;                   // half-size of the square arena
export const CLOUD_TOP = 90;                 // y of the cloud sea surface
export const TIER_ALT = [170, 460, 900];     // Low Cloud-Skim, Mid Cruise, High Stratosphere
export const TIER_NAMES = ['LOW CLOUD-SKIM', 'MID CRUISE', 'HIGH STRATOSPHERE'];
export const TIER_DETECT = [0.6, 1.0, 1.25]; // detectability by tier (stealth vs exposure)
export const TIER_RANGE = [0.9, 1.0, 1.18];  // gun range by tier (high = longer reach)

export const THROTTLE = [
  { id: 0, name: 'FULL ASTERN', f: -0.35 },
  { id: 1, name: 'STOP', f: 0 },
  { id: 2, name: '1/4', f: 0.25 },
  { id: 3, name: '1/2', f: 0.5 },
  { id: 4, name: '3/4', f: 0.75 },
  { id: 5, name: 'FULL AHEAD', f: 1 }
];

/* Ordnance slots: 1 HE thermite, 2 AP, 3 special (torpedo / arc). */
export const ORDNANCE = {
  he: { id: 'he', key: 1, name: 'HE Thermite', fire: 0.34, pen: 0, ricochet: false },
  ap: { id: 'ap', key: 2, name: 'AP Brass', fire: 0, pen: 1, ricochet: true }
};

export const CLASSES = {
  skiff: {
    id: 'skiff', name: 'Aether Skiff', klass: 'Hornet Class', role: 'Destroyer',
    blurb: 'Fast and fragile. Clockwork flak, sky-torpedoes, steam shroud, boiler overdrive.',
    model: 'skiff_corsair', knots: 45, hp: 2400,
    L: 70, W: 18, H: 20,
    accel: 0.16, yawLag: 0.5, maxTurn: 0.62, rudderTime: 1.6, climb: 65,
    detect: 1900, range: 1900,
    armor: { belt: 6, end: 5, deck: 5 },
    barrels: 1, turrets: [{ z: 22, arc: 280, dir: 0 }, { z: -20, arc: 280, dir: 180 }],
    reload: 2.6, shellSpeed: 640, spread: 0.0055,
    he: { dmg: 120, fireCh: 0.28 }, ap: { dmg: 160, pen: 38 },
    guns: { he: 'Clockwork Flak', ap: 'Clockwork Flak AP' },
    special: { name: 'Sky-Torpedoes', key: 3, kind: 'torp', cd: 13, dmg: 2400, speed: 112, life: 21, count: 2 },
    utility: [{ id: 'shroud', key: 'G', name: 'Steam-Cloud Shroud', cd: 38, dur: 14 },
              { id: 'overdrive', key: 'B', name: 'Boiler Overdrive', cd: 26, dur: 6 }],
    look: { hull: 0.32, prop: 3.6, chim: [[0.5, -6]], bridge: 6, tesla: null, gat: [] },
    cost: { sov: 0, xp: 0 }
  },
  frigate: {
    id: 'frigate', name: 'Gale Frigate', klass: 'Harrier Class', role: 'Light Cruiser',
    blurb: 'Quick and well-gunned. Three single-barrel flak turrets, sky-torpedoes, Aether Radar, boiler overdrive.',
    model: 'frigate_gale', knots: 40, hp: 4300,
    L: 96, W: 22, H: 26,
    accel: 0.13, yawLag: 0.8, maxTurn: 0.46, rudderTime: 2.3, climb: 52,
    detect: 2300, range: 2200,
    armor: { belt: 14, end: 8, deck: 10 },
    barrels: 1, turrets: [{ z: 34, arc: 280, dir: 0 }, { z: -32, arc: 280, dir: 180 }, { z: -4, arc: 220, dir: 0 }],
    reload: 3.4, shellSpeed: 620, spread: 0.0052,
    he: { dmg: 175, fireCh: 0.3 }, ap: { dmg: 290, pen: 55 },
    guns: { he: 'Gale Flak', ap: 'Gale Armor-Piercing' },
    special: { name: 'Sky-Torpedoes', key: 3, kind: 'torp', cd: 16, dmg: 2100, speed: 105, life: 22, count: 2 },
    utility: [{ id: 'radar', key: 'G', name: 'Aether Radar', cd: 45, dur: 9 },
              { id: 'overdrive', key: 'B', name: 'Boiler Overdrive', cd: 32, dur: 5 }],
    look: { hull: 0.29, prop: 4.4, chim: [[0.5, -14], [-0.5, -14]], bridge: 18, tesla: null, gat: [] },
    cost: { sov: 500, xp: 150 }
  },
  cruiser: {
    id: 'cruiser', name: 'Tesla Cruiser', klass: 'Volta Class', role: 'Cruiser',
    blurb: 'Mid-range brawler. Incendiary flak, AP brass, Tesla Arc, Aether Radar.',
    model: 'cruiser_tesla', knots: 34, hp: 7200,
    L: 120, W: 26, H: 30,
    accel: 0.10, yawLag: 1.1, maxTurn: 0.34, rudderTime: 3.2, climb: 42,
    detect: 2700, range: 2500,
    armor: { belt: 28, end: 14, deck: 18 },
    barrels: 2, turrets: [{ z: 38, arc: 280, dir: 0 }, { z: -30, arc: 280, dir: 180 }, { z: 6, arc: 200, dir: 180 }],
    reload: 5.0, shellSpeed: 600, spread: 0.0048,
    he: { dmg: 260, fireCh: 0.34 }, ap: { dmg: 520, pen: 80 },
    guns: { he: 'Incendiary Flak', ap: 'Armor-Piercing Brass' },
    special: { name: 'Tesla Arc Projector', key: 3, kind: 'arc', cd: 9, dmg: 430, range: 700, chain: 3, chainRange: 420, jam: 5 },
    utility: [{ id: 'radar', key: 'G', name: 'Aether Radar', cd: 50, dur: 10 }],
    look: { hull: 0.34, prop: 5.5, chim: [[0.5, 10], [-0.5, 10]], bridge: 24, tesla: [0, 0.6, -10], gat: [] },
    cost: { sov: 900, xp: 350 }
  },
  battlecruiser: {
    id: 'battlecruiser', name: 'Storm Battlecruiser', klass: 'Tempest Class', role: 'Battlecruiser',
    blurb: 'Four twin turrets and a Storm Coil Array. Faster than a dreadnought, heavier than a cruiser.',
    model: 'battlecruiser_tempest', knots: 29, hp: 11500,
    L: 158, W: 33, H: 39,
    accel: 0.075, yawLag: 1.7, maxTurn: 0.25, rudderTime: 4.2, climb: 34,
    detect: 3000, range: 2800,
    armor: { belt: 55, end: 26, deck: 30 },
    barrels: 2, turrets: [{ z: 52, arc: 280, dir: 0 }, { z: 20, arc: 210, dir: 0 }, { z: -20, arc: 210, dir: 180 }, { z: -52, arc: 280, dir: 180 }],
    reload: 6.4, shellSpeed: 580, spread: 0.0044,
    he: { dmg: 390, fireCh: 0.36 }, ap: { dmg: 940, pen: 118 },
    guns: { he: 'Storm Thermite', ap: 'Storm Armor-Piercing' },
    special: { name: 'Storm Coil Array', key: 3, kind: 'arc', cd: 11, dmg: 620, range: 820, chain: 4, chainRange: 460, jam: 6 },
    utility: [{ id: 'radar', key: 'G', name: 'Aether Radar', cd: 48, dur: 10 }],
    look: { hull: 0.35, prop: 6.4, chim: [[0.5, -2], [-0.5, -2]], bridge: 2, tesla: [0, 0.6, -14], gat: [] },
    cost: { sov: 1700, xp: 700 }
  },
  dread: {
    id: 'dread', name: 'Sky-Dreadnought', klass: 'Sovereign Class', role: 'Battleship',
    blurb: 'Huge HP, thick belt, slow circle. Triple 400mm Steam-Rail Cannons, Gatling PD, hull patching.',
    model: 'dreadnought_sovereign', knots: 24, hp: 17000,
    L: 190, W: 40, H: 48,
    accel: 0.055, yawLag: 2.4, maxTurn: 0.16, rudderTime: 5.5, climb: 26,
    detect: 3300, range: 3000,
    armor: { belt: 90, end: 40, deck: 45 },
    barrels: 3, turrets: [{ z: 58, arc: 270, dir: 0 }, { z: -52, arc: 270, dir: 180 }],
    reload: 9.0, shellSpeed: 560, spread: 0.0040,
    he: { dmg: 640, fireCh: 0.4 }, ap: { dmg: 1550, pen: 150 },
    guns: { he: 'Thermite Steam-Rail', ap: 'AP Steam-Rail' },
    special: null,
    utility: [{ id: 'patch', key: 'G', name: 'Emergency Hull Patching', cd: 55, dur: 6 }],
    look: { hull: 0.36, prop: 8, chim: [[0.5, 20], [-0.5, 20], [0.5, -18], [-0.5, -18]], bridge: 0, tesla: null, gat: [[0.44, 20], [-0.44, 20]] },
    pd: true,
    cost: { sov: 2600, xp: 1100 }
  },
  monitor: {
    id: 'monitor', name: 'Siege Monitor', klass: 'Bastion Class', role: 'Siege Ship',
    blurb: 'Armoured citadel on twin gasbags. Two forward quad-barrel turrets, the longest reach in the fleet, Gatling point defence and hull patching. Barely turns.',
    model: 'monitor_bastion', knots: 16, hp: 21000,
    L: 170, W: 46, H: 42,
    accel: 0.04, yawLag: 3.2, maxTurn: 0.11, rudderTime: 7, climb: 18,
    detect: 3200, range: 3300,
    armor: { belt: 130, end: 60, deck: 70 },
    barrels: 4, turrets: [{ z: 60, arc: 200, dir: 0 }, { z: 30, arc: 200, dir: 0 }],
    reload: 12.5, shellSpeed: 540, spread: 0.0034,
    he: { dmg: 700, fireCh: 0.42 }, ap: { dmg: 1700, pen: 190 },
    guns: { he: 'Thermite Siege Rail', ap: 'AP Siege Rail' },
    special: null,
    utility: [{ id: 'patch', key: 'G', name: 'Emergency Hull Patching', cd: 50, dur: 7 }],
    look: { hull: 0.4, prop: 7, chim: [[0.08, -36], [-0.08, -36]], bridge: -14, tesla: null, gat: [[0.34, -52], [-0.34, -52]] },
    pd: true,
    cost: { sov: 3400, xp: 1600 }
  },
  colossus: {
    id: 'colossus', name: 'Brass Leviathan', klass: 'Colossus Class', role: 'Boss',
    blurb: 'A 330 m clockwork fortress on five gasbags. Six triple turrets, Gatling screens and a glowing Aether Core hanging under the keel: put armour-piercing shells through it.',
    model: 'leviathan_colossus', knots: 12, hp: 40000,
    L: 330, W: 84, H: 74,
    accel: 0.03, yawLag: 4.2, maxTurn: 0.08, rudderTime: 9, climb: 10,
    detect: 4300, range: 3000,
    armor: { belt: 140, end: 90, deck: 80 },
    barrels: 3, turrets: [{ z: 120, arc: 280, dir: 0 }, { z: 70, arc: 280, dir: 0 }, { z: 20, arc: 280, dir: 0 }, { z: -30, arc: 280, dir: 180 }, { z: -80, arc: 280, dir: 180 }, { z: -130, arc: 280, dir: 180 }],
    reload: 10.0, shellSpeed: 580, spread: 0.0046,
    he: { dmg: 520, fireCh: 0.4 }, ap: { dmg: 1200, pen: 150 },
    guns: { he: 'Thermite Leviathan Rail', ap: 'AP Leviathan Rail' },
    special: null, utility: [],
    look: { hull: 0.4, prop: 10, chim: [[0.5, 30], [-0.5, 30], [0.5, -40], [-0.5, -40]], bridge: 0, tesla: null, gat: [[0.4, 60], [-0.4, 60]] },
    pd: true, boss: true, turretScale: 1.9,
    cost: { sov: 0, xp: 0 }
  },
  carrier: {
    id: 'carrier', name: 'Halcyon Matriarch', klass: 'Carrier Class', role: 'Boss',
    blurb: 'A 300 m flying hangar under three gasbags. Its Aegis field turns most shells aside while three or more drones fly: swat the swarm, then strike the hull.',
    model: 'carrier_halcyon', knots: 14, hp: 20000,
    L: 300, W: 100, H: 58,
    accel: 0.035, yawLag: 3.8, maxTurn: 0.09, rudderTime: 8, climb: 12,
    detect: 4000, range: 2700,
    armor: { belt: 110, end: 70, deck: 70 },
    barrels: 2, turrets: [{ z: 95, arc: 270, dir: 0 }, { z: 40, arc: 270, dir: 0 }, { z: -40, arc: 270, dir: 180 }, { z: -95, arc: 270, dir: 180 }],
    reload: 11.0, shellSpeed: 560, spread: 0.0042,
    he: { dmg: 340, fireCh: 0.4 }, ap: { dmg: 850, pen: 140 },
    guns: { he: 'Thermite Carrier Rail', ap: 'AP Carrier Rail' },
    special: null, utility: [],
    look: { hull: 0.4, prop: 9, chim: [[0.46, -70], [-0.46, -70]], bridge: -20, tesla: null, gat: [[0.38, 70], [-0.38, 70]] },
    pd: true, boss: true, turretScale: 1.7,
    cost: { sov: 0, xp: 0 }
  },
  /* ---- Naval Command: sea-level fleets with 1940s hulls (original designs). No altitude: `naval` pins a ship to the waterline. ---- */
  destroyer: {
    id: 'destroyer', name: 'Kestrel Destroyer', klass: 'Kestrel Class', role: 'Destroyer', naval: true,
    blurb: 'Fast and fragile. Four 5-inch guns, a spread of torpedoes, a smoke generator and flank speed.',
    model: 'destroyer_kestrel', knots: 38, hp: 3800,
    L: 108, W: 13, H: 26,
    accel: 0.16, yawLag: 0.45, maxTurn: 0.5, rudderTime: 1.5, climb: 0,
    detect: 2600, range: 2500,
    armor: { belt: 5, end: 4, deck: 4 },
    barrels: 1, turrets: [{ z: 37, arc: 290, dir: 0 }, { z: 23, arc: 290, dir: 0 }, { z: -25, arc: 290, dir: 180 }, { z: -38, arc: 290, dir: 180 }],
    reload: 3.0, shellSpeed: 700, spread: 0.0048,
    he: { dmg: 125, fireCh: 0.3 }, ap: { dmg: 170, pen: 46 },
    guns: { he: '5-inch HE', ap: '5-inch AP' },
    special: { name: 'Torpedo Salvo', key: 3, kind: 'torp', cd: 15, dmg: 2600, speed: 58, life: 30, count: 3 },
    utility: [{ id: 'shroud', key: 'G', name: 'Smoke Generator', cd: 36, dur: 16 },
              { id: 'overdrive', key: 'B', name: 'Flank Speed', cd: 28, dur: 7 }],
    look: { naval: true }, turretRate: 1.6,
    cost: { sov: 0, xp: 0 }
  },
  lcruiser: {
    id: 'lcruiser', name: 'Marlin Light Cruiser', klass: 'Marlin Class', role: 'Light Cruiser', naval: true,
    blurb: 'Rapid-firing twin 6-inch turrets, a pair of torpedo tubes, radar and flank speed.',
    model: 'lcruiser_marlin', knots: 33, hp: 8200,
    L: 152, W: 16, H: 34,
    accel: 0.12, yawLag: 0.8, maxTurn: 0.36, rudderTime: 2.4, climb: 0,
    detect: 3000, range: 3000,
    armor: { belt: 24, end: 14, deck: 16 },
    barrels: 2, turrets: [{ z: 54, arc: 290, dir: 0 }, { z: 36, arc: 290, dir: 0 }, { z: -34, arc: 290, dir: 180 }, { z: -52, arc: 290, dir: 180 }],
    reload: 4.4, shellSpeed: 680, spread: 0.0046,
    he: { dmg: 190, fireCh: 0.32 }, ap: { dmg: 340, pen: 66 },
    guns: { he: '6-inch HE', ap: '6-inch AP' },
    special: { name: 'Torpedo Tubes', key: 3, kind: 'torp', cd: 19, dmg: 2400, speed: 56, life: 30, count: 2 },
    utility: [{ id: 'radar', key: 'G', name: 'Radar Sweep', cd: 48, dur: 10 },
              { id: 'overdrive', key: 'B', name: 'Flank Speed', cd: 34, dur: 6 }],
    look: { naval: true }, turretRate: 1.3,
    cost: { sov: 800, xp: 250 }
  },
  hcruiser: {
    id: 'hcruiser', name: 'Warden Heavy Cruiser', klass: 'Warden Class', role: 'Heavy Cruiser', naval: true,
    blurb: 'Three triple 8-inch turrets with real armour. Radar, and a damage-control party to put out fires.',
    model: 'hcruiser_warden', knots: 31, hp: 13500,
    L: 188, W: 20, H: 40,
    accel: 0.095, yawLag: 1.1, maxTurn: 0.28, rudderTime: 3.2, climb: 0,
    detect: 3400, range: 3400,
    armor: { belt: 44, end: 24, deck: 28 },
    barrels: 3, turrets: [{ z: 64, arc: 290, dir: 0 }, { z: 44, arc: 290, dir: 0 }, { z: -56, arc: 290, dir: 180 }],
    reload: 6.4, shellSpeed: 660, spread: 0.0042,
    he: { dmg: 310, fireCh: 0.36 }, ap: { dmg: 640, pen: 100 },
    guns: { he: '8-inch HE', ap: '8-inch AP' },
    special: null,
    utility: [{ id: 'radar', key: 'G', name: 'Radar Sweep', cd: 50, dur: 10 }],
    look: { naval: true }, turretRate: 0.95,
    cost: { sov: 1800, xp: 700 }
  },
  battleship: {
    id: 'battleship', name: 'Monarch Battleship', klass: 'Monarch Class', role: 'Battleship', naval: true,
    blurb: 'Three triple 16-inch turrets behind a thick belt, a secondary battery that shreds torpedoes, and a damage-control party.',
    model: 'battleship_monarch', knots: 27, hp: 33000,
    L: 252, W: 33, H: 52,
    accel: 0.05, yawLag: 1.9, maxTurn: 0.17, rudderTime: 4.6, climb: 0,
    detect: 3900, range: 4100,
    armor: { belt: 125, end: 68, deck: 78 },
    barrels: 3, turrets: [{ z: 88, arc: 290, dir: 0 }, { z: 58, arc: 290, dir: 0 }, { z: -82, arc: 290, dir: 180 }],
    reload: 11.5, shellSpeed: 640, spread: 0.0036,
    he: { dmg: 540, fireCh: 0.4 }, ap: { dmg: 1500, pen: 180 },
    guns: { he: '16-inch HE', ap: '16-inch AP' },
    special: null,
    utility: [{ id: 'patch', key: 'G', name: 'Damage Control Party', cd: 52, dur: 7 }],
    look: { naval: true }, pd: true, turretScale: 1.0, turretRate: 0.6,
    cost: { sov: 3800, xp: 1700 }
  },
  zeppelin: {
    id: 'zeppelin', name: 'Bullion Zeppelin', klass: 'Treasury Class', role: 'Cargo',
    blurb: 'Gold-bullion cargo airship. Slow, huge and lightly armed.',
    model: 'dreadnought_sovereign', knots: 17, hp: 13000,
    L: 240, W: 56, H: 64,
    accel: 0.06, yawLag: 3.0, maxTurn: 0.12, rudderTime: 6, climb: 20,
    detect: 2600, range: 0,
    armor: { belt: 30, end: 20, deck: 25 },
    barrels: 0, turrets: [],
    reload: 99, shellSpeed: 500, spread: 0.01,
    he: { dmg: 0, fireCh: 0 }, ap: { dmg: 0, pen: 0 },
    guns: { he: '-', ap: '-' }, special: null, utility: [],
    cost: { sov: 0, xp: 0 }
  }
};

export const PLAYABLE = ['skiff', 'frigate', 'cruiser', 'battlecruiser', 'dread', 'monitor'];
export const NAVAL = ['destroyer', 'lcruiser', 'hcruiser', 'battleship'];     // Naval Command fleet (sea level, no altitude)
export const SEA_Y = CLOUD_TOP;                                              // the waterline of every naval ship
export const SEA_LIFT = 0.25;                                               // a naval ship's origin sits SEA_LIFT * H above the waterline

export const FIRE_DPS = 0.0048;       // fraction of max HP per second per fire
export const FIRE_TIME = 9;
export const CITADEL_MULT = 3;
export const REDLINE = 80;

export const UPGRADES = {
  boiler: { id: 'boiler', name: 'Boiler', desc: 'Slower pressure build, faster cooling, +speed.', max: 3, cost: [300, 650, 1200], nav: { name: 'Engines', desc: '+3.5% top speed per level.', spot: 'funnels' } },
  turrets: { id: 'turrets', name: 'Turrets', desc: 'Faster reload and heavier shells.', max: 3, cost: [350, 700, 1300], nav: { name: 'Gunnery', desc: 'Faster reload and heavier shells.', spot: 'turrets' } },
  tesla: { id: 'tesla', name: 'Tesla Coils', desc: 'Longer, harder Tesla Arc; stronger torpedoes.', max: 3, cost: [300, 650, 1200], nav: { name: 'Fire Control', desc: '+8% gun range and +15% torpedo damage per level.', spot: 'bridge' } }
};

export const FIGUREHEADS = [
  { id: 'none', name: 'Bare Prow', cost: 0 },
  { id: 'eagle', name: 'Brass Eagle', cost: 250 },
  { id: 'serpent', name: 'Copper Serpent', cost: 400 },
  { id: 'valkyrie', name: 'Valkyrie', cost: 600 },
  { id: 'owl', name: 'Clockwork Owl', cost: 500 }
];

export const MODES = {
  domination: { id: 'domination', name: 'Sky Domination', blurb: '5v5. Hold the three Aether Beacons to 1,000 points, or break the enemy fleet.' },
  escort: { id: 'escort', name: 'Convoy Raid: Escort', blurb: 'Guard a gold-bullion zeppelin through the Rock Canyon against raider waves.' },
  intercept: { id: 'intercept', name: 'Convoy Raid: Intercept', blurb: 'Hunt the bullion zeppelin before it clears the canyon.' },
  naval: { id: 'naval', name: 'Naval Command', hidden: true, blurb: '5v5 fleet action at sea. Hold the three Anchorage buoys to 1,000 points or sink the enemy fleet. No altitude: only steam, steel and torpedoes.' },
  carrier: { id: 'carrier', name: 'Carrier Siege', blurb: 'Besiege the Halcyon Matriarch. Its Aegis field holds while three drones fly: break the swarm, then the hull.' },
  training: { id: 'training', name: 'Training Flight', hidden: true, blurb: 'A calm flight over the clouds that teaches the controls.' },
  colossus: { id: 'colossus', name: 'Colossus Hunt', blurb: 'Five ships against the Brass Leviathan: six turrets, drone swarms, a ring-shaped Aether pulse. Put AP through its glowing core.' }
};

export function stats(cls, up) {
  const c = CLASSES[cls];
  const u = up || { boiler: 0, turrets: 0, tesla: 0 };
  return {
    maxSpeed: c.knots * KN * (1 + (c.naval ? 0.035 : 0.02) * u.boiler),
    reload: c.reload * (1 - 0.06 * u.turrets),
    dmgMul: 1 + 0.05 * u.turrets,
    pressureMul: 1 - 0.1 * u.boiler,
    coolMul: 1 + 0.15 * u.boiler,
    specialMul: 1 + 0.15 * u.tesla,
    rangeMul: 1 + 0.08 * u.tesla
  };
}

/* Ship liveries: tints for the hull wood, the gasbag canvas and the trim (verdigris fins, rudder). The default keeps the model's own colours. */
export const SKINS = [
  { id: 'crown', name: 'Crown Standard', cost: 0, hull: null, canvas: null, trim: null },
  { id: 'verdigris', name: 'Verdigris Corsair', cost: 450, hull: 0x1f5a54, canvas: 0xe6dcc0, trim: 0xd3a43c },
  { id: 'midnight', name: 'Midnight Navy', cost: 600, hull: 0x1a2342, canvas: 0x9aa6bd, trim: 0x63d6ff },
  { id: 'ivory', name: 'Ivory & Gold', cost: 800, hull: 0xe9e2cf, canvas: 0xfff7e0, trim: 0xd3a43c },
  { id: 'ember', name: 'Ember Forge', cost: 900, hull: 0x1c1512, canvas: 0xe8873a, trim: 0xc0693a },
  { id: 'aurora', name: 'Aurora Silk', cost: 1200, hull: 0x3b2a6b, canvas: 0xb6f0d6, trim: 0xff9ad5 }
];
