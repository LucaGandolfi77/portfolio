import { P } from './palette.js';
import {
  box,
  cyl,
  cone,
  sph,
  ico,
  tor,
  part,
  merge,
  stripedDome,
} from './geometry.js';

/**
 * I prop "spettacolo": le attrazioni animate di ogni ambientazione e i
 * palloncini. Hanno una gemella procedurale (questo file, usata se il kit di
 * Blender non arriva) e un modello scolpito in blender/props_show.py.
 *
 * `anim` descrive le parti che girano: `{ parte: { axis, speed } }` con
 * speed in radianti al secondo. Nel kit di Blender le parti sono i nodi
 * `<id>__<parte>`; nella versione procedurale sono fuse in un unico modello.
 */
const D = [];
const def = (o) => (D.push(o), o);

/* ------------------------------------------------------------ universali */

def({
  id: 'palloncino',
  label: 'Palloncino',
  r: 0.42,
  mass: 0.075,
  zone: 'any',
  count: 34,
  lift: 3.1,
  float: 0.55,
  motion: 'sway',
  sway: 0.13,
  build: () =>
    merge([
      part(stripedDome(0.36, 0.5, 8, P.coral, P.cream, { droop: 0 }), P.coral, { y: 0.98 }),
      part(ico(0.2, 0), P.lemon, { y: 0.9, sy: 1.25 }),
      part(cone(0.08, 0.16, 6), P.coral, { y: 0.42, rx: Math.PI }),
      part(box(0.025, 0.42, 0.025), P.bone, { y: 0.22 }),
      part(box(0.18, 0.14, 0.18), P.chocolate, { y: 0.06 }),
    ]),
});

/* ----------------------------------------------------------- Portomarina */

def({
  id: 'ruota-panoramica',
  label: 'Ruota panoramica',
  r: 5.4,
  mass: 3.6,
  zone: 'town',
  count: 2,
  themes: ['portomarina'],
  facing: true,
  anim: { ruota: { axis: 'z', speed: 0.55 } },
  build: () => {
    const hubY = 6.0;
    const R = 4.4;
    const parts = [
      part(box(5.8, 0.3, 2.8), P.stoneDark, { y: 0.15 }),
      part(box(5.2, 0.16, 2.3), P.stone, { y: 0.36 }),
      // cavalletti di sostegno
      part(box(0.3, 6.6, 0.3), P.terraDark, { x: -1.9, y: 3.2, rz: 0.3, z: 0.8 }),
      part(box(0.3, 6.6, 0.3), P.terraDark, { x: -1.9, y: 3.2, rz: -0.3, z: -0.8 }),
      part(box(0.3, 6.6, 0.3), P.terraDark, { x: 1.9, y: 3.2, rz: -0.3, z: 0.8 }),
      part(box(0.3, 6.6, 0.3), P.terraDark, { x: 1.9, y: 3.2, rz: 0.3, z: -0.8 }),
      part(box(4.2, 0.24, 0.24), P.terra, { y: 3.4, z: 0.8 }),
      part(box(4.2, 0.24, 0.24), P.terra, { y: 3.4, z: -0.8 }),
      // cassa del bigliettaio
      part(box(1.3, 1.7, 1.3), P.terra, { x: 3.6, y: 0.85, z: 0.5 }),
      part(box(1.6, 0.2, 1.6), P.cream, { x: 3.6, y: 1.8, z: 0.5 }),
      part(box(0.8, 0.5, 0.08), P.glass, { x: 3.6, y: 1.25, z: 1.17 }),
    ];
    // ruota: cerchione, raggi, cabine colorate
    parts.push(part(tor(R, 0.14, 5, 28), P.cream, { y: hubY }));
    parts.push(part(tor(R * 0.62, 0.09, 4, 22), P.lemon, { y: hubY }));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      parts.push(
        part(box(0.12, R * 2, 0.12), P.cream, { y: hubY, rz: a })
      );
      const cx = Math.cos(a + Math.PI / 2) * R;
      const cy = hubY + Math.sin(a + Math.PI / 2) * R;
      const colors = [P.coral, P.lemon, P.mint, P.rose];
      parts.push(part(cyl(0.06, 0.06, 0.7, 5), P.stoneDark, { x: cx, y: cy - 0.35, z: 0 }));
      parts.push(part(box(1.0, 0.85, 0.9), colors[i % colors.length], { x: cx, y: cy - 0.95 }));
      parts.push(part(box(1.06, 0.16, 0.96), P.cream, { x: cx, y: cy - 0.48 }));
      parts.push(part(box(0.56, 0.3, 0.06), P.glass, { x: cx, y: cy - 0.85, z: 0.46 }));
    }
    parts.push(part(cyl(0.55, 0.55, 0.9, 10), P.lemon, { y: hubY, rx: Math.PI / 2 }));
    parts.push(part(ico(0.34, 0), P.coral, { y: hubY, z: 0.5 }));
    return merge(parts);
  },
});

/* -------------------------------------------------------- Polvere Rossa */

def({
  id: 'torre-vento',
  label: 'Torre del vento',
  r: 3.4,
  mass: 2.4,
  zone: 'town',
  count: 3,
  themes: ['polvererosa'],
  facing: true,
  anim: { ventola: { axis: 'z', speed: 1.5 } },
  build: () => {
    const top = 6.2;
    const hub = [0, top + 0.3, 1.02];
    const base = [
      // traliccio a quattro gambe
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) =>
        part(box(0.18, top, 0.18), P.stoneDark, { x: sx * 0.65, y: top / 2, z: sz * 0.65, rz: -sx * 0.1, rx: sz * 0.1 })
      ),
      part(box(1.6, 0.14, 0.14), P.terra, { y: 1.6 }),
      part(box(1.6, 0.14, 0.14), P.terra, { y: 3.2 }),
      part(box(1.2, 0.14, 0.14), P.terra, { y: 4.7 }),
      part(box(1.3, 0.2, 1.3), P.stoneDark, { y: top }),
      // vasca e pompa
      part(box(2.6, 0.5, 2.2), P.terraDark, { y: 0.25 }),
      part(box(2.2, 0.08, 1.8), P.sea, { y: 0.46 }),
      part(cyl(0.07, 0.07, 4.6, 5), P.stone, { y: 2.4, z: 0.3 }),
      // timone direzionale
      part(box(0.1, 0.1, 1.5), P.stoneDark, { y: top + 0.3, z: -0.7 }),
      part(box(0.08, 1.0, 1.3), P.coral, { y: top + 0.3, z: -1.5 }),
    ];
    const rotor = [part(tor(1.62, 0.07, 4, 22), P.stoneDark, { x: hub[0], y: hub[1], z: hub[2] })];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const cx = hub[0] + Math.cos(a) * 1.22;
      const cy = hub[1] + Math.sin(a) * 1.22;
      rotor.push(
        part(box(0.42, 1.55, 0.06), i % 2 ? P.cream : P.lemon, {
          x: cx,
          y: cy,
          z: hub[2],
          rz: a + Math.PI / 2,
        })
      );
    }
    rotor.push(part(cyl(0.3, 0.3, 0.3, 8), P.terra, { x: hub[0], y: hub[1], z: hub[2] + 0.14, rx: Math.PI / 2 }));
    return merge([...base, ...rotor]);
  },
});

/* --------------------------------------------------------------- Nevegal */

def({
  id: 'campanile',
  label: 'Campanile',
  r: 3.0,
  mass: 2.8,
  zone: 'town',
  count: 2,
  themes: ['nevegal'],
  facing: true,
  anim: { lancette: { axis: 'z', speed: 0.9 } },
  build: () => {
    const parts = [
      part(box(3.0, 0.5, 3.0), P.stoneDark, { y: 0.25 }),
      part(box(2.5, 6.2, 2.5), P.bone, { y: 3.55 }),
      part(box(2.7, 0.22, 2.7), P.stone, { y: 3.2 }),
      part(box(2.8, 0.22, 2.8), P.stone, { y: 6.65 }),
      // cella campanaria
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) =>
        part(box(0.5, 2.1, 0.5), P.bone, { x: sx * 0.78, y: 7.8, z: sz * 0.78 })
      ),
      part(box(2.2, 0.24, 2.2), P.stone, { y: 8.9 }),
      part(cone(1.9, 2.2, 4), P.terra, { y: 10.1, ry: Math.PI / 4 }),
      part(cone(1.93, 0.45, 4), P.white, { y: 11.4, ry: Math.PI / 4 }),
      part(ico(0.18, 0), P.gold, { y: 11.75 }),
      // campana
      part(cone(0.36, 0.62, 8), P.gold, { y: 7.85, z: 0.1, rx: Math.PI }),
      part(ico(0.1, 0), P.stoneDark, { y: 7.5 }),
      // porta e finestrelle
      part(box(0.9, 1.6, 0.12), P.stoneDark, { y: 0.95, z: 1.27 }),
      part(box(0.4, 0.6, 0.1), P.glass, { y: 4.6, z: 1.27 }),
      part(box(0.1, 0.6, 0.4), P.glass, { x: 1.27, y: 4.6 }),
      // quadrante dell'orologio
      part(cyl(1.02, 1.02, 0.14, 18), P.cream, { y: 6.55, z: 1.3, rx: Math.PI / 2 }),
      part(tor(1.02, 0.1, 4, 18), P.gold, { y: 6.55, z: 1.38 }),
    ];
    // lancette: perno a (0, 6.55, 1.42)
    parts.push(part(box(0.09, 0.72, 0.05), P.ink, { y: 6.55 + 0.28, z: 1.43 }));
    parts.push(part(box(0.07, 0.5, 0.05), P.ink, { y: 6.55 + 0.16, z: 1.44, rz: Math.PI / 2 }));
    parts.push(part(ico(0.11, 0), P.gold, { y: 6.55, z: 1.45 }));
    return merge(parts);
  },
});

/* -------------------------------------------------------------- Giardino */

def({
  id: 'carosello',
  label: 'Carosello',
  r: 4.6,
  mass: 3.2,
  zone: 'town',
  count: 2,
  themes: ['giardino'],
  anim: { tetto: { axis: 'y', speed: 0.75 } },
  build: () => {
    const parts = [
      part(cyl(4.1, 4.35, 0.3, 18), P.cream, { y: 0.15 }),
      part(cyl(4.0, 4.0, 0.12, 18), P.coral, { y: 0.36 }),
      part(cyl(0.5, 0.65, 1.0, 10), P.gold, { y: 0.9 }),
      part(cyl(0.32, 0.32, 3.6, 8), P.cream, { y: 2.5 }),
      part(stripedDome(4.3, 1.7, 14, P.coral, P.cream, { droop: 0.18 }), P.coral, { y: 4.25 }),
      part(tor(4.3, 0.1, 4, 26), P.gold, { y: 4.25, rx: Math.PI / 2 }),
      part(ico(0.34, 0), P.gold, { y: 6.2 }),
      part(cone(0.14, 0.7, 6), P.lemon, { y: 6.65 }),
    ];
    // cavallini su aste lungo il bordo
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const x = Math.cos(a) * 3.0;
      const z = Math.sin(a) * 3.0;
      const col = i % 2 ? P.rose : P.mint;
      parts.push(part(cyl(0.05, 0.05, 3.7, 5), P.gold, { x, y: 2.25, z }));
      parts.push(part(box(0.95, 0.42, 0.34), col, { x, y: 2.35, z, ry: -a }));
      parts.push(part(box(0.26, 0.46, 0.24), col, { x: x + Math.cos(a + 1.2) * 0.42, y: 2.65, z: z + Math.sin(a + 1.2) * 0.42 }));
      parts.push(part(box(0.08, 0.42, 0.08), P.cream, { x: x + Math.cos(a + 0.7) * 0.3, y: 1.98, z: z + Math.sin(a + 0.7) * 0.3 }));
      parts.push(part(box(0.08, 0.42, 0.08), P.cream, { x: x - Math.cos(a + 0.7) * 0.3, y: 1.98, z: z - Math.sin(a + 0.7) * 0.3 }));
    }
    return merge(parts);
  },
});

/* ------------------------------------------------------------ Notte Neon */

def({
  id: 'insegna-neon',
  label: 'Insegna al neon',
  r: 3.4,
  mass: 2.0,
  zone: 'town',
  count: 3,
  themes: ['notteneon'],
  facing: true,
  anim: { insegna: { axis: 'z', speed: 0.9 } },
  build: () => {
    const parts = [
      part(box(3.2, 0.3, 1.3), 0x2f2b4a, { y: 0.15 }),
      part(box(0.34, 5.0, 0.34), 0x4a4470, { x: -1.35, y: 2.65 }),
      part(box(0.34, 5.0, 0.34), 0x4a4470, { x: 1.35, y: 2.65 }),
      part(box(3.1, 0.28, 0.34), 0x4a4470, { y: 5.1 }),
      part(box(3.1, 0.2, 0.34), 0x6fd8ff, { y: 4.75 }),
      part(tor(2.15, 0.1, 4, 26), 0xff6fa8, { y: 6.9, z: 0.1 }),
      part(tor(1.55, 0.08, 4, 22), 0x6fd8ff, { y: 6.9, z: 0.18 }),
      // stella al centro dell'insegna
      ...Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        return part(box(0.26, 1.25, 0.14), 0xffe98a, {
          x: Math.cos(a) * 0.56,
          y: 6.9 + Math.sin(a) * 0.56,
          z: 0.22,
          rz: a - Math.PI / 2,
        });
      }),
      part(ico(0.42, 0), 0xff4d6a, { y: 6.9, z: 0.25 }),
    ];
    return merge(parts);
  },
});

/* ---------------------------------------------------------- Colline del Vino */

def({
  id: 'mulino-vento',
  label: 'Mulino a vento',
  r: 4.6,
  mass: 3.2,
  zone: 'town',
  count: 2,
  themes: ['vigneto'],
  facing: true,
  anim: { pale: { axis: 'z', speed: 0.85 } },
  build: () => {
    const hubY = 5.8;
    const parts = [
      part(cyl(1.5, 2.3, 5.4, 14), P.stone, { y: 2.7 }),
      part(cyl(1.55, 1.55, 0.22, 14), P.stoneDark, { y: 5.35 }),
      part(cone(1.8, 1.7, 12), P.terra, { y: 6.2 }),
      part(ico(0.2, 0), P.gold, { y: 7.1 }),
      part(box(0.9, 1.6, 0.14), P.chocolate, { y: 0.9, z: 2.16 }),
      part(tor(0.48, 0.08, 4, 14), P.terraDark, { y: 1.65, z: 2.22 }),
      part(box(0.5, 0.6, 0.12), P.glass, { y: 3.7, z: 1.88 }),
      part(box(0.12, 0.6, 0.5), P.glass, { x: 1.88, y: 3.1 }),
      part(box(0.5, 0.6, 0.12), P.glass, { y: 3.3, z: -1.96 }),
      // mozzo e pale
      part(cyl(0.32, 0.32, 0.5, 8), P.terraDark, { y: hubY, z: 1.95, rx: Math.PI / 2 }),
    ];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      parts.push(
        part(box(0.16, 3.6, 0.1), P.chocolate, {
          x: dx * 1.8,
          y: hubY + dy * 1.8,
          z: 2.1,
          rz: a - Math.PI / 2,
        }),
        part(box(0.78, 2.5, 0.06), P.cream, {
          x: dx * 2.15 - dy * 0.42,
          y: hubY + dy * 2.15 + dx * 0.42,
          z: 2.14,
          rz: a - Math.PI / 2,
        })
      );
    }
    parts.push(part(ico(0.24, 0), P.gold, { y: hubY, z: 2.25 }));
    return merge(parts);
  },
});

/* --------------------------------------------------------------- Base Lunare */

def({
  id: 'radar',
  label: 'Radar rotante',
  r: 2.8,
  mass: 1.9,
  zone: 'town',
  count: 3,
  themes: ['luna'],
  anim: { antenna: { axis: 'y', speed: 0.9 } },
  build: () => {
    const parts = [
      part(cyl(1.3, 1.6, 0.55, 10), P.stoneDark, { y: 0.28 }),
      part(cyl(0.34, 0.44, 2.2, 8), P.stone, { y: 1.65 }),
      part(cyl(0.62, 0.62, 0.24, 10), P.stoneDark, { y: 2.86 }),
      // antenna: base girevole + parabola + illuminatore
      part(cyl(0.72, 0.72, 0.5, 10), P.white, { y: 3.2, rx: 0.25 }),
      part(sph(1.75, 14, 7), P.white, { y: 3.75, z: 0.35, sy: 0.26, rx: 1.05 }),
      part(tor(1.72, 0.07, 4, 22), P.coral, { y: 4.1, z: 0.62, rx: 1.05 + Math.PI / 2 }),
      part(cyl(0.05, 0.05, 1.1, 5), P.stoneDark, { y: 4.3, z: 1.05, rx: 0.9 }),
      part(ico(0.16, 0), P.lemon, { y: 4.68, z: 1.42 }),
      part(box(0.16, 0.16, 0.16), 0x6fd8ff, { x: 0.5, y: 3.1, z: 0.5 }),
      part(box(0.12, 0.5, 0.12), P.stoneDark, { x: 0.8, y: 3.6, z: -0.2 }),
    ];
    return merge(parts);
  },
});

export const PROP_DEFS_SHOW = D;
