// Placeholder geometry used when a .glb is missing, so the game always runs.
// The ship keeps the same node names as the Blender model.
import * as THREE from 'three';
import { SHIP_CLASSES } from '../sim/data.ts';

function mesh(geometry: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.2, flatShading: true }));
  m.position.set(x, y, z);
  return m;
}

function node(name: string, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, z);
  return g;
}

export function fallbackShip(model: string): THREE.Group {
  const cls = Object.values(SHIP_CLASSES).find((c) => c.model === model) ?? SHIP_CLASSES.destroyer;
  const { length: L, beam: B, deckY, turretZ } = cls;
  const root = new THREE.Group();

  const outline = new THREE.Shape();
  outline.moveTo(-B / 2 * 0.8, -L / 2);
  outline.lineTo(B / 2 * 0.8, -L / 2);
  outline.lineTo(B / 2, -L / 6);
  outline.lineTo(B / 2, L / 7);
  outline.lineTo(0, L / 2);
  outline.lineTo(-B / 2, L / 7);
  outline.lineTo(-B / 2, -L / 6);
  outline.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(outline, { depth: deckY + 1, bevelEnabled: false });
  hullGeo.rotateX(Math.PI / 2);
  const hull = mesh(hullGeo, '#75828c', 0, deckY - 0.2, 0);
  const hullNode = node('Hull_Main');
  hullNode.add(hull);
  hullNode.add(mesh(new THREE.BoxGeometry(B * 0.7, 3.2, L * 0.18), '#9aa6ae', 0, deckY + 1.4, L * 0.07));
  hullNode.add(mesh(new THREE.BoxGeometry(B * 0.5, 3.4, L * 0.07), '#8d979e', 0, deckY + 1.5, -L * 0.1));
  hullNode.add(mesh(new THREE.BoxGeometry(B * 0.65, 2.4, L * 0.08), '#9aa6ae', 0, deckY + 1.0, -L * 0.25));
  hullNode.add(mesh(new THREE.CylinderGeometry(0.15, 0.5, 8, 6), '#5d666d', 0, deckY + 7, L * 0.05));

  const turret = node('Turret_Main', 0, deckY + 0.2, turretZ);
  turret.add(mesh(new THREE.CylinderGeometry(1.1, 1.7, 1.5, 8), '#aab4ba', 0, 0.7, 0));
  const barrel = node('Barrel_Main', 0, 0.9, 1);
  const tube = mesh(new THREE.CylinderGeometry(0.17, 0.2, 5, 8), '#33383d', 0, 0, 2.5);
  tube.rotation.x = Math.PI / 2;
  barrel.add(tube);
  turret.add(barrel);

  const vls = node('VLS_Launchers', 0, deckY, L * 0.22);
  vls.add(mesh(new THREE.BoxGeometry(B * 0.55, 0.5, L * 0.08), '#3a4046', 0, 0.2, 0));
  for (let i = 0; i < 8; i++) vls.add(node(`Missile_Spawn_0${i + 1}`, i % 2 ? 1 : -1, 0.7, (i - 3.5) * 0.45));

  const radar = node('Radar_Top', 0, deckY + 11.2, L * 0.05);
  radar.add(mesh(new THREE.BoxGeometry(3.4, 0.7, 0.2), '#e0e4e6', 0, 0.4, 0));

  hullNode.add(turret, vls, radar, node('Helipad_Point', 0, deckY, -L * 0.4), node('CIWS_Point', 0, deckY + 3.5, -L * 0.22));
  root.add(hullNode);
  return root;
}

export function fallbackIsland(seed: number): THREE.Group {
  const g = new THREE.ConeGeometry(1, 1, 14, 4);
  g.translate(0, 0.45, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + 0.18 * Math.sin(p.getX(i) * 9 + seed) * Math.cos(p.getZ(i) * 7 + seed * 2);
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  g.computeVertexNormals();
  const root = new THREE.Group();
  const rock = mesh(g, '#6f6a55');
  rock.name = 'Island_Main';
  root.add(rock);
  return root;
}
