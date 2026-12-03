/* Reads the data a Blender court carries in its glTF extras (see blender/make_court.py). PURE: works on any tree of
   {name, userData, children, position} objects (three.js nodes in the game, plain objects in the tests). */
export const COURT_DEFAULTS = {
  id: 'procedural', name: 'Procedural court', surface: 'hard', gravity: 9.81, wind_x: 0, wind_z: 0,
  sky_top: '#5fb0f0', sky_horizon: '#cfe9ff', fog: '#8fd0ff',
  base: 11.885, half: 4.115, service: 6.4, net_height: 0.914, wall_z: -6
};
export const SURFACES = ['hard', 'clay', 'grass', 'sand', 'snow'];

/** @returns {{info, spawns, roles:{net,wall,sky,line,floor}, crowd:Array<{x,y,z}>}} */
export function readCourt(root) {
  const out = { info: { ...COURT_DEFAULTS }, spawns: {}, roles: { net: [], wall: [], sky: [], line: [], floor: [] }, crowd: [] };
  const visit = (n) => {
    const u = n.userData || {};
    if (u.role === 'info') out.info = { ...COURT_DEFAULTS, ...u };
    else if (u.role && out.roles[u.role]) out.roles[u.role].push(n);
    if (u.spawn && n.position) out.spawns[u.spawn] = { x: n.position.x, y: n.position.y, z: n.position.z };
    if (u.crowd && n.position) out.crowd.push({ x: n.position.x, y: n.position.y, z: n.position.z });
    for (const c of n.children || []) visit(c);
  };
  visit(root);
  if (!SURFACES.includes(out.info.surface)) out.info.surface = 'hard';
  return out;
}

/** The court geometry the game's rules and physics assume, compared with what the model says. Returns warnings. */
export function checkCourt(info, expected) {
  const w = [];
  for (const k of ['base', 'half', 'service', 'net_height', 'wall_z']) {
    if (expected[k] !== undefined && Math.abs((info[k] ?? NaN) - expected[k]) > 0.02) w.push(`${k}: model ${info[k]} vs game ${expected[k]}`);
  }
  return w;
}

/** The physics environment a court asks for: {surface, gravity, wind:{x,z}} (see physics.envOf). */
export function courtEnv(info) {
  const i = info || COURT_DEFAULTS;
  return { surface: i.surface || 'hard', gravity: Number.isFinite(i.gravity) ? i.gravity : 9.81, wind: { x: +i.wind_x || 0, z: +i.wind_z || 0 } };
}
