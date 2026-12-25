import * as THREE from "three";
import type { Chapter, CharacterId } from "../data/types";
import { createCharacter, type CharacterRig } from "./characters";

/**
 * Sala della luce (interno del faro) per i dialoghi di c3_lanterna e
 * c5_finale: pavimento in pietra, vetrate e montanti ad anello, lente di
 * Fresnel con prismi e cerchiature in ottone, meccanismo a orologeria,
 * leggio col giornale di bordo, cupola in rame a nervature. Geometria
 * procedurale leggera (~8k triangoli) senza dipendenze dal kit GLB, così
 * funziona identica anche col fallback procedurale.
 */
export interface LampRoom {
  group: THREE.Group;
  lensGlass: THREE.MeshStandardMaterial;
  lensCore: THREE.MeshStandardMaterial;
  lensLight: THREE.PointLight;
  actors: Map<CharacterId, CharacterRig>;
}

function mat(color: number, roughness = 0.9, metalness = 0, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

function mesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0
): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export function createLampRoom(chapter: Chapter): LampRoom {
  const group = new THREE.Group();
  group.name = "lamp-room";

  const stone = mat(0x6d6a60, 0.95);
  const stoneDark = mat(0x45443f, 0.95);
  const brass = mat(0xc9a24b, 0.34, 0.82);
  const brassDark = mat(0x8a6a2f, 0.42, 0.72);
  const copper = mat(0x7c5a3e, 0.55, 0.45);
  const wood = mat(0x4a382a, 0.86);
  const woodLight = mat(0x8b5b3d, 0.8);
  const darkMetal = mat(0x262c32, 0.6, 0.35);
  const paper = mat(0xefe3c6, 0.9);
  const ink = mat(0x2a2520, 0.9);

  const lensGlass = mat(0xcfe9e4, 0.06, 0.12, {
    transparent: true,
    opacity: 0.34,
    emissive: 0xffd27a,
    emissiveIntensity: 0.16,
    depthWrite: false
  });
  const lensCore = mat(0xffe2a8, 0.35, 0.0, {
    emissive: 0xffc66a,
    emissiveIntensity: 1.8
  });
  const glassPane = mat(0x9fc6d8, 0.12, 0.1, {
    transparent: true,
    opacity: 0.12,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const glow = mat(0xffd58a, 0.4, 0.0, { emissive: 0xffc15e, emissiveIntensity: 1.4 });

  // ---- pavimento circolare, anello in ottone e lastre radiali
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(4.45, 4.6, 0.18, 40), stoneDark);
  floor.position.y = -0.09;
  group.add(floor);
  mesh(group, new THREE.CylinderGeometry(3.9, 3.9, 0.04, 40), stone, 0, 0.015, 0);
  const rim = mesh(group, new THREE.TorusGeometry(3.95, 0.05, 6, 48), brassDark, 0, 0.045, 0);
  rim.rotation.x = Math.PI / 2;
  for (let k = 0; k < 12; k += 1) {
    const a = (k / 12) * Math.PI * 2;
    const slab = mesh(group, new THREE.BoxGeometry(2.2, 0.025, 0.05), stoneDark, Math.cos(a) * 2.1, 0.04, Math.sin(a) * 2.1);
    slab.rotation.y = -a;
  }

  // ---- vetrate ad anello con montanti, corrimano e vetro
  const ringR = 4.28;
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * Math.PI * 2;
    mesh(group, new THREE.CylinderGeometry(0.07, 0.085, 1.5, 8), brassDark, Math.cos(a) * ringR, 0.85, Math.sin(a) * ringR);
    if (k % 4 === 0) {
      mesh(group, new THREE.CylinderGeometry(0.11, 0.13, 1.62, 8), darkMetal, Math.cos(a) * ringR, 0.82, Math.sin(a) * ringR);
    }
  }
  const railTop = mesh(group, new THREE.TorusGeometry(ringR, 0.08, 8, 56), brass, 0, 1.62, 0);
  railTop.rotation.x = Math.PI / 2;
  const railBottom = mesh(group, new THREE.TorusGeometry(ringR, 0.06, 8, 56), brassDark, 0, 0.24, 0);
  railBottom.rotation.x = Math.PI / 2;
  const transom = mesh(group, new THREE.TorusGeometry(ringR, 0.035, 6, 42), brassDark, 0, 0.94, 0);
  transom.rotation.x = Math.PI / 2;
  const pane = new THREE.Mesh(new THREE.CylinderGeometry(ringR + 0.03, ringR + 0.03, 1.34, 40, 1, true), glassPane);
  pane.position.y = 0.94;
  group.add(pane);
  const wallTop = mesh(group, new THREE.TorusGeometry(ringR, 0.05, 8, 56), brassDark, 0, 3.34, 0);
  wallTop.rotation.x = Math.PI / 2;

  // ---- cupola in rame a nervature e lanterna di coronamento
  const domeMat = mat(chapter.weather === "rain" ? 0x3a3b3c : 0x47372d, 0.62, 0.35, { side: THREE.BackSide });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(ringR, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  dome.position.y = 3.3;
  dome.scale.y = 0.42;
  group.add(dome);
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * Math.PI * 2;
    const pts = [
      new THREE.Vector3(Math.cos(a) * ringR, 3.32, Math.sin(a) * ringR),
      new THREE.Vector3(Math.cos(a) * 3.1, 4.15, Math.sin(a) * 3.1),
      new THREE.Vector3(Math.cos(a) * 1.5, 4.78, Math.sin(a) * 1.5),
      new THREE.Vector3(0, 5.05, 0)
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    mesh(group, new THREE.TubeGeometry(curve, 10, 0.07, 6, false), copper);
  }
  mesh(group, new THREE.CylinderGeometry(0.2, 0.26, 0.45, 10), copper, 0, 5.2, 0);
  mesh(group, new THREE.SphereGeometry(0.13, 10, 8), brass, 0, 5.48, 0);

  // ---- piedistallo e meccanismo a orologeria
  mesh(group, new THREE.CylinderGeometry(0.7, 0.86, 0.5, 22), wood, 0, 0.3, 0);
  const pedRing = mesh(group, new THREE.TorusGeometry(0.86, 0.06, 8, 32), brassDark, 0, 0.56, 0);
  pedRing.rotation.x = Math.PI / 2;
  mesh(group, new THREE.CylinderGeometry(0.62, 0.7, 0.2, 22), brass, 0, 0.66, 0);
  const gear = mesh(group, new THREE.TorusGeometry(0.95, 0.055, 8, 36), brass, 0, 0.42, 0);
  gear.rotation.x = Math.PI / 2;
  for (let k = 0; k < 18; k += 1) {
    const a = (k / 18) * Math.PI * 2;
    const tooth = mesh(group, new THREE.BoxGeometry(0.13, 0.07, 0.09), brass, Math.cos(a) * 1.01, 0.42, Math.sin(a) * 1.01);
    tooth.rotation.y = -a;
  }
  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * Math.PI * 2 + 0.3;
    const spoke = mesh(group, new THREE.BoxGeometry(0.08, 0.06, 1.0), brassDark, Math.cos(a) * 0.5, 0.3, Math.sin(a) * 0.5);
    spoke.rotation.y = -a + Math.PI / 2;
  }
  const crank = mesh(group, new THREE.CylinderGeometry(0.04, 0.04, 0.62, 8), brass, 1.16, 0.62, 0.32);
  crank.rotation.z = 0.6;
  mesh(group, new THREE.SphereGeometry(0.075, 10, 8), woodLight, 1.44, 0.88, 0.36);
  const gear2 = mesh(group, new THREE.TorusGeometry(0.42, 0.04, 7, 24), brassDark, -0.86, 0.34, -0.52);
  gear2.rotation.x = Math.PI / 2;
  for (let k = 0; k < 10; k += 1) {
    const a = (k / 10) * Math.PI * 2;
    const tooth = mesh(group, new THREE.BoxGeometry(0.08, 0.05, 0.06), brassDark, -0.86 + Math.cos(a) * 0.45, 0.34, -0.52 + Math.sin(a) * 0.45);
    tooth.rotation.y = -a;
  }

  // ---- lente di Fresnel: profilo a bugne in vetro, cerchiature e nervature
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.34, 0.78),
    new THREE.Vector2(0.62, 0.84),
    new THREE.Vector2(0.72, 0.98),
    new THREE.Vector2(0.54, 1.08),
    new THREE.Vector2(0.64, 1.2),
    new THREE.Vector2(0.8, 1.36),
    new THREE.Vector2(0.6, 1.48),
    new THREE.Vector2(0.7, 1.6),
    new THREE.Vector2(0.86, 1.78),
    new THREE.Vector2(0.64, 1.9),
    new THREE.Vector2(0.72, 2.02),
    new THREE.Vector2(0.8, 2.18),
    new THREE.Vector2(0.58, 2.3),
    new THREE.Vector2(0.62, 2.42),
    new THREE.Vector2(0.5, 2.52),
    new THREE.Vector2(0.3, 2.56)
  ];
  const lens = new THREE.Mesh(new THREE.LatheGeometry(profile, 30), lensGlass);
  lens.position.y = 0;
  group.add(lens);
  for (const yy of [0.86, 1.12, 1.36, 1.64, 1.9, 2.18, 2.42]) {
    const band = mesh(group, new THREE.TorusGeometry(0.72 + Math.abs(1.6 - yy) * 0.08, 0.045, 7, 34), brass, 0, yy, 0);
    band.rotation.x = Math.PI / 2;
  }
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * Math.PI * 2;
    mesh(group, new THREE.BoxGeometry(0.055, 1.62, 0.055), brassDark, Math.cos(a) * 0.7, 1.66, Math.sin(a) * 0.7);
  }
  mesh(group, new THREE.CylinderGeometry(0.22, 0.26, 1.0, 14), lensCore, 0, 1.66, 0);
  mesh(group, new THREE.SphereGeometry(0.3, 16, 12), lensCore, 0, 1.66, 0);
  for (const yy of [1.12, 1.66, 2.2]) {
    mesh(group, new THREE.SphereGeometry(0.1, 10, 8), glow, 0, yy, 0.36);
  }
  const cap = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.84, 2.66),
        new THREE.Vector2(0.78, 2.8),
        new THREE.Vector2(0.54, 3.02),
        new THREE.Vector2(0.22, 3.16),
        new THREE.Vector2(0.0, 3.22)
      ],
      26
    ),
    copper
  );
  group.add(cap);
  mesh(group, new THREE.CylinderGeometry(0.035, 0.055, 0.42, 8), darkMetal, 0, 3.46, 0);
  mesh(group, new THREE.SphereGeometry(0.07, 10, 8), brass, 0, 3.7, 0);

  // ---- leggio col giornale di bordo (a sinistra, dietro Ada)
  const lectern = new THREE.Group();
  lectern.position.set(-2.55, 0, -1.55);
  lectern.rotation.y = 0.5;
  mesh(lectern, new THREE.CylinderGeometry(0.07, 0.1, 0.95, 8), wood, 0, 0.475, 0);
  const desk = mesh(lectern, new THREE.BoxGeometry(0.8, 0.06, 0.52), woodLight, 0, 1.02, 0);
  desk.rotation.x = -0.45;
  const page = mesh(lectern, new THREE.BoxGeometry(0.62, 0.05, 0.4), paper, -0.02, 1.1, 0.02);
  page.rotation.x = -0.45;
  const cover = mesh(lectern, new THREE.BoxGeometry(0.62, 0.06, 0.42), ink, 0.02, 1.065, -0.01);
  cover.rotation.x = -0.45;
  for (let row = 0; row < 4; row += 1) {
    const line = mesh(lectern, new THREE.BoxGeometry(0.44, 0.012, 0.018), ink, 0, 1.14 - row * 0.012, 0.14 - row * 0.06);
    line.rotation.x = -0.45;
  }
  const quill = mesh(lectern, new THREE.CylinderGeometry(0.016, 0.02, 0.24, 6), paper, 0.36, 1.12, 0.06);
  quill.rotation.z = -1.05;
  group.add(lectern);

  // ---- lanterna appesa laterale, cassa con barattoli e attrezzi
  const sideLantern = new THREE.Group();
  sideLantern.position.set(2.75, 0, -1.6);
  mesh(sideLantern, new THREE.CylinderGeometry(0.06, 0.08, 1.55, 8), darkMetal, 0, 0.775, 0);
  mesh(sideLantern, new THREE.BoxGeometry(0.26, 0.34, 0.26), glow, 0, 1.68, 0);
  mesh(sideLantern, new THREE.ConeGeometry(0.24, 0.2, 8), copper, 0, 1.93, 0);
  mesh(sideLantern, new THREE.BoxGeometry(0.3, 0.04, 0.3), brassDark, 0, 1.5, 0);
  group.add(sideLantern);
  const crate = mesh(group, new THREE.BoxGeometry(0.9, 0.55, 0.6), wood, 2.9, 0.3, 0.9);
  crate.rotation.y = -0.6;
  mesh(group, new THREE.CylinderGeometry(0.11, 0.11, 0.3, 10), lensGlass, 2.85, 0.75, 0.9);
  mesh(group, new THREE.CylinderGeometry(0.11, 0.11, 0.3, 10), brassDark, 2.85, 0.58, 0.9);
  mesh(group, new THREE.CylinderGeometry(0.09, 0.09, 0.24, 10), glow, 3.15, 0.74, 0.65);

  // ---- luci: nucleo caldo della lente, luce fredda dalle vetrate, alto
  const lensLight = new THREE.PointLight(0xffd27a, 26, 16, 1.6);
  lensLight.position.set(0, 1.95, 0);
  group.add(lensLight);
  const windowLight = new THREE.PointLight(chapter.weather === "rain" ? 0x9fc0d8 : 0xb8c9e0, 9, 16, 1.8);
  windowLight.position.set(2.4, 2.5, -2.6);
  group.add(windowLight);
  const ceilingLight = new THREE.PointLight(0xffcf8a, 12, 12, 1.8);
  ceilingLight.position.set(0, 3.1, 1.4);
  group.add(ceilingLight);

  // ---- personaggi in scena: Ada a sinistra della lente, Vittoria a destra
  const actors = new Map<CharacterId, CharacterRig>();
  const ada = createCharacter("ada");
  ada.setPosition(-1.18, 0.55);
  ada.setRotation(0.2);
  group.add(ada.group);
  actors.set("ada", ada);
  const vittoria = createCharacter("vittoria");
  vittoria.setPosition(1.18, 0.55);
  vittoria.setRotation(-0.2);
  group.add(vittoria.group);
  actors.set("vittoria", vittoria);
  // Lia in controluce vicino alle vetrate (solo ultima guardia)
  if (chapter.id === "ultimaGuardia") {
    const lia = createCharacter("lia");
    lia.setPosition(-2.35, -1.15);
    lia.setRotation(0.9);
    group.add(lia.group);
    actors.set("lia", lia);
  }

  return { group, lensGlass, lensCore, lensLight, actors };
}
