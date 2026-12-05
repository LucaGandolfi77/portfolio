/* three.js view of the world: merged scenery chunks, actors, camera and automatic quality. */
import * as T from '../../vendor/three.js';
import { CITY } from '../sim/city.js';
import { PAPER } from '../sim/world.js';
import { loadModels, actor, mesh, geometry, material, mergeStatic } from './assets.js';

const CHUNK = 160;
export const QUALITY = [
  { ratio: 0.75, far: 230, walkers: 14 },
  { ratio: 1, far: 300, walkers: 24 },
  { ratio: 1.4, far: 400, walkers: 40 },
  { ratio: 2, far: 520, walkers: 40 }
];

export async function createView(canvas, onProgress) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance' });
  await loadModels(onProgress);
  const scene = new T.Scene();
  const sky = new T.Color(0x9fd6ee);
  scene.background = sky;
  scene.fog = new T.Fog(sky, 150, 320);
  const hemi = new T.HemisphereLight(0xdceeff, 0x8a7a5c, 2.0);
  const sun = new T.DirectionalLight(0xfff0d0, 1.9);
  sun.position.set(0.5, 1, 0.3);
  scene.add(hemi, sun);
  const camera = new T.PerspectiveCamera(62, 1, 0.5, 1400);

  // scenery, merged per chunk so that the frustum and the fog distance can cull it
  const groups = new Map();
  for (const it of CITY.items) {
    const hill = it.model === 'hill';
    const key = hill ? 'far' : `${Math.floor(it.x / CHUNK)},${Math.floor(it.z / CHUNK)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(it);
  }
  const chunks = [];
  for (const [key, list] of groups) {
    const m = new T.Mesh(mergeStatic(list), material);
    m.matrixAutoUpdate = false;
    scene.add(m);
    if (key !== 'far') chunks.push(m);
  }
  const clouds = [];
  for (let k = 0; k < 14; k++) {
    const c = mesh('cloud');
    c.position.set(((k * 197) % 1000) - 300, 135 + (k % 4) * 9, ((k * 311) % 1500) - 1000);
    c.scale.setScalar(1 + (k % 3) * 0.5);
    scene.add(c);
    clouds.push(c);
  }
  // a patch of grass under everything, so no gap ever shows the sky below
  const base = new T.Mesh(new T.PlaneGeometry(4000, 4000), new T.MeshLambertMaterial({ color: 0x5f8c46 }));
  base.rotation.x = -Math.PI / 2;
  base.position.y = -1.2;
  scene.add(base);

  const add = (o) => { scene.add(o.root); return o; };
  const shadowMat = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false });
  const shadowGeo = new T.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
  const shadow = new T.Mesh(shadowGeo, shadowMat);
  scene.add(shadow);

  const vehicles = new Map();
  const vehicle = (kind) => {
    if (!vehicles.has(kind)) vehicles.set(kind, add(actor(kind)));
    return vehicles.get(kind);
  };
  const nina = add(actor('nina'));
  const rival = { v: add(actor('rival')), p: add(actor('dario')) };
  const traffic = [], walkers = [], wardens = [];
  const papers = PAPER.map((q) => {
    const m = mesh('paperplane');
    m.position.set(q.x, q.y, q.z);
    if (q.y > 5) m.scale.setScalar(3);
    scene.add(m);
    return m;
  });
  const marker = mesh('marker'), beacon = mesh('beacon'), ring = mesh('ring');
  const nextRing = mesh('ring');
  nextRing.scale.setScalar(0.5);
  scene.add(marker, beacon, ring, nextRing);
  const items = [0, 1, 2].map(() => { const m = mesh('parcel'); scene.add(m); return m; });

  const rainGeo = new T.BufferGeometry();
  const drops = new Float32Array(600 * 6);
  rainGeo.setAttribute('position', new T.BufferAttribute(drops, 3));
  const rain = new T.LineSegments(rainGeo, new T.LineBasicMaterial({ color: 0xcfe0f0, transparent: true, opacity: 0.55 }));
  rain.frustumCulled = false;
  scene.add(rain);

  let level = 2, auto = true, frames = 0, spent = 0, good = 0;
  const applyQuality = () => {
    const q = QUALITY[level];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.ratio));
    resize();
  };
  function resize() {
    const wid = canvas.clientWidth, hei = canvas.clientHeight;
    renderer.setSize(wid, hei, false);
    camera.aspect = wid / hei;
    camera.fov = wid < hei ? 72 : 58;
    camera.updateProjectionMatrix();
  }
  applyQuality();

  const camPos = new T.Vector3(), camAim = new T.Vector3();
  let camYaw = null, spin = 0;

  const pose = (a, kind, t, v) => {
    const { legL, legR, armL, armR, head } = a.parts;
    head.rotation.set(0, 0, 0);
    if (kind === 'sit') {
      const pedal = Math.sin(t * v * 1.1) * 0.4;
      legL.rotation.x = -1.15 + pedal; legR.rotation.x = -1.15 - pedal;
      armL.rotation.x = armR.rotation.x = -0.95;
    } else {
      const swing = v > 0.2 ? Math.sin(t * 9) * 0.75 * Math.min(1, v / 3) : 0;
      legL.rotation.x = swing; legR.rotation.x = -swing;
      armL.rotation.x = -swing * 0.8; armR.rotation.x = swing * 0.8;
    }
  };
  const SEATS = { bike: [0, 0.08, -0.2], scooter: [0, 0.04, -0.3], rival: [0, 0.04, -0.3], warden: [0, 0.04, -0.3] };
  const seat = (p, name, v) => {
    const [x, y, z] = SEATS[name];
    p.root.position.set(v.root.position.x + Math.sin(v.root.rotation.y) * z + x, v.root.position.y + y, v.root.position.z + Math.cos(v.root.rotation.y) * z);
    p.root.rotation.set(0, v.root.rotation.y, v.root.rotation.z);
  };
  const spinWheels = (o, v, dt) => {
    for (const [name, part] of Object.entries(o.parts)) if (name.startsWith('wheel')) part.rotation.x += (v * dt) / 0.35;
  };
  const crowd = (list, count, make) => {
    while (list.length < count) list.push(make(list.length));
    list.forEach((o, i) => { (o.root || o.v.root).visible = i < count; if (o.p) o.p.root.visible = i < count; });
  };

  function frame(w, dt, { menu = false } = {}) {
    const t = w.time, c = w.car, p = w.player;

    for (const [kind, o] of vehicles) o.root.visible = kind === c.kind;
    const veh = vehicle(c.kind);
    veh.root.visible = true;
    veh.root.position.set(c.x, c.y, c.z);
    veh.root.rotation.order = 'YXZ';
    veh.root.rotation.y = c.h;
    const two = c.kind === 'bike' || c.kind === 'scooter';
    veh.root.rotation.z = two ? c.steer * Math.min(1, Math.abs(c.v) / 10) * 0.35 : c.kind === 'plane' && c.air ? c.steer * 0.45 : 0;
    veh.root.rotation.x = c.kind === 'plane' && c.air ? -Math.atan2(c.vy, Math.max(20, c.v)) : 0;
    spinWheels(veh, c.v, dt);
    if (veh.parts.prop) veh.parts.prop.rotation.z += dt * (c.v > 0.5 || c.air ? 40 : 3);

    nina.root.visible = p.mode === 'foot' || two;
    if (p.mode === 'foot') {
      nina.root.position.set(p.x, 0.1, p.z);
      nina.root.rotation.set(0, p.h, 0);
      pose(nina, 'walk', t, p.v);
    } else if (two) {
      seat(nina, c.kind, veh);
      pose(nina, 'sit', t, c.kind === 'bike' ? c.v : 0);
    }
    shadow.position.set(p.x, 0.16, p.z);
    shadow.scale.setScalar(c.kind === 'plane' && p.mode === 'drive' ? 3.2 : p.mode === 'foot' ? 0.5 : two ? 0.8 : 1.7);

    rival.v.root.visible = rival.p.root.visible = !!w.rival;
    if (w.rival) {
      rival.v.root.position.set(w.rival.x, 0, w.rival.z);
      rival.v.root.rotation.y = w.rival.h;
      seat(rival.p, 'rival', rival.v);
      pose(rival.p, 'sit', t, 0);
    }
    crowd(wardens, w.wardens.length, () => ({ v: add(actor('warden')), p: add(actor('ermanno')) }));
    w.wardens.forEach((a, i) => {
      const o = wardens[i];
      o.v.root.position.set(a.x, 0, a.z);
      o.v.root.rotation.y = a.h;
      seat(o.p, 'warden', o.v);
      pose(o.p, 'sit', t, 0);
    });

    const far = QUALITY[level].far;
    crowd(traffic, w.traffic.length, (i) => add(actor(w.traffic[i].model)));
    w.traffic.forEach((a, i) => {
      const o = traffic[i];
      o.root.visible = Math.hypot(a.x - p.x, a.z - p.z) < far * 0.7;
      if (!o.root.visible) return;
      o.root.position.set(a.x, 0, a.z);
      o.root.rotation.y = a.h;
      spinWheels(o, a.v, dt);
    });
    const count = Math.min(w.walkers.length, QUALITY[level].walkers);
    crowd(walkers, count, (i) => add(actor(w.walkers[i].model)));
    for (let i = 0; i < count; i++) {
      const a = w.walkers[i], o = walkers[i];
      o.root.visible = Math.hypot(a.x - p.x, a.z - p.z) < 110;
      if (!o.root.visible) continue;
      o.root.position.set(a.x, 0.1 + (a.hop > 0 ? Math.sin((a.hop / 0.8) * Math.PI) * 0.8 : 0), a.z);
      o.root.rotation.y = a.h;
      pose(o, 'walk', t + i, 1.3);
    }

    papers.forEach((m, k) => {
      m.visible = !w.save.planes.includes(k);
      m.rotation.y = t * 1.6 + k;
      m.position.y = PAPER[k].y + Math.sin(t * 2 + k) * 0.25;
    });

    const mark = menu ? null : w.marker();
    const step = w.mission?.def.steps[w.mission.step];
    marker.visible = !!mark && !mark.ring && step?.type !== 'items';
    beacon.visible = !!mark && !mark.ring && !mark.land;
    ring.visible = !!mark?.ring;
    nextRing.visible = false;
    if (mark) {
      marker.position.set(mark.x, 5 + Math.sin(t * 4) * 0.5, mark.z);
      marker.rotation.y = t * 2;
      beacon.position.set(mark.x, 0.15, mark.z);
      beacon.scale.setScalar(mark.r / 5);
      if (mark.ring) {
        ring.position.set(mark.x, mark.y, mark.z);
        ring.rotation.y = Math.atan2(mark.x - c.x, mark.z - c.z);
        const after = step.rings[w.mission.index + 1];
        if (after) { nextRing.visible = true; nextRing.position.set(...after); nextRing.rotation.y = Math.atan2(after[0] - mark.x, after[2] - mark.z); }
      }
    }
    items.forEach((m, k) => {
      const q = step?.type === 'items' && !w.mission.got.has(k) ? step.points[k] : null;
      m.visible = !!q;
      if (q) { m.position.set(q.x, 0.6 + Math.sin(t * 3 + k) * 0.2, q.z); m.rotation.y = t; m.scale.setScalar(1.4); }
    });

    const storm = !!w.mission?.def.storm;
    rain.visible = storm;
    sky.set(storm ? 0x65758a : 0x9fd6ee);
    scene.fog.color.copy(sky);
    hemi.intensity = storm ? 1.3 : 2.0;
    sun.intensity = storm ? 0.7 : 1.9;

    // chase camera
    const flying = c.kind === 'plane' && p.mode === 'drive';
    const heading = p.mode === 'foot' ? p.h : c.h;
    if (camYaw === null) camYaw = heading;
    const turn = Math.atan2(Math.sin(heading - camYaw), Math.cos(heading - camYaw));
    // on foot the camera only drifts, so that "stick down" does not spin the view
    const follow = p.mode === 'foot' ? (Math.abs(turn) < 2.4 ? 1.2 : 0) : 4.5;
    camYaw += turn * Math.min(1, dt * follow);
    const portrait = camera.aspect < 1;
    const back = flying ? 15 : p.mode === 'foot' ? 7 : c.kind === 'van' ? 10.5 : two ? 6.5 : 8.5;
    const up = flying ? 5.5 : p.mode === 'foot' ? 4.2 : c.kind === 'van' ? 5.4 : two ? 3.6 : 4.4;
    let yaw = camYaw;
    if (menu) { spin += dt * 0.12; yaw = spin; }
    const k = portrait ? 1.15 : 1;
    camPos.set(p.x - Math.sin(yaw) * back * k * (menu ? 2.4 : 1), (flying ? c.y : 0) + up * k * (menu ? 3 : 1), p.z - Math.cos(yaw) * back * k * (menu ? 2.4 : 1));
    camera.position.lerp(camPos, camera.position.distanceTo(camPos) > 60 ? 1 : Math.min(1, dt * 8));
    camAim.set(p.x + Math.sin(yaw) * 5, (flying ? c.y : 0) + (flying ? 1.5 : 1.4), p.z + Math.cos(yaw) * 5);
    camera.lookAt(camAim);

    const height = flying ? c.y : 0;
    scene.fog.near = far * 0.45 + height * 2;
    scene.fog.far = (storm ? far * 0.75 : far) + height * 5;
    for (const m of chunks) {
      const s = m.geometry.boundingSphere;
      m.visible = Math.hypot(s.center.x - camera.position.x, s.center.z - camera.position.z) - s.radius < scene.fog.far;
    }
    for (const cl of clouds) cl.position.x = ((cl.position.x + dt * 2 + 400) % 1200) - 400;
    if (storm) {
      for (let i = 0; i < 600; i++) {
        const x = camera.position.x + (((i * 73) % 97) - 48) * 0.8, z = camera.position.z + (((i * 191) % 101) - 50) * 0.8;
        const y = camera.position.y + 14 - ((t * 38 + i * 7.3) % 30);
        drops.set([x, y, z, x + 0.15, y - 1.1, z], i * 6);
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
    renderer.render(scene, camera);
  }

  return {
    frame, resize: applyQuality,
    /* call with the real frame time; lowers or raises the level to hold the frame rate */
    sample(dt) {
      if (!auto || dt > 0.25) return;
      spent += dt; frames += 1;
      if (spent < 2) return;
      const fps = frames / spent;
      spent = 0; frames = 0;
      if (fps < 42 && level > 0) { level -= 1; good = 0; applyQuality(); }
      else if (fps > 57 && level < 3) { if (++good >= 4) { level += 1; good = 0; applyQuality(); } }
      else good = 0;
    },
    setQuality(value) {
      auto = value === 'auto';
      if (!auto) level = { low: 0, mid: 1, high: 3 }[value];
      applyQuality();
    },
    get level() { return level; },
    get yaw() { return camYaw ?? 0; },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles })
  };
}
