import * as THREE from 'three';
import { FIDENZA } from '../data/fidenza';
import { STREET_LABELS, PROPS, VEHICLES, ZONES } from '../data/town';
import { INTERIORS } from '../data/interiors';
import type { CollisionWorld } from '../data/colliders';

// Draw the motifs on a 32-unit tile. Each neighbourhood owns its own emblem.
export const motifs: Record<string, string> = {
  'piazza-duomo':
    'M5 26V13L16 5L27 13V26ZM12 26V21A4 4 0 0 1 20 21V26M13 13A3 3 0 1 0 19 13A3 3 0 1 0 13 13',
  'via-emilia': 'M6 27L13 5M26 27L19 5M16 7V10M16 14V17M16 21V26',
  garibaldi: 'M6 27H26M9 24H23M12 23L14 7L16 4L18 7L20 23Z',
  teatro: 'M5 6Q16 10 27 6Q27 23 16 27Q5 23 5 6ZM10 13L13 14M19 14L22 13M12 19Q16 24 20 19',
  stazione: 'M7 6H25V22H7ZM7 15H25M16 6V15M11 19H12M20 19H21M12 22L8 27M20 22L24 27',
  porta: 'M5 26V6H9V9H14V6H18V9H23V6H27V26H22V19A6 6 0 0 0 10 19V26Z',
  sanpietro: 'M10 15A5 5 0 1 1 15 10Q15 15 10 15M14 14L26 26M20 20L24 16M24 24L27 21',
  parco: 'M7 27L16 18L25 27M16 18V4M5 11H27M9 5L23 17M9 17L23 5',
  oratorio: 'M6 6H26V15Q25 23 16 27Q7 23 6 15ZM16 7V26M6 14H26',
  monica: 'M5 16H27L21 10M27 16L21 22M6 10V22',
  'san-lazzaro': 'M12 5H20V12H27V20H20V27H12V20H5V12H12Z',
  'gran-madre': 'M5 26H27M8 26V16A8 8 0 0 1 24 16V26M6 16H26M16 8V3M13 26V21H19V26',
  'parco-vittorio': 'M16 27L7 20L5 12M16 27L25 20L27 12M7 19L6 24M25 19L26 24M12 11L16 18L20 11',
  'parco-pace': 'M16 5A11 11 0 1 0 16 27A11 11 0 1 0 16 5V27M7 22L16 14L25 22',
  corea: 'M4 16L11 9L18 16V26H6V16M15 12L21 6L28 13M25 12V24H19',
  luce: 'M12 22Q1 8 16 5Q31 8 20 22ZM13 26H19M16 22V14L12 11M16 14L20 11',
  'san-paolo': 'M4 8Q10 5 16 10Q22 5 28 8V24Q22 21 16 26Q10 21 4 24ZM16 10V26',
  'sant-antonio': 'M6 21L9 17V13A7 7 0 1 1 23 13V17L26 21ZM13 25Q16 29 19 25M16 6V3',
  stirone: 'M4 11Q10 6 16 11T28 11M4 17Q10 12 16 17T28 17M4 23Q10 18 16 23T28 23',
  pioppi: 'M16 27V17M16 4Q6 23 16 22Q26 23 16 4ZM7 10L4 22H10ZM25 10L22 22H28Z',
  azalee: 'M16 12C8 1 24 1 16 12C28 1 32 19 20 17C34 24 15 32 16 20C12 33 -1 21 12 17C0 18 4 2 16 12Z',
  'fidenza-est': 'M5 21H27M9 21A7 7 0 0 1 23 21M16 5V10M6 10L9 13M26 10L23 13M9 25H23',
  cigala: 'M16 27V7M16 20Q-2 17 7 7Q16 10 16 20Q34 17 25 7Q16 10 16 20M10 23H22',
  stadio:
    'M16 5A11 11 0 1 0 16 27A11 11 0 1 0 16 5M16 11L21 15L19 21H13L11 15ZM16 11V5M21 15L26 13M11 15L6 13M13 21L10 25M19 21L22 25',
  'centro-ballotta': 'M5 8H27V24H5ZM16 8V24M12 16A4 4 0 1 0 20 16A4 4 0 1 0 12 16',
  pala: 'M4 22Q10 17 16 22T28 22M5 18L15 12L11 7H20M21 15A3 3 0 1 0 27 15A3 3 0 1 0 21 15',
  'piazza-la-pira': 'M5 16H27Q25 22 16 22T5 16ZM16 26V13Q14 5 8 10M16 13Q18 5 24 10M10 26H22',
  'giardino-charlie': 'M10 23Q16 8 22 23Q16 28 10 23ZM6 14L8 16M12 8L13 11M20 8L19 11M26 14L24 16',
  'istituto-agrario': 'M16 27V5M9 8L16 14L23 8M9 14L16 20L23 14M9 20L16 26L23 20',
  scalo: 'M5 8H27V21H5ZM5 8L27 21M27 8L5 21M10 24H11M21 24H22M5 27H27',
  'parco-nord': 'M16 4L26 25L16 20L6 25ZM16 4V20',
  'sacro-cuore': 'M16 26C-10 6 11 3 16 12C21 3 42 6 16 26Z',
  'parco-olmi': 'M16 27V18L11 13M16 18L21 13M16 5C2 4 0 23 16 21C32 23 30 4 16 5Z',
  'santa-maria': 'M16 27V10M16 19Q4 19 6 8Q12 8 16 19Q20 8 26 8Q28 19 16 19M16 10L13 6L16 3L19 6Z',
  'san-michele': 'M16 6V27M16 21Q5 20 4 7Q13 8 16 15Q19 8 28 7Q27 20 16 21M9 13L13 16M23 13L19 16',
  'parco-degasperi': 'M5 26L26 6Q29 25 10 22Q6 5 26 6M15 15V10M16 15H22',
  parcobaleno: 'M4 22A12 12 0 0 1 28 22M8 22A8 8 0 0 1 24 22M12 22A4 4 0 0 1 20 22',
  // A milestone on the Via Emilia, and a farmhouse with its barn among the fields.
  coduro: 'M10 27V11Q16 3 22 11V27ZM6 27H26M13 16H19M13 20H19',
  casella: 'M4 27V15L11 9L18 15V27ZM18 27V19H28V27M3 27H29M9 27V21H13V27'
};

export function tileSites(world: CollisionWorld) {
  const fixtures = [...STREET_LABELS, ...PROPS, ...VEHICLES, ...FIDENZA.furniture, ...FIDENZA.trees];
  return ZONES.flatMap((zone) => {
    for (let i = 0; i < 220; i++) {
      const radius = 1.6 * Math.sqrt(i);
      if (radius + 1 > zone.r) break;
      const x = zone.x + radius * Math.cos(i * 2.4),
        z = zone.z + radius * Math.sin(i * 2.4);
      if (
        world.isFree(x, z, 1.14) &&
        fixtures.every((p) => Math.hypot(p.x - x, p.z - z) > 1.55) &&
        INTERIORS.filter(room => !room.indoorOnly).every(({ exterior: p }) => Math.hypot(p.x - x, p.z - z) > 3)
      )
        return [{ zone, x, z }];
    }
    return [];
  });
}

// One texture and one draw for all the ceramic floor inlays.
export function districtMosaics(scene: THREE.Scene, world: CollisionWorld) {
  const atlas = document.createElement('canvas');
  atlas.width = atlas.height = 1024;
  const ctx = atlas.getContext('2d');
  if (!ctx) return;
  const sites = tileSites(world);
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  sites.forEach(({ zone, x, z }, i) => {
    const col = i % 8,
      row = Math.floor(i / 8);
    ctx.save();
    ctx.translate(col * 128 + 64, row * 128 + 64);
    ctx.fillStyle = ['#326465', '#983f31', '#325276', '#57683f', '#864532'][i % 5];
    ctx.strokeStyle = '#ffe2a9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([6, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 54, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.scale(3, 3);
    ctx.translate(-16, -16);
    ctx.lineWidth = 1.6;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D(motifs[zone.id]));
    ctx.restore();
    for (const [a, b] of [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 0]
    ]) {
      pos.push(x + 2 * a - 1, 0.048, z + 2 * b - 1);
      uv.push((col + a) / 8, 1 - (row + b) / 8);
    }
    const n = i * 4;
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  });
  const map = new THREE.CanvasTexture(atlas);
  map.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, alphaTest: 0.5 }));
  mesh.name = 'Mosaici';
  mesh.receiveShadow = true;
  scene.add(mesh);
}
