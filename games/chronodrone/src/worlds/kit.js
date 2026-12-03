/* Open-air worlds. `props` is the one source of truth: the Blender kit, the stand-ins and the
 * collision boxes are all made from it. Boxes are { x, y (base), z, w, d, h }. */
const box = (x, y, z, w, h, d) => ({ x, y, z, w, h, d });
export const STEPS = 6;

const SHAPES = {
  pyramid: p => Array.from({ length: STEPS }, (_, i) => {
    const side = p.w * (1 - i / STEPS);
    return box(p.x, i * p.h / STEPS, p.z, side, p.h / STEPS, side);
  }),
  obelisk: p => [box(p.x, 0, p.z, p.w, p.h, p.w)],
  block: p => [box(p.x, p.y ?? 0, p.z, p.w, p.h, p.d)],
  column: p => [box(p.x, 0, p.z, p.w, p.h, p.w)],
  rope: p => [box(p.x, p.y, p.z, p.w, 0.15, 0.15)],
  cliff: p => [box(p.x, 0, p.z, p.w, p.h, p.d)],
  rock: p => [box(p.x, 0, p.z, p.w, p.h, p.w)],
  longship: p => [box(p.x, 0, p.z, 3, 1.2, 12)],
  pagoda: p => Array.from({ length: p.tiers }, (_, i) => box(p.x, i * 4, p.z, p.w * (1 - i * 0.13), 4, p.w * (1 - i * 0.13))),
  torii: p => [box(p.x - 2.6, 0, p.z, 0.5, 4.4, 0.5), box(p.x + 2.6, 0, p.z, 0.5, 4.4, 0.5), box(p.x, 4.4, p.z, 6.8, 0.6, 0.6)],
  tree: p => [box(p.x, 0, p.z, 0.7, 2.4, 0.7), box(p.x, 2.4, p.z, 3, 2, 3)],
  tower: p => [box(p.x, 0, p.z, p.w, p.h, p.w)],
  chimney: p => [box(p.x, 0, p.z, p.w, p.h, p.w)],
  dome: p => [box(p.x, 0, p.z, p.w, p.w * 0.3, p.w), box(p.x, p.w * 0.3, p.z, p.w * 0.6, p.w * 0.2, p.w * 0.6)],
  island: p => [box(p.x, p.y, p.z, p.w, 2, p.d)],
  coral: p => [box(p.x, 0, p.z, p.w * 0.5, p.h, p.w * 0.5)],
  mountain: p => Array.from({ length: 4 }, (_, i) => box(p.x, i * p.h / 4, p.z, p.w * (1 - i * 0.24), p.h / 4, p.w * (1 - i * 0.24))),
  fern: () => [],
  water: () => [],
  falls: () => []
};

export const boxesOf = prop => SHAPES[prop.kind](prop);

export function outdoor(spec) {
  return {
    size: { width: 130, depth: 130, height: 42 },
    spawn: { x: 0, y: 0.15, z: 30 },
    crates: [], solids: [], wind: [], actors: [], outdoor: true,
    ...spec,
    boxes: spec.props.flatMap(boxesOf)
  };
}

export const gate = (x, y, z, yaw = 0) => ({ x, y, z, yaw });
