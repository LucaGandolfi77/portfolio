/* Level data from the extras the Blender scripts put on glTF nodes. Pure: it works on a flat node list
   [{name, extras, pos:[x,y,z], bounds:{min:[..],max:[..]} | null}] that the tests build from a GLB's JSON (nodesFromGLB)
   and the game builds from the loaded Three.js scene (nodesFromThree in world.js). Solids are axis-aligned boxes. */
export function nodesFromGLB(json) {
  return (json.nodes || []).map((n) => {
    let bounds = null;
    if (n.mesh !== undefined) {
      const acc = json.accessors[json.meshes[n.mesh].primitives[0].attributes.POSITION];
      if (acc.min && acc.max) bounds = { min: acc.min, max: acc.max };
    }
    return { name: n.name, extras: n.extras || {}, pos: n.translation || [0, 0, 0], rotated: !!n.rotation, bounds };
  });
}

export function buildLevel(nodes) {
  const L = { boxes: [], spawn: { x: 0, y: 0, z: 0, heading: 0 }, checkpoints: [], interacts: [], pickups: [], knocks: [], triggers: [], lights: [], npcs: [], memories: [], mites: [], uvlamps: [], lane: [], gates: {}, fans: [], finale: [], focus: {}, fog: null, music: null, bounds: null };
  for (const n of nodes) {
    const e = n.extras || {}, [x, y, z] = n.pos;
    switch (e.kind) {
      case 'solid':
        if (n.bounds && !n.rotated) {
          const b = { name: n.name, minx: x + n.bounds.min[0], maxx: x + n.bounds.max[0], minz: z + n.bounds.min[2], maxz: z + n.bounds.max[2], top: y + n.bounds.max[1], ...(e.door ? { door: e.door } : {}) };
          if (e.door && e.open) L.gates[e.door] = b; else L.boxes.push(b);      // a gate that starts open only blocks once the story closes it
        }
        break;
      case 'mites': L.mites.push({ group: e.group, n: e.n || 1, mode: e.mode || 'hunt', x, z }); break;
      case 'uvlamp': L.uvlamps.push({ x, z, r: e.r || 3 }); break;
      case 'lane': L.lane.push({ i: e.i || 0, x, z }); break;
      case 'spawn': L.spawn = { x, y, z, heading: e.heading || 0 }; break;
      case 'checkpoint': L.checkpoints.push({ id: e.id, what: e.what || null, x, y, z, heading: e.heading || 0 }); break;
      case 'fan': L.fans.push({ id: e.id, axis: e.axis || 'x', period: e.period, on: e.on, phase: e.phase || 0, hx: e.hx, hz: e.hz, h: e.h || 1.4, x, y, z }); break;
      case 'finale': L.finale.push({ id: e.id, variant: e.variant, heading: e.heading || 0, tint: e.tint || '#ffffff', x, y, z }); break;
      case 'focus': L.focus[e.id] = { x, y, z }; break;
      case 'interact': L.interacts.push({ id: e.id, what: e.what, x, y, z }); break;
      case 'pickup': L.pickups.push({ id: e.id, x, y, z }); break;
      case 'knock': L.knocks.push({ id: e.id, name: n.name, x, y, z }); break;
      case 'npc': L.npcs.push({ id: e.id, variant: e.variant, anim: e.anim || 'idle', heading: e.heading || 0, tint: e.tint || '#ffffff', x, y, z }); break;
      case 'memory': L.memories.push({ id: e.id, x, y, z }); break;
      case 'trigger': L.triggers.push({ id: e.id, x, z, sx: e.sx || 1, sz: e.sz || 1 }); break;
      case 'light': L.lights.push({ x, y, z, color: e.color, intensity: e.intensity, dist: e.dist }); break;
      case 'fog': L.fog = { color: e.color, near: e.near, far: e.far }; break;
      case 'music': L.music = e.mood; break;
      case 'bounds': L.bounds = { minx: e.minx, maxx: e.maxx, minz: e.minz, maxz: e.maxz }; break;
      default: break;
    }
  }
  L.lane.sort((a, b) => a.i - b.i);
  return L;
}

export const inTrigger = (t, x, z) => Math.abs(x - t.x) <= t.sx && Math.abs(z - t.z) <= t.sz;
