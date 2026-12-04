import * as THREE from 'three';
import { PANTHEONS, type PantheonId } from '../data/pantheons.ts';

export function createProceduralPackMesh(pantheon: PantheonId | 'all'): {
  group: THREE.Group;
  tearStrip: THREE.Mesh;
  tearBasePositions: Float32Array;
} {
  const group = new THREE.Group();
  const palette = pantheon === 'all' ? PANTHEONS.olympus : PANTHEONS[pantheon];

  const bodyGeo = new THREE.BoxGeometry(1.45, 2.15, 0.24, 10, 12, 2);
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const yNorm = Math.abs(y) / 1.075;
    const xNorm = Math.abs(x) / 0.725;
    const bulge = Math.max(0.25, (1 - yNorm * yNorm) * (1 - xNorm * xNorm * 0.45));
    pos.setZ(i, z * (0.45 + bulge * 1.15));
  }
  bodyGeo.computeVertexNormals();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.primaryHex),
    metalness: 0.78,
    roughness: 0.22,
    emissive: new THREE.Color(palette.darkHex),
    emissiveIntensity: 0.45,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  group.add(body);

  // Gold foil crest plate on front
  const crestGeo = new THREE.OctahedronGeometry(0.32, 0);
  const crestMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.accentHex),
    metalness: 0.9,
    roughness: 0.16,
    emissive: new THREE.Color(palette.accentHex),
    emissiveIntensity: 0.22,
  });
  const crest = new THREE.Mesh(crestGeo, crestMat);
  crest.position.set(0, 0.08, 0.22);
  crest.scale.set(0.9, 1.25, 0.35);
  group.add(crest);

  // Top Tear Strip (subdivided horizontally for real-time vertex curl)
  const stripGeo = new THREE.BoxGeometry(1.48, 0.22, 0.08, 20, 1, 1);
  const stripMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fbbf24'),
    metalness: 0.92,
    roughness: 0.18,
    emissive: new THREE.Color('#d97706'),
    emissiveIntensity: 0.3,
  });
  const tearStrip = new THREE.Mesh(stripGeo, stripMat);
  tearStrip.position.set(0, 1.14, 0.02);
  group.add(tearStrip);

  const tearBasePositions = new Float32Array(
    (stripGeo.attributes.position.array as Float32Array).length
  );
  tearBasePositions.set(stripGeo.attributes.position.array as Float32Array);

  return { group, tearStrip, tearBasePositions };
}

export function createProceduralRelicMesh(pantheon: PantheonId): THREE.Group {
  const group = new THREE.Group();
  const pal = PANTHEONS[pantheon];
  const goldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pal.accentHex),
    metalness: 0.88,
    roughness: 0.18,
    emissive: new THREE.Color(pal.primaryHex),
    emissiveIntensity: 0.35,
  });

  if (pantheon === 'olympus') {
    const cone1 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 4), goldMat);
    cone1.position.y = 0.12;
    const cone2 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 4), goldMat);
    cone2.rotation.z = Math.PI;
    cone2.position.set(0.06, -0.14, 0);
    group.add(cone1, cone2);
  } else if (pantheon === 'asgard') {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.24), goldMat);
    head.position.y = 0.15;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.52, 8), goldMat);
    shaft.position.y = -0.14;
    group.add(head, shaft);
  } else if (pantheon === 'duat') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 10, 20), goldMat);
    ring.position.y = 0.18;
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.06), goldMat);
    stem.position.y = -0.1;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.06), goldMat);
    bar.position.y = 0.02;
    group.add(ring, stem, bar);
  } else {
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), goldMat);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.025, 8, 24), goldMat);
    halo.rotation.x = Math.PI / 3;
    group.add(core, halo);
  }

  return group;
}

export function createProceduralSurgeOrb(): THREE.Group {
  const group = new THREE.Group();
  const orb = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.32, 1),
    new THREE.MeshStandardMaterial({
      color: '#a855f7',
      metalness: 0.25,
      roughness: 0.12,
      emissive: '#6d28d9',
      emissiveIntensity: 0.7,
    })
  );
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.03, 10, 28),
    new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      metalness: 0.9,
      roughness: 0.18,
    })
  );
  ring.rotation.x = 1.1;
  group.add(orb, ring);
  return group;
}
