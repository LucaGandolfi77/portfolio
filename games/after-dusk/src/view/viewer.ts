/** development only: stand anywhere in a place and look. dev.html?z=house&x=0&zz=8&yaw=0&pitch=0&torch=1&off=hall,tv */
import * as THREE from 'three';
import { Stage, type Quality } from './stage';
import { Place } from '../sim/place';
import type { World } from '../sim/world';
import type { ShadeKind, ZoneId } from '../sim/types';
import { Actor, Rig } from './actors';
import { Hands } from './hands';
let hands: Hands | null = null;
import { makeShade } from '../sim/shades';
const made: THREE.Object3D[] = [];
const stage = new Stage(document.body, (new URLSearchParams(location.search).get('q') ?? 'high') as Quality);
(window as any).look = async (o: { z: ZoneId; x: number; y?: number; zz: number; yaw: number; pitch?: number; torch?: number; on?: string[]; rain?: number; panic?: number; who?: [ShadeKind, number, number, number, string][]; things?: [string, number, number, number, number][]; hands?: number; pose?: string; left?: string }) => {
  const place = new Place(o.z); for (const [k, l] of place.lamps) { l.on = !o.on || o.on.includes(k); l.level = l.on ? 1 : 0; } await stage.show(o.z); const w = { place, emma: { x: o.x, z: o.zz, lit: place.light(o.x, o.zz) }, rain: o.rain ?? 0 } as unknown as World;
  const yaw = o.yaw * Math.PI / 180, pitch = (o.pitch ?? 0) * Math.PI / 180; stage.cam.position.set(o.x, o.y ?? 1.58, o.zz); stage.cam.rotation.set(pitch, yaw, 0, 'YXZ'); stage.cam.updateMatrixWorld(); const d = stage.cam.getWorldDirection(new THREE.Vector3()), p = new THREE.Vector3(.16, -.2, -.1).applyMatrix4(stage.cam.matrixWorld);
  made.splice(0).forEach((m) => { stage.dyn.remove(m); stage.scene.remove(m); }); for (const [k, x, z, yw, mode] of o.who ?? []) { const a = new Actor(stage, k), s = makeShade(k, x, z); s.yaw = yw; s.mode = mode; s.moving = mode === 'hunt' || mode === 'comes' ? 1.5 : 0; s.seen = mode === 'comes' ? 2 : 0; for (let i = 0; i < 40; i++) a.update(s, i * .1, .1); made.push(a.group); }
  for (const [m, x, y, z, r] of o.things ?? []) { const q = stage.model(m); q.position.set(x, y, z); q.rotation.y = r * Math.PI / 180; stage.dyn.add(q); made.push(q); }
  if (o.hands) { for (const [i, h] of ['handR', 'handL'].entries()) { const r = new Rig(stage, h, 'DYN'); r.mesh.position.set(o.x + (i - .5) * .3, 1.55, o.zz - .45); r.mesh.rotation.y = o.hands === 2 ? Math.PI : 0; stage.scene.add(r.mesh); made.push(r.mesh); } }
  if (o.pose) { hands ??= new Hands(stage); hands.group.visible = true; hands.screen({ name: 'Sophie', sub: 'sta chiamando', battery: 71, signal: .75, clock: '20:14', ringing: false, talking: true, torch: false, secs: 34 }); for (let i = 0; i < 60; i++) hands.update(.1, { right: o.pose as never, left: (o.left ?? 'away') as never, land: o.pose === 'land', bob: 0, bobAmp: 0, panic: 0, time: 1, lagX: 0, lagY: 0, narrow: stage.cam.aspect < 1 }); } else if (hands) hands.group.visible = false;
  stage.hud.panic = o.panic ?? 0; for (let i = 0; i < 14; i++) { stage.hud.time += .3; stage.light(w, .3, { p, d, on: o.torch ?? 0 }); } stage.render(0); return { ...stage.info, exp: stage.exposure };
};
stage.init().then(() => ((window as any).ready = true), (e) => ((window as any).ready = String(e)));
