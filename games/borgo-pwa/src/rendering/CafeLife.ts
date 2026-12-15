import { sharedVillageGeometry } from '../world/village';
import * as THREE from 'three';
import { facialMotion, solveLimb } from '../animation/PersonMotion';
import { INTERIORS } from '../data/interiors';
import { closedAt } from '../simulation/Seasons';
import { activityAt, serviceAt, roundTime } from '../simulation/CafeService';
import { frontageAngle, type CafeTable } from '../world/cafes';
import { animateWalk, createPerson, setJoints, type PersonRig } from '../world/person';
import { GeoBatch } from '../world/batch';

const material = new THREE.MeshLambertMaterial({ vertexColors: true });
function prop(draw: (b: GeoBatch) => void) {
  const b = new GeoBatch();
  draw(b);
  return b.build(material)!;
}
function crockery() {
  const cup = prop((b) => {
    b.cylinder(0.061, 0.045, 0.086, 12, 0, 0.043, 0, 0xfffcf4);
    b.cylinder(0.052, 0.052, 0.003, 12, 0, 0.086, 0, 0x542a17);
    b.add(new THREE.TorusGeometry(0.026, 0.008, 5, 10), 0xfffcf4, b.matrix(0.064, 0.046, 0));
  });
  const paper = new THREE.Group();
  for (const s of [-1, 1]) {
    const page = new GeoBatch();
    page.box(0.242, 0.364, 0.008, 0, 0, 0, 0xf8ebd1);
    for (const f of [-1, 1]) {
      page.box(0.204, 0.027, 0.003, 0, 0.137, f * 0.005, 0x38352e);
      page.box(0.088, 0.084, 0.003, -0.055, 0.052, f * 0.005, 0x976048);
      for (let i = 0; i < 12; i++) {
        const short = i < 5;
        page.box(
          short ? 0.092 : 0.2,
          0.006,
          0.003,
          short ? 0.055 : 0,
          0.098 - i * 0.022,
          f * 0.005,
          0x6a655b
        );
      }
    }
    const mesh = page.build(material)!;
    // Preserve the print colours across the centre fold.
    mesh.geometry.rotateY(-s * 0.27).translate(s * 0.117, 0, 0.032);
    paper.add(mesh);
  }
  const tray = prop((b) => {
    b.cylinder(0.238, 0.222, 0.027, 18, 0, 0, 0, 0xc19546);
    b.cylinder(0.218, 0.218, 0.008, 18, 0, 0.014, 0, 0x354f48);
  });
  const plate = prop((b) => {
    b.cylinder(0.124, 0.087, 0.017, 14, 0, 0.009, 0, 0x428e88);
    for (let i = -2; i <= 2; i++)
      b.sphere(0.042 - 0.006 * Math.abs(i), i * 0.034, 0.052, 0.013 * i * i, 0xdb8631, 1);
  });
  return { cup, paper, tray, plate };
}

const aim = new THREE.Vector3();
const inverse = new THREE.Quaternion();
function reach(rig: PersonRig, side: number, x: number, y: number, z: number) {
  const upper = side > 0 ? rig.rightArm : rig.leftArm;
  const lower = side > 0 ? rig.rightForearm : rig.leftForearm;
  if (!lower) return;
  const [a, b] = solveLimb(upper, lower, new THREE.Vector3(x, y, z),
    new THREE.Vector3(0.44 * side, -1, -0.38), 0.32);
  upper.quaternion.copy(a);
  lower.quaternion.copy(b);
}

type Props = ReturnType<typeof crockery>;
const height = 0.92;
const seat = 0.484 - 0.778 * height;
function guest(parent: THREE.Group, props: Props, side: number, reader: boolean, index: number) {
  const rig = createPerson((['citizen1', 'citizen2', 'citizen3', 'citizen4'] as const)[index % 4]);
  const place = new THREE.Group();
  place.position.x = side * 0.734;
  place.rotation.y = (-side * Math.PI) / 2;
  const cup = props.cup.clone();
  cup.name = 'Espresso';
  const page = reader ? props.paper.clone() : null;
  if (page) {
    page.name = 'Giornale';
    place.add(page);
  }
  place.add(rig.group, cup);
  parent.add(place);
  rig.group.name = reader ? 'Lettore' : 'Ospite';
  rig.group.position.y = seat;
  rig.group.scale.setScalar(height);
  rig.leftLeg.rotation.x = rig.rightLeg.rotation.x = -1.16;
  setJoints(rig, [1.16, 1.16], [0, 0]);
  return (time: number, still: boolean) => {
    const phase = time + index * 2.7;
    const act = activityAt(phase);
    const sip = reader || still ? 0 : act.sip;
    const speaking = reader || still ? 0 : act.talk;
    facialMotion(rig, phase, speaking);
    const nod = still ? 0 : Math.sin(phase * 4.4);
    rig.head!.rotation.x = reader
      ? 0.29 + 0.035 * nod
      : 0.04 + nod * (0.021 + 0.075 * speaking) + sip * 0.095;
    rig.head!.rotation.y = reader ? (still ? 0 : 0.095 * Math.sin(phase * 1.65)) : 0.09 * nod * speaking;
    cup.position.set(0.084 * (1 - sip), 0.826 + 0.46 * sip, 0.485 - 0.264 * sip);
    cup.rotation.x = -0.57 * sip;
    if (page) {
      const flip = still ? 0 : act.turnPage;
      page.position.set(0, 1.067 + 0.04 * flip, 0.397);
      page.rotation.x = -0.31;
      page.children[1].rotation.y = flip * 0.95;
      for (const s of [-1, 1]) reach(rig, s, s * 0.236, (page.position.y - 0.078 - seat) / height, 0.47);
    } else {
      reach(
        rig,
        1,
        (cup.position.x + 0.078) / height,
        (cup.position.y + 0.045 - seat) / height,
        cup.position.z / height
      );
      reach(
        rig,
        -1,
        -0.244 - 0.056 * speaking,
        1.224 + speaking * (0.177 + nod * 0.087),
        0.414 + 0.047 * speaking
      );
    }
  };
}

function service(root: THREE.Group, props: Props, places: CafeTable[], seed: number) {
  const server = createPerson('waiter');
  server.group.name = 'Cameriere';
  const tray = props.tray.clone();
  const plate = props.plate.clone();
  plate.name = 'Brioche';
  server.group.add(tray);
  root.add(server.group, plate);
  const local = places.map((p, i) => {
    const table = new THREE.Group();
    table.position.copy(root.worldToLocal(new THREE.Vector3(p.x, 0.03, p.z)));
    root.add(table);
    const left = guest(table, props, -1, i === 0, seed + i * 2);
    const right = guest(table, props, 1, false, seed + i * 2 + 1);
    return { table, left, right };
  });
  const start = new THREE.Vector3(),
    end = new THREE.Vector3();
  return (time: number, still: boolean) => {
    const clock = still ? 5 : time + seed * 3.55;
    const t = clock % roundTime;
    const target = local[Math.floor(clock / roundTime) % local.length].table.position;
    for (const { left, right } of local) {
      left(clock, still);
      right(clock, still);
    }
    const motion = serviceAt(t, target.x, target.z);
    const { serve, walking } = motion;
    server.group.position.set(motion.x, 0.03, motion.z);
    server.group.rotation.y = motion.yaw;
    animateWalk(server, motion.stride, walking);
    const stretch =
      THREE.MathUtils.smoothstep(t, 5.3, 6.45) * (1 - THREE.MathUtils.smoothstep(t, 6.65, 7.88));
    const lean = stretch * 0.42;
    server.body.rotation.x = lean;
    server.body.position.z = -0.86 * Math.sin(lean);
    server.body.position.y += 0.86 * (1 - Math.cos(lean));
    server.leftLeg.rotation.x -= lean;
    server.rightLeg.rotation.x -= lean;
    server.head!.rotation.x += 0.12 * stretch;
    tray.position.set(-0.187, 1.207 + server.body.position.y * 0.5, 0.414);
    function grip(side: number, x: number, y: number, z: number) {
      const dy = y - server.body.position.y,
        dz = z - server.body.position.z;
      reach(
        server,
        side,
        x,
        dy * Math.cos(lean) + dz * Math.sin(lean),
        dz * Math.cos(lean) - dy * Math.sin(lean)
      );
    }
    grip(-1, tray.position.x, tray.position.y - 0.061, tray.position.z);
    start.copy(tray.position);
    start.y += 0.018;
    start.applyQuaternion(server.group.quaternion).add(server.group.position);
    end.copy(target);
    end.z += 0.342;
    end.y += 0.804;
    plate.position.lerpVectors(start, end, serve);
    plate.position.y += 0.126 * Math.sin(Math.PI * serve);
    plate.scale.setScalar(1 - motion.fade);
    if (t > 4.5 && t < 7.9) {
      const grasp =
        THREE.MathUtils.smoothstep(t, 4.5, 5.3) * (1 - THREE.MathUtils.smoothstep(t, 6.55, 7.9));
      const pos = aim
        .copy(plate.position)
        .sub(server.group.position)
        .applyQuaternion(inverse.copy(server.group.quaternion).invert());
      grip(
        1,
        THREE.MathUtils.lerp(0.27, pos.x + 0.108, grasp),
        THREE.MathUtils.lerp(0.866, pos.y + 0.012, grasp),
        pos.z * grasp
      );
    }
  };
}

export function cafeLife(parent: THREE.Group, tables: CafeTable[]) {
  const props = crockery();
  const shared=new Set<THREE.BufferGeometry>();
  for(const prop of Object.values(props))prop.traverse(o=>{if(o instanceof THREE.Mesh)shared.add(o.geometry);});
  let buildBudget=1;
  const venues = INTERIORS.filter((door) => tables.some((p) => p.id === door.id)).map((door, seed) => {
    const root = new THREE.Group();
    root.name = 'Dehors_' + door.id;
    root.position.set(door.exterior.x, 0, door.exterior.z);
    root.rotation.y = frontageAngle(door.id);
    parent.add(root);
    let play: ReturnType<typeof service> | undefined;
    return (
      p: THREE.Vector3,
      time: number,
      hour: number,
      eco: boolean,
      still: boolean,
      snow: boolean
    ) => {
      root.visible =
        !snow &&
        hour >= 7 &&
        hour < 22 &&
        !closedAt(door, hour) &&
        root.position.distanceToSquared(p) < (eco ? 23 : 50) ** 2;
      // Release a venue after leaving its wider retention radius.
      if(play && root.position.distanceToSquared(p)>75**2){
        const owned=new Set<THREE.BufferGeometry>();
        root.traverse(o=>{
          if(o instanceof THREE.Mesh && !shared.has(o.geometry) && !sharedVillageGeometry(o.geometry))
            owned.add(o.geometry);
        });
        root.clear();owned.forEach(g=>g.dispose());play=undefined;
      }
      if (!root.visible) return;
      if(!play){
        if(!buildBudget){root.visible=false;return;}
        buildBudget--;
        play=service(root,props,tables.filter(t=>t.id===door.id),seed);
      }
      play(time, still);
    };
  });
  return (...args: Parameters<(typeof venues)[number]>) => {
    buildBudget=1;
    for (const update of venues) update(...args);
  };
}
