/* Procedural stand-ins: same footprint as the Blender models that replace them (P2). */

const mat = (T, color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.15, ...extra });
const glow = (T, color) => new T.MeshBasicMaterial({ color });

function box(T, parent, size, pos, material) {
  const mesh = new T.Mesh(new T.BoxGeometry(...size), material);
  mesh.position.set(...pos);
  parent.add(mesh);
  return mesh;
}

/* A 5" quad, nose towards -Z. Returns the group and its four spinning props. */
export function makeDrone(T) {
  const drone = new T.Group();
  const frame = mat(T, 0x2a3350, { metalness: 0.5, roughness: 0.4 });
  box(T, drone, [0.12, 0.05, 0.2], [0, 0, 0], frame);
  box(T, drone, [0.08, 0.035, 0.13], [0, 0.045, 0.01], mat(T, 0xff6bb0));
  box(T, drone, [0.05, 0.045, 0.04], [0, 0.04, -0.11], mat(T, 0x0b0f1c));
  const props = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const arm = box(T, drone, [0.028, 0.018, 0.22], [sx * 0.07, 0, sz * 0.07], frame);
    arm.rotation.y = Math.atan2(sx, sz);
    const motor = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.035, 10), mat(T, 0xc9d4ee, { metalness: 0.8, roughness: 0.3 }));
    motor.position.set(sx * 0.14, 0.015, sz * 0.14);
    drone.add(motor);
    const prop = new T.Group();
    prop.position.set(sx * 0.14, 0.042, sz * 0.14);
    box(T, prop, [0.127, 0.004, 0.014], [0, 0, 0], mat(T, 0x4de8ff, { transparent: true, opacity: 0.75 }));
    const disc = new T.Mesh(new T.CircleGeometry(0.064, 20), new T.MeshBasicMaterial({ color: 0x4de8ff, transparent: true, opacity: 0.12, side: T.DoubleSide, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2;
    prop.add(disc);
    drone.add(prop);
    props.push(prop);
    box(T, drone, [0.02, 0.012, 0.02], [sx * 0.14, -0.012, sz * 0.14], glow(T, sz < 0 ? 0x4de8ff : 0xff5470));
  }
  return { drone, props };
}

export function makeGate(T) {
  const gate = new T.Group();
  const ring = new T.Mesh(new T.TorusGeometry(1.7, 0.14, 8, 4), glow(T, 0x4de8ff));
  ring.rotation.z = Math.PI / 4;
  gate.add(ring);
  gate.userData.light = ring.material;
  box(T, gate, [0.12, 3, 0.12], [0, -2.7, 0], mat(T, 0x3a4466));
  return gate;
}

/* The crack in time: nested jagged rings that turn against each other. */
export function makeCrack(T) {
  const crack = new T.Group();
  const rings = [0x4de8ff, 0x9a7bff, 0xff6bb0, 0xffd166].map((color, i) => {
    const ring = new T.Mesh(new T.TorusGeometry(4.2 - i * 0.8, 0.09, 6, 9 + i * 2),
      new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
    ring.position.z = i * 0.15;
    ring.scale.x = 0.72;
    crack.add(ring);
    return ring;
  });
  const core = new T.Mesh(new T.CircleGeometry(1.4, 24), new T.MeshBasicMaterial({ color: 0xf2fbff, transparent: true, opacity: 0.8 }));
  core.scale.x = 0.5;
  crack.add(core);
  return { crack, rings, core };
}

export function makeHangar(T, level) {
  const room = new T.Group();
  const { width, depth, height } = level.size;
  const floor = new T.Mesh(new T.PlaneGeometry(width, depth), mat(T, 0x1b2440, { roughness: 0.85 }));
  floor.rotation.x = -Math.PI / 2;
  room.add(floor);
  const grid = new T.GridHelper(Math.max(width, depth), 30, 0x2f6f9e, 0x26365c);
  grid.position.y = 0.01;
  room.add(grid);
  const wall = mat(T, 0x141b33, { roughness: 0.95 });
  box(T, room, [width, height, 0.4], [0, height / 2, -depth / 2], wall);
  box(T, room, [0.4, height, depth], [-width / 2, height / 2, 0], wall);
  box(T, room, [0.4, height, depth], [width / 2, height / 2, 0], wall);
  const beam = mat(T, 0x35406a, { metalness: 0.5 });
  for (let z = -depth / 2 + 4; z < depth / 2; z += 9) {
    box(T, room, [width, 0.35, 0.35], [0, height, z], beam);
    for (const sx of [-1, 1]) {
      box(T, room, [0.5, height, 0.5], [sx * (width / 2 - 0.5), height / 2, z], beam);
      box(T, room, [0.1, height * 0.6, 0.1], [sx * (width / 2 - 0.82), height / 2, z], glow(T, 0xffd166));
    }
  }
  const pad = new T.Mesh(new T.RingGeometry(0.7, 0.95, 32), glow(T, 0xffd166));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(level.spawn.x, 0.03, level.spawn.z);
  room.add(pad);
  for (const s of level.solids) box(T, room, [s.w, s.h, s.d], [s.x, s.h / 2, s.z], mat(T, 0x2b3660));
  const { x, z, step, h } = level.bays;
  for (let i = 0; i < 6; i++) box(T, room, [0.6, h, 0.6], [x, h / 2, z + i * step], mat(T, 0x2b3660));
  box(T, room, [width, height, 0.4], [0, height / 2, depth / 2 + 0.2], wall);
  for (const c of level.crates) box(T, room, [c.s, c.s, c.s], [c.x, c.s / 2, c.z], mat(T, 0x7a5236));
  return room;
}

/* Open-air stand-in: the collision boxes themselves, in the world's colours. */
export function makeOutdoor(T, level) {
  const group = new T.Group();
  const floor = new T.Mesh(new T.PlaneGeometry(level.size.width + 60, level.size.depth + 60), mat(T, level.look.ground, { roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);
  const stone = mat(T, level.look.block);
  for (const b of level.boxes) box(T, group, [b.w, b.h, b.d], [b.x, b.y + b.h / 2, b.z], stone);
  return group;
}

export function makeActor(T) {
  return new T.Mesh(new T.OctahedronGeometry(0.6), glow(T, 0xffd166));
}
