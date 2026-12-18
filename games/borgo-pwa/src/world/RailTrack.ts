/**
 * Railway infrastructure drawn from the OpenStreetMap ways: a ballast bed whose texture paints
 * the sleepers, two steel rails per track, overhead line masts and wires along the two running
 * tracks, platform edges at the station and the barriers of the Via Marconi level crossing.
 * Long straight segments stay single quads, so twenty kilometres of track cost a few hundred
 * triangles; the sleepers are a repeating texture rather than thousands of instances.
 */
import * as THREE from 'three';
import { FIDENZA } from '../data/fidenza';
import { LEVEL_CROSSING, projectOnTrack, trackPoint, TRACKS, type Track } from '../game/mainline';
import { GeoBatch, glowMaterial, TriBatch } from './batch';

const GAUGE = 0.72;
const BED_WIDTH = 3.1;
const SLEEPER_SPACING = 0.62;

function sleeperTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64; canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#7d7568';
  ctx.fillRect(0, 0, 64, 32);
  // Ballast grain.
  for (let i = 0; i < 420; i++) {
    const v = 95 + Math.floor(Math.random() * 60);
    ctx.fillStyle = `rgb(${v},${v - 6},${v - 14})`;
    ctx.fillRect(Math.random() * 64, Math.random() * 32, 1.4, 1.4);
  }
  // One concrete sleeper across the bed (v runs along the track).
  ctx.fillStyle = '#9a968c';
  ctx.fillRect(5, 9, 54, 13);
  ctx.fillStyle = 'rgba(40,36,30,0.35)';
  ctx.fillRect(5, 20, 54, 2);
  // Rail fastenings under each rail.
  ctx.fillStyle = '#3d3a35';
  for (const u of [32 - GAUGE / BED_WIDTH * 64, 32 + GAUGE / BED_WIDTH * 64]) ctx.fillRect(u - 3, 11, 6, 9);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A textured strip along a polyline: u across, v along (one unit per sleeper). */
function bedGeometry(lines: number[][]): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], index: number[] = [];
  lines.forEach((pts, k) => {
    const y = 0.034 + (k % 7) * 0.0009;
    let along = 0;
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const ax = pts[i], az = pts[i + 1], bx = pts[i + 2], bz = pts[i + 3];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.05) continue;
      // Stretch every segment by half a bed width so corners close without gaps.
      const ux = (bx - ax) / len, uz = (bz - az) / len, nx = -uz * BED_WIDTH / 2, nz = ux * BED_WIDTH / 2;
      const ex = ux * 0.6, ez = uz * 0.6;
      const base = positions.length / 3;
      positions.push(ax - ex + nx, y, az - ez + nz, ax - ex - nx, y, az - ez - nz, bx + ex - nx, y, bz + ez - nz, bx + ex + nx, y, bz + ez + nz);
      const v0 = (along - 0.6) / SLEEPER_SPACING, v1 = (along + len + 0.6) / SLEEPER_SPACING;
      uvs.push(0, v0, 1, v0, 1, v1, 0, v1);
      index.push(base, base + 2, base + 1, base, base + 3, base + 2);
      along += len;
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // Normals must point up whatever the winding.
  const normals = geometry.getAttribute('normal');
  for (let i = 0; i < normals.count; i++) normals.setXYZ(i, 0, 1, 0);
  geometry.computeBoundingSphere();
  return geometry;
}

function addRails(batch: TriBatch, pts: number[], lift: number): void {
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const ax = pts[i], az = pts[i + 1], bx = pts[i + 2], bz = pts[i + 3];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.05) continue;
    const ux = (bx - ax) / len, uz = (bz - az) / len, nx = -uz, nz = ux;
    for (const side of [-1, 1]) {
      const ox = nx * GAUGE * side, oz = nz * GAUGE * side;
      const top = 0.17 + lift, w = 0.04;
      const x0 = ax + ox, z0 = az + oz, x1 = bx + ox, z1 = bz + oz;
      batch.quadUp(x0 - nx * w, top, z0 - nz * w, x1 - nx * w, top, z1 - nz * w, x1 + nx * w, top, z1 + nz * w, x0 + nx * w, top, z0 + nz * w, 0xa9adb1);
      batch.wallQuad(x0 + nx * w, z0 + nz * w, x1 + nx * w, z1 + nz * w, 0.04, top, nx, nz, 0x5b524a);
      batch.wallQuad(x0 - nx * w, z0 - nz * w, x1 - nx * w, z1 - nz * w, 0.04, top, -nx, -nz, 0x5b524a);
    }
  }
}

/** Masts every ~48 m beside a running track, a cantilever arm and two wires above the rails. */
function addCatenary(batch: GeoBatch, wires: number[], track: Track, side: number): void {
  const step = 48;
  for (let s = 6; s < track.length - 4; s += step) {
    const p = trackPoint(track, s);
    const nx = -Math.cos(p.heading) * side, nz = Math.sin(p.heading) * side;
    const mx = p.x + nx * 3.1, mz = p.z + nz * 3.1;
    batch.box(0.24, 7.2, 0.24, mx, 3.6, mz, 0x6f716c, 0, p.heading, 0);
    batch.box(0.1, 0.1, 3.4, (mx + p.x) / 2 + nx * 0.2, 6.55, (mz + p.z) / 2 + nz * 0.2, 0x5d5f5b, 0, p.heading + Math.PI / 2, 0);
    batch.box(0.06, 0.9, 0.06, p.x, 6.05, p.z, 0x5d5f5b);
  }
  for (let s = 0; s < track.length; s += step / 2) {
    const a = trackPoint(track, s), b = trackPoint(track, Math.min(track.length, s + step / 2));
    // Contact wire, and the messenger wire sagging above it.
    wires.push(a.x, 5.6, a.z, b.x, 5.6, b.z);
    wires.push(a.x, 6.5, a.z, (a.x + b.x) / 2, 6.25, (a.z + b.z) / 2, (a.x + b.x) / 2, 6.25, (a.z + b.z) / 2, b.x, 6.5, b.z);
  }
}

/** A raised platform edge with the yellow safety line along the boarding side of a track. */
function addPlatformEdge(batch: TriBatch, track: Track): void {
  const centre = projectOnTrack(track, track.platform.centre);
  const side = centre.side;
  for (let s = centre.s - track.platform.half; s < centre.s + track.platform.half; s += 8) {
    const a = trackPoint(track, s), b = trackPoint(track, Math.min(centre.s + track.platform.half, s + 8));
    // side > 0 is to the right of the west→east direction: (cos h, -sin h).
    const nx = Math.cos(a.heading) * side, nz = -Math.sin(a.heading) * side;
    const quad = (inner: number, outer: number, y: number, color: number) => batch.quadUp(
      a.x + nx * inner, y, a.z + nz * inner, b.x + nx * inner, y, b.z + nz * inner,
      b.x + nx * outer, y, b.z + nz * outer, a.x + nx * outer, y, a.z + nz * outer, color);
    quad(1.62, 1.92, 0.125, 0xf2f0e8);
    quad(1.92, 2.22, 0.126, 0xe7c341);
    quad(2.22, 4.6, 0.12, 0xb7b0a2);
    batch.wallQuad(a.x + nx * 1.62, a.z + nz * 1.62, b.x + nx * 1.62, b.z + nz * 1.62, 0, 0.125, -nx, -nz, 0x8d8679);
  }
}

const LAMP = new THREE.SphereGeometry(0.12, 8, 6);

export interface LevelCrossing {
  group: THREE.Group;
  update(closed: boolean, time: number): void;
}

function roadAcross(point: { x: number; z: number }): { x: number; z: number; ux: number; uz: number; half: number } {
  let best = { x: point.x, z: point.z, ux: 0, uz: 1, half: 3.5, d: Infinity };
  for (const road of FIDENZA.roads) {
    if (['footway', 'cycleway', 'pedestrian', 'service'].includes(road.kind)) continue;
    const p = road.pts;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((point.x - p[i]) * dx + (point.z - p[i + 1]) * dz) / l2));
      const x = p[i] + dx * t, z = p[i + 1] + dz * t, d = Math.hypot(point.x - x, point.z - z);
      if (d < best.d) { const l = Math.sqrt(l2); best = { x, z, ux: dx / l, uz: dz / l, half: road.w / 2, d }; }
    }
  }
  return best;
}

function buildCrossing(): LevelCrossing {
  const group = new THREE.Group();
  const road = roadAcross(LEVEL_CROSSING);
  const heading = Math.atan2(road.ux, road.uz);
  // Barriers stand where the road leaves the outer tracks on both sides.
  const along = (dir: number) => {
    let reach = 4;
    for (const track of Object.values(TRACKS)) {
      for (let d = 0; d < 40; d += 0.5) {
        const p = { x: road.x + road.ux * d * dir, z: road.z + road.uz * d * dir };
        if (projectOnTrack(track, p).distance < 2.4) reach = Math.max(reach, d + 3.2);
      }
    }
    return reach;
  };
  const posts = new GeoBatch(), arms: THREE.Group[] = [], lamps: THREE.Mesh[] = [];
  const lampMaterial = glowMaterial();
  lampMaterial.color.set(0xff3a22);
  const armMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (const dir of [-1, 1]) {
    const d = along(dir);
    // On the right-hand side of traffic approaching the tracks.
    const nx = road.uz * dir, nz = -road.ux * dir;
    const px = road.x + road.ux * d * dir + nx * (road.half + 0.7), pz = road.z + road.uz * d * dir + nz * (road.half + 0.7);
    posts.box(0.22, 1.3, 0.22, px, 0.65, pz, 0x3d3b37);
    posts.box(0.14, 2.6, 0.14, px + nx * 0.5, 1.3, pz + nz * 0.5, 0xe8e4da);
    for (const tilt of [Math.PI / 4, -Math.PI / 4]) posts.box(1.1, 0.16, 0.05, px + nx * 0.5, 2.75, pz + nz * 0.5, 0xd8312a, 0, heading + Math.PI / 2, tilt);
    const arm = new THREE.Group();
    arm.position.set(px, 1.05, pz);
    arm.rotation.y = Math.atan2(-nx, -nz);
    const stripes = new GeoBatch();
    const length = road.half + 0.5;
    for (let k = 0; k < Math.ceil(length / 0.9); k++) {
      stripes.box(0.09, 0.09, 0.9, 0, 0, 0.45 + k * 0.9, k % 2 ? 0xd8312a : 0xf4f1ea);
    }
    const mesh = stripes.build(armMaterial);
    if (mesh) arm.add(mesh);
    group.add(arm);
    arms.push(arm);
    for (const k of [-1, 1]) {
      const lamp = new THREE.Mesh(LAMP, lampMaterial);
      lamp.position.set(px + nx * 0.5 + road.ux * dir * 0.08 + road.uz * k * 0.25, 2.15, pz + nz * 0.5 + road.uz * dir * 0.08 - road.ux * k * 0.25);
      group.add(lamp);
      lamps.push(lamp);
    }
  }
  const postMesh = posts.build(new THREE.MeshLambertMaterial({ vertexColors: true }));
  if (postMesh) group.add(postMesh);
  // Rubber crossing panels so the road surface runs over the rails.
  const panels = new TriBatch();
  for (const track of Object.values(TRACKS)) {
    const at = projectOnTrack(track, road);
    if (at.distance > 30) continue;
    const a = trackPoint(track, at.s - road.half - 1), b = trackPoint(track, at.s + road.half + 1);
    const nx = Math.cos(a.heading), nz = -Math.sin(a.heading);
    panels.quadUp(a.x + nx * 1.3, 0.175, a.z + nz * 1.3, b.x + nx * 1.3, 0.175, b.z + nz * 1.3,
      b.x - nx * 1.3, 0.175, b.z - nz * 1.3, a.x - nx * 1.3, 0.175, a.z - nz * 1.3, 0x4a4843);
  }
  const panelMesh = panels.build(new THREE.MeshLambertMaterial({ vertexColors: true }));
  if (panelMesh) group.add(panelMesh);

  let angle = Math.PI / 2 - 0.1;
  return {
    group,
    update(closed: boolean, time: number) {
      const target = closed ? 0 : Math.PI / 2 - 0.1;
      angle += (target - angle) * Math.min(1, 0.04);
      for (const arm of arms) arm.rotation.x = -angle;
      const blink = Math.floor(time * 2.4) % 2;
      lamps.forEach((lamp, i) => { lamp.visible = closed && (i % 2 === blink); });
    }
  };
}

export interface RailInfrastructure {
  group: THREE.Group;
  crossing: LevelCrossing;
}

export function buildRailInfrastructure(): RailInfrastructure {
  const group = new THREE.Group();
  group.name = 'railway';
  const ways = FIDENZA.railways.map(r => r.pts);
  const texture = sleeperTexture();
  const bed = new THREE.Mesh(bedGeometry(ways), new THREE.MeshLambertMaterial({ map: texture }));
  bed.receiveShadow = true;
  group.add(bed);

  const rails = new TriBatch();
  ways.forEach((pts, k) => addRails(rails, pts, (k % 7) * 0.0009));
  for (const track of Object.values(TRACKS)) addPlatformEdge(rails, track);
  const railMesh = rails.build(new THREE.MeshLambertMaterial({ vertexColors: true }));
  if (railMesh) { railMesh.receiveShadow = true; group.add(railMesh); }

  const masts = new GeoBatch(), wires: number[] = [];
  // Masts on the side away from each platform.
  for (const track of Object.values(TRACKS)) addCatenary(masts, wires, track, projectOnTrack(track, track.platform.centre).side);
  const mastMesh = masts.build(new THREE.MeshLambertMaterial({ vertexColors: true }));
  if (mastMesh) { mastMesh.castShadow = true; group.add(mastMesh); }
  const wireGeometry = new THREE.BufferGeometry();
  wireGeometry.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
  group.add(new THREE.LineSegments(wireGeometry, new THREE.LineBasicMaterial({ color: 0x2d2c2a, transparent: true, opacity: 0.75 })));

  const crossing = buildCrossing();
  group.add(crossing.group);
  return { group, crossing };
}
