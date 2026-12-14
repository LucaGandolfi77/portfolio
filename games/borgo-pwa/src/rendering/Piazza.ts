import * as THREE from 'three';
import { GeoBatch, staticMaterial, glowMaterial } from '../world/batch';
import { nuts, snowSite, stalls, type Keepsakes } from '../simulation/Seasons';
import { createPerson, animateIdle } from '../world/person';
import type { Point } from '../content/catalog';

function model(p: Point, draw: (b: GeoBatch) => void, glow = false) {
  const batch = new GeoBatch();
  draw(batch);
  const mesh = batch.build(glow ? glowMaterial() : staticMaterial())!;
  mesh.position.set(p.x, 0, p.z);
  return mesh;
}
export function piazza(root: THREE.Group) {
  const square = new THREE.Group(),
    market = new THREE.Group();
  root.add(square);
  square.add(market);
  const fruit = nuts.map((p) =>
    model(p, (b) => {
      for (let j = 0; j < 3; j++) {
        const x = 0.21 * Math.sin(j * 2.1),
          z = 0.21 * Math.cos(j * 2.1);
        b.sphere(0.15, x, 0.17, z, 0x843713, 1, 0.85);
        b.sphere(0.09, x, 0.27, z, 0xe7ab61, 1, 0.34);
        b.cone(0.034, 0.064, 5, x, 0.32, z, 0x55220e);
      }
    })
  );
  const sparks = nuts.map((p) => model(p, (b) => b.sphere(0.063, 0, 0.7, 0, 0xffcb50), true));
  square.add(...fruit, ...sparks);
  const figure = [
    model(snowSite, (b) => b.sphere(0.52, 0, 0.48, 0, 0xedf6ff, 2)),
    model(snowSite, (b) => {
      b.sphere(0.39, 0, 1.12, 0, 0xe8f5ff, 2);
      for (const y of [0.98, 1.18]) b.sphere(0.042, 0, y, 0.38, 0x25384a);
      for (const side of [-1, 1])
        b.box(0.048, 0.64, 0.04, side * 0.54, 1.23, 0, 0x734728, 0, 0, -side * 1.05);
    }),
    model(snowSite, (b) => {
      b.sphere(0.315, 0, 1.67, 0, 0xf6faff, 2);
      for (const x of [-0.11, 0.11]) b.sphere(0.037, x, 1.72, 0.29, 0x152636);
      b.box(0.072, 0.075, 0.22, 0, 1.64, 0.37, 0xf27a21);
      b.cylinder(0.36, 0.36, 0.05, 12, 0, 1.94, 0, 0x183339);
      b.cylinder(0.238, 0.245, 0.28, 12, 0, 2.08, 0, 0x24414a);
      b.cylinder(0.25, 0.25, 0.064, 12, 0, 2, 0, 0xb64427);
    }),
    model(snowSite, (b) => {
      b.cylinder(0.305, 0.356, 0.16, 14, 0, 1.42, 0, 0xc22320);
      b.box(0.16, 0.47, 0.095, -0.17, 1.24, 0.354, 0xe93629);
      b.box(0.17, 0.05, 0.1, -0.17, 1.06, 0.354, 0xffd07b);
    })
  ];
  const base = model(snowSite, (b) => b.sphere(0.44, 0, 0.08, 0, 0xd1e8ff, 1, 0.41));
  for (const piece of figure) piece.rotation.y = -0.95;
  market.add(base, ...figure);
  const stands = stalls.map((p, i) =>
    model(p, (b) => {
      b.box(2.84, 0.93, 1.46, 0, 0.5, 0, 0x8c4c2b);
      for (const side of [-1, 1]) {
        b.box(0.12, 2.4, 0.15, side * 1.32, 1.22, 0, 0x743c26);
        b.box(1.77, 0.16, 2, side * 0.81, 2.64, 0, 0xe6f4fa, 0, 0, -side * 0.33);
      }
      b.box(3.1, 0.24, 1.86, 0, 2.32, 0, i ? 0x225d45 : 0xa12f27);
      for (let j = 0; j < 8; j++) {
        const x = (j - 3.5) * 0.319;
        if (i) b.cone(0.156, 0.44, 7, x, 1.18, 0.38, 0x30684d);
        else b.box(0.24, 0.27, 0.25, x, 1.08, 0.38, j % 2 ? 0xa7252a : 0xe9a33b);
      }
    })
  );
  market.add(...stands);
  const bulbs = model(
    { x: -300, z: -6 },
    (b) => {
      for (let row = 0; row < 3; row++)
        for (let j = 0; j <= 32; j++) {
          const x = (j - 16) / 4,
            y = 4.4 + x * x * 0.046;
          b.sphere(0.052, x, y, row * 5.7, [0xffd379, 0xff7954, 0xffeca3, 0xaad9ff][j % 4]);
        }
    },
    true
  );
  const wire = model({ x: -300, z: -6 }, (b) => {
    for (let row = 0; row < 3; row++) {
      for (const side of [-1, 1]) b.box(0.068, 5.24, 0.068, side * 4, 2.62, row * 5.7, 0x33483e);
      for (let j = 0; j < 16; j++) {
        const x = (j - 7.5) * 0.5;
        b.box(
          0.54,
          0.022,
          0.022,
          x,
          4.47 + x * x * 0.046,
          row * 5.7,
          0x24352c,
          0,
          0,
          Math.atan(0.092 * x)
        );
      }
    }
  });
  market.add(bulbs, wire);
  const awning = model({ x: -302, z: -7 }, (b) => {
    for (const side of [-1, 1]) b.box(0.16, 2.8, 0.16, side * 2, 1.4, 0, 0xc69b6b);
    b.box(4.5, 0.26, 2.42, 0, 2.78, 0, 0xb06540);
    for (let i = 0; i < 14; i++)
      b.box(0.32, 0.23, 0.1, (i - 6.5) * 0.32, 2.56, 1.2, i % 2 ? 0xf9dfaa : 0x904125);
  });
  square.add(awning);
  const visitors = [createPerson('citizen2'), createPerson('citizen1')];
  square.add(...visitors.map((v) => v.group));
  return function update(
    p: Point,
    time: number,
    k: Keepsakes,
    season: number,
    rain: boolean,
    hour: number,
    eco: boolean
  ) {
    square.visible = Math.hypot(p.x + 300, p.z) < (eco ? 39 : 95);
    if (!square.visible) return;
    market.visible = season === 3;
    awning.visible = !market.visible && rain;
    const open = hour >= 8 && hour < 22;
    visitors.forEach((v, i) => {
      v.group.visible = open && (market.visible || awning.visible) && (!eco || !i);
      if (!v.group.visible) return;
      v.group.position.set(
        market.visible ? stalls[i].x : -302.65 + i * 1.35,
        0,
        market.visible ? -7.39 : -6.6
      );
      v.group.rotation.y = market.visible ? 0 : i ? -0.94 : 0.94;
      animateIdle(v, time + i);
    });
    fruit.forEach((f, i) => {
      f.visible = sparks[i].visible = season === 2 && !k.nuts.includes(i);
      sparks[i].position.y = 0.12 * Math.sin(time * 2 + i);
    });
    base.visible = k.layers === 0;
    figure.forEach((f, i) => (f.visible = i === 3 ? k.scarf && k.layers === 3 : i < k.layers));
    bulbs.visible = hour >= 16 || hour < 8;
  };
}
