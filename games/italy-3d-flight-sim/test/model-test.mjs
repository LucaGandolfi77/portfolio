import { test, eq, ok, summary } from '../../_kit/test-harness.js';
import { readFileSync } from 'node:fs';
import * as THREE from '../../_vendor/three.module.js';
import { PLANES } from '../js/config.js';
import { parseModel, setModel } from '../js/models.js';
import { createPlaneMesh, animatePlane } from '../js/planes.js';

let passed = 0, total = 0;
const run = (name, fn) => { total++; if (test(name, fn)) passed++; };

const models = new Map();
for (const p of PLANES) {
  const file = new URL(`../models/${p.id}.glb`, import.meta.url);
  const bytes = readFileSync(file);
  models.set(p.id, parseModel(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)));
}
const names = group => { const out = []; group.traverse(o => o.name && out.push(o.name)); return out; };

run('every aircraft has a Blender model', () => {
  eq(models.size, PLANES.length);
  for (const [id, group] of models) {
    let triangles = 0;
    group.traverse(o => { if (o.isMesh) triangles += o.geometry.index.count / 3; });
    ok(triangles > 300 && triangles < 20000, `${id}: ${triangles} triangles`);
  }
});

run('models match the size of the aircraft and point their nose to -z', () => {
  for (const p of PLANES) {
    const group = models.get(p.id);
    const body = group.getObjectByName('body');
    ok(body, `${p.id} has a body`);
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(body);
    const size = box.getSize(new THREE.Vector3());
    const length = size.z, span = p.kind === 'heli' ? size.x : size.x;
    ok(Math.abs(length - p.length) / p.length < 0.25, `${p.id} length ${length.toFixed(1)} vs ${p.length}`);
    if (p.kind !== 'heli') ok(Math.abs(span - p.span) / p.span < 0.25, `${p.id} span ${span.toFixed(1)} vs ${p.span}`);
    ok(size.y < Math.max(size.x, size.z), `${p.id} lies flat`);
    /* The nose is the narrow end: the cockpit glass sits ahead of the middle. */
    const glass = [];
    body.traverse(o => { if (o.isMesh && o.material.transparent) glass.push(new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3())); });
    if (glass.length) ok(glass[0].z < box.getCenter(new THREE.Vector3()).z, `${p.id} glass is forward`);
  }
});

run('moving parts are named for the game', () => {
  for (const p of PLANES) {
    const list = names(models.get(p.id));
    if (p.kind === 'prop') ok(list.includes('propeller'), `${p.id} propeller`);
    if (p.kind === 'heli') ok(list.includes('rotor') && list.includes('tailRotor'), `${p.id} rotors`);
    if (p.aero?.retractable) ok(list.includes('gear'), `${p.id} gear`);
    if (p.kind === 'jet' || p.starship) ok(list.some(n => n.startsWith('engineGlow')), `${p.id} glow`);
  }
});

run('the game uses the model and animates its parts', () => {
  for (const p of PLANES) setModel(p.id, models.get(p.id));
  const cessna = createPlaneMesh(PLANES[0]);
  ok(cessna.getObjectByName('body'));
  animatePlane(cessna, 1, false);
  ok(Math.abs(cessna.getObjectByName('propeller').rotation.z - 22) < 1e-9);
  const a320 = createPlaneMesh(PLANES.find(p => p.id === 'airliner'));
  animatePlane(a320, 0, false, false);
  eq(a320.getObjectByName('gear').visible, false);
  /* Two aircraft of the same type move their parts on their own. */
  const other = createPlaneMesh(PLANES[0]);
  animatePlane(other, 2, false);
  ok(cessna.getObjectByName('propeller').rotation.z !== other.getObjectByName('propeller').rotation.z);
});

summary(passed, total);
