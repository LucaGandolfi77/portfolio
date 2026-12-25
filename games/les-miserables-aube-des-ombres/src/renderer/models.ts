import * as THREE from 'three';
import type { AspectId, BossDef, DemonVariantDef, HeroDef } from '../data/types';
import { ASPECTS } from '../data/aspects';

export function flatMat(
  color: number,
  options: { emissive?: number; emissiveIntensity?: number; roughness?: number; metalness?: number; transparent?: boolean; opacity?: number } = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: options.roughness ?? 0.86,
    metalness: options.metalness ?? 0.02,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
  });
}

function basicMat(color: number, opacity = 1, additive = false): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1 || additive,
    opacity,
    depthWrite: opacity >= 1 && !additive,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide,
  });
}

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
}

function glowDisc(color: number, radius: number, opacity = 0.35): THREE.Mesh {
  const m = mesh(new THREE.CircleGeometry(radius, 20), basicMat(color, opacity, true));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.035;
  return m;
}

/* ------------------------------------------------------------ hero puppets */

export interface HeroModel {
  group: THREE.Group;
  update(dt: number, moving: boolean, time: number): void;
  setAspect(aspect: AspectId): void;
  flash(): void;
}

export function createHeroModel(hero: HeroDef): HeroModel {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  group.add(glowDisc(hero.color, 0.85, 0.26));

  const skin = flatMat(0xf0d8bc);
  const cloak = flatMat(hero.cloak);
  const cloth = flatMat(hero.color, { roughness: 0.8 });
  const dark = flatMat(0x1c1820);
  const glow = flatMat(hero.color, { emissive: hero.color, emissiveIntensity: 1.4 });

  // Gambe e mantello a fisarmonica.
  const legL = mesh(new THREE.BoxGeometry(0.22, 0.62, 0.24), dark, -0.16, 0.34, 0);
  const legR = mesh(new THREE.BoxGeometry(0.22, 0.62, 0.24), dark, 0.16, 0.34, 0);
  body.add(legL, legR);
  const cloakBack = mesh(new THREE.ConeGeometry(0.62, 1.45, 6, 1, true), cloak, 0, 0.92, -0.12);
  cloakBack.rotation.x = -0.12;
  body.add(cloakBack);

  // Torso, testa, capelli, braccia.
  const torso = mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.85, 7), cloth, 0, 1.1, 0);
  body.add(torso);
  const head = mesh(new THREE.IcosahedronGeometry(0.27, 1), skin, 0, 1.72, 0);
  body.add(head);
  const hair = mesh(new THREE.SphereGeometry(0.285, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.58), dark, 0, 1.78, -0.02);
  body.add(hair);
  if (hero.id === 'valjean') {
    const collar = mesh(new THREE.BoxGeometry(0.6, 0.14, 0.44), cloak, 0, 1.5, 0);
    body.add(collar);
  } else if (hero.id === 'cosette') {
    const ribbon = mesh(new THREE.BoxGeometry(0.42, 0.1, 0.1), flatMat(0xe3b45c), 0, 1.86, 0.2);
    body.add(ribbon);
    const bonnet = mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.14, 10), cloth, 0, 1.96, 0);
    body.add(bonnet);
  } else if (hero.id === 'marius') {
    const hat = mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.26, 8), dark, 0, 2.0, 0);
    body.add(hat);
    const brim = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 8), dark, 0, 1.9, 0);
    body.add(brim);
  } else {
    const cockade = mesh(new THREE.SphereGeometry(0.07, 6, 5), flatMat(0xb83a34), 0.18, 1.95, 0.15);
    body.add(cockade);
  }

  const armL = new THREE.Group();
  armL.position.set(-0.42, 1.4, 0);
  const armLFill = mesh(new THREE.BoxGeometry(0.16, 0.64, 0.18), cloth, 0, -0.3, 0);
  armL.add(armLFill);
  body.add(armL);
  const armR = new THREE.Group();
  armR.position.set(0.42, 1.4, 0);
  const armRFill = mesh(new THREE.BoxGeometry(0.16, 0.64, 0.18), cloth, 0, -0.3, 0);
  armR.add(armRFill);
  body.add(armR);

  // Arma / simbolo del personaggio.
  if (hero.id === 'valjean') {
    const staff = mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.3, 6), flatMat(0xb28a3e, { metalness: 0.5, roughness: 0.4 }), 0.1, -0.6, 0.08);
    staff.rotation.x = Math.PI / 2;
    armR.add(staff);
    for (const dx of [-0.16, 0, 0.16]) {
      const candle = mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.26, 6), flatMat(0xf4e6c8), 0.1 + dx, -0.58, 0.7);
      armR.add(candle);
      const flame = mesh(new THREE.SphereGeometry(0.055, 6, 5), glow.clone(), 0.1 + dx, -0.42, 0.7);
      flame.name = 'hero-glow';
      armR.add(flame);
    }
  } else if (hero.id === 'cosette') {
    const spool = mesh(new THREE.TorusGeometry(0.17, 0.05, 6, 12), glow.clone(), 0, -0.58, 0.18);
    spool.name = 'hero-glow';
    armR.add(spool);
  } else if (hero.id === 'marius') {
    const plume = mesh(new THREE.ConeGeometry(0.1, 0.85, 5), glow.clone(), 0.08, -0.3, 0.26);
    plume.rotation.x = 0.6;
    plume.name = 'hero-glow';
    armR.add(plume);
  } else {
    const pole = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 5), flatMat(0x6a4a32), 0, -0.5, 0.1);
    armR.add(pole);
    const flagMat = flatMat(hero.color, { emissive: hero.color, emissiveIntensity: 0.25 });
    flagMat.side = THREE.DoubleSide;
    const flag = mesh(new THREE.PlaneGeometry(0.62, 0.4), flagMat, 0.32, -0.05, 0.1);
    flag.name = 'hero-glow';
    armR.add(flag);
  }

  let flashTime = 0;
  let walk = 0;
  let aspectColor = hero.color;

  return {
    group,
    update(dt, moving, time) {
      const speed = moving ? 9 : 2.2;
      walk += dt * speed;
      const bob = moving ? Math.abs(Math.sin(walk)) * 0.09 : Math.sin(time * 2.1) * 0.025;
      body.position.y = bob;
      legL.rotation.x = moving ? Math.sin(walk) * 0.7 : 0;
      legR.rotation.x = moving ? -Math.sin(walk) * 0.7 : 0;
      armL.rotation.x = moving ? -Math.sin(walk) * 0.5 : Math.sin(time * 1.8) * 0.08;
      armR.rotation.x = -0.35 + (moving ? Math.sin(walk) * 0.25 : Math.sin(time * 1.5) * 0.05);
      cloakBack.rotation.z = Math.sin(time * 2 + walk * 0.4) * (moving ? 0.14 : 0.05);
      if (flashTime > 0) {
        flashTime = Math.max(0, flashTime - dt);
        body.scale.setScalar(1 + flashTime * 0.18);
      } else {
        body.scale.setScalar(1);
      }
    },
    setAspect(aspect) {
      aspectColor = ASPECTS[aspect].color;
      const disc = group.children[0] as THREE.Mesh | undefined;
      if (disc instanceof THREE.Mesh && disc.material instanceof THREE.MeshBasicMaterial) disc.material.color.setHex(aspectColor);
      armR.traverse((child) => {
        if (child.name === 'hero-glow' && child instanceof THREE.Mesh) {
          const mat = child.material as THREE.MeshStandardMaterial;
          mat.color.setHex(aspectColor);
          mat.emissive.setHex(aspectColor);
        }
      });
    },
    flash() {
      flashTime = 0.22;
    },
  };
}

/* ------------------------------------------------------------ demons & bosses */

export interface DemonModel {
  group: THREE.Group;
  body: THREE.Group;
  update(dt: number, time: number, moving: boolean): void;
  setSigil(active: boolean, color: number): void;
  flash(): void;
  setOpacity(ratio: number): void;
  disposeHint: number;
}

export function createDemonModel(variant: DemonVariantDef): DemonModel {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const dark = flatMat(variant.color, { roughness: 0.95 });
  const darker = flatMat(0x0a0812, { roughness: 1 });
  const accent = variant.aspect === 'flamme' ? 0xffb347 : variant.aspect === 'verite' ? 0x8fd0ff : 0xff8fa3;
  const eyeMat = flatMat(accent, { emissive: accent, emissiveIntensity: 1.8 });

  if (variant.archetype === 'chaser') {
    const torso = mesh(new THREE.SphereGeometry(0.46, 7, 5), dark, 0, 0.62, 0);
    torso.scale.set(1, 1.15, 0.9);
    body.add(torso);
    body.add(mesh(new THREE.ConeGeometry(0.32, 0.7, 5), darker, 0, 1.1, -0.04));
    for (const sx of [-0.16, 0.16]) {
      body.add(mesh(new THREE.SphereGeometry(0.07, 6, 5), eyeMat, sx, 0.72, 0.4));
      const horn = mesh(new THREE.ConeGeometry(0.07, 0.34, 4), darker, sx * 1.9, 1.25, 0);
      horn.rotation.z = sx > 0 ? -0.45 : 0.45;
      body.add(horn);
    }
    for (const sx of [-0.42, 0.42]) {
      const claw = mesh(new THREE.ConeGeometry(0.09, 0.5, 4), dark, sx, 0.45, 0.22);
      claw.rotation.z = sx > 0 ? -1.1 : 1.1;
      body.add(claw);
    }
  } else if (variant.archetype === 'flyer') {
    const torso = mesh(new THREE.SphereGeometry(0.34, 7, 5), dark, 0, 1.1, 0);
    torso.scale.set(0.9, 1.1, 1.2);
    body.add(torso);
    const beak = mesh(new THREE.ConeGeometry(0.1, 0.5, 4), darker, 0, 1.1, 0.52);
    beak.rotation.x = Math.PI / 2;
    body.add(beak);
    for (const sx of [-0.13, 0.13]) body.add(mesh(new THREE.SphereGeometry(0.055, 6, 5), eyeMat, sx, 1.2, 0.3));
    const wingL = mesh(new THREE.BoxGeometry(0.8, 0.05, 0.42), darker, -0.55, 1.2, 0);
    const wingR = mesh(new THREE.BoxGeometry(0.8, 0.05, 0.42), darker, 0.55, 1.2, 0);
    wingL.name = 'wingL';
    wingR.name = 'wingR';
    body.add(wingL, wingR);
  } else if (variant.archetype === 'ranged') {
    const robe = mesh(new THREE.ConeGeometry(0.5, 1.35, 7, 1, true), dark, 0, 0.78, 0);
    body.add(robe);
    const hood = mesh(new THREE.ConeGeometry(0.38, 0.55, 7), darker, 0, 1.48, 0);
    body.add(hood);
    for (const sx of [-0.11, 0.11]) body.add(mesh(new THREE.SphereGeometry(0.055, 5, 4), eyeMat, sx, 1.36, 0.24));
    const orb = mesh(new THREE.SphereGeometry(0.14, 7, 6), flatMat(accent, { emissive: accent, emissiveIntensity: 1.6 }), 0.38, 1.1, 0.32);
    orb.name = 'orb';
    body.add(orb);
  } else {
    // brute
    const torso = mesh(new THREE.BoxGeometry(1.05, 0.95, 0.78), dark, 0, 0.92, 0);
    body.add(torso);
    body.add(mesh(new THREE.BoxGeometry(1.35, 0.28, 0.88), darker, 0, 1.42, 0));
    body.add(mesh(new THREE.IcosahedronGeometry(0.32, 0), flatMat(0x8c8578), 0, 1.62, 0.12));
    for (const sx of [-0.2, 0.2]) body.add(mesh(new THREE.SphereGeometry(0.055, 5, 4), eyeMat, sx, 1.66, 0.38));
    for (const sx of [-0.78, 0.78]) {
      const arm = mesh(new THREE.BoxGeometry(0.3, 0.95, 0.34), dark, sx, 0.88, 0.05);
      body.add(arm);
      const chain = mesh(new THREE.TorusGeometry(0.2, 0.05, 5, 8), flatMat(0x5c5a66, { metalness: 0.4 }), sx * 1.05, 0.35, 0.25);
      body.add(chain);
    }
  }

  group.scale.setScalar(variant.scale);
  const disc = mesh(new THREE.CircleGeometry(0.55, 18), basicMat(0x05030a, 0.45));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.03;
  group.add(disc);

  let flashTime = 0;
  let sigilMesh: THREE.Mesh | null = null;
  let walk = 0;
  let baseScale = variant.scale;

  return {
    group,
    body,
    disposeHint: 0,
    update(dt, time, moving) {
      walk += dt * (moving ? 7 : 2);
      if (variant.archetype === 'flyer') {
        body.position.y = 0.35 + Math.sin(time * 4 + walk) * 0.12;
        const wingL = body.getObjectByName('wingL');
        const wingR = body.getObjectByName('wingR');
        const flap = Math.sin(time * 12) * 0.65;
        if (wingL) wingL.rotation.z = flap;
        if (wingR) wingR.rotation.z = -flap;
      } else {
        body.position.y = moving ? Math.abs(Math.sin(walk)) * 0.08 : Math.sin(time * 2 + walk) * 0.03;
      }
      if (flashTime > 0) {
        flashTime = Math.max(0, flashTime - dt);
        body.scale.setScalar(1 + flashTime * 0.4);
      } else {
        body.scale.setScalar(1);
      }
      if (sigilMesh) {
        sigilMesh.rotation.z += dt * 1.6;
        sigilMesh.position.y = 1.35 + Math.sin(time * 2.4) * 0.05;
      }
    },
    setSigil(active, color) {
      if (active && !sigilMesh) {
        sigilMesh = mesh(new THREE.TorusGeometry(0.62, 0.045, 4, 7), basicMat(color, 0.9, true), 0, 1.35, 0);
        sigilMesh.rotation.x = Math.PI / 2;
        body.add(sigilMesh);
      }
      if (sigilMesh) {
        sigilMesh.visible = active;
        (sigilMesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      }
    },
    flash() {
      flashTime = 0.18;
    },
    setOpacity(ratio) {
      const opacity = Math.max(0.12, ratio);
      group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const mat = child.material as THREE.MeshStandardMaterial;
          if (mat && 'opacity' in mat) {
            mat.transparent = opacity < 1;
            mat.opacity = opacity;
          }
        }
      });
    },
    setScale(scale: number) {
      baseScale = scale;
      group.scale.setScalar(baseScale);
    },
  } as DemonModel & { setScale(scale: number): void };
}

export function createBossModel(boss: BossDef): DemonModel {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const dark = flatMat(boss.color, { roughness: 0.92 });
  const darker = flatMat(0x09070f, { roughness: 1 });
  const accent = ASPECTS[boss.weakness].color;
  const eyeMat = flatMat(accent, { emissive: accent, emissiveIntensity: 2.2 });

  // Trono d'ombra: masse, corna, maschera e corona di spine.
  const lower = mesh(new THREE.ConeGeometry(1.35, 1.9, 8, 1), darker, 0, 0.95, 0);
  body.add(lower);
  const torso = mesh(new THREE.IcosahedronGeometry(0.95, 1), dark, 0, 2.0, 0);
  torso.scale.set(1.05, 1.1, 0.85);
  body.add(torso);
  const shoulders = mesh(new THREE.BoxGeometry(2.25, 0.45, 1.05), darker, 0, 2.55, 0);
  body.add(shoulders);
  const head = mesh(new THREE.IcosahedronGeometry(0.46, 0), flatMat(0xc9c0ae), 0, 2.95, 0.14);
  body.add(head);
  for (const sx of [-0.16, 0.16]) body.add(mesh(new THREE.SphereGeometry(0.075, 6, 5), eyeMat, sx, 2.98, 0.54));
  for (let i = 0; i < 5; i += 1) {
    const spike = mesh(new THREE.ConeGeometry(0.1, 0.55 + (i % 2) * 0.2, 4), darker, -0.48 + i * 0.24, 3.55 + (i % 2) * 0.12, 0);
    spike.rotation.z = (i - 2) * -0.12;
    body.add(spike);
  }
  for (const sx of [-1.3, 1.3]) {
    const arm = mesh(new THREE.CylinderGeometry(0.22, 0.32, 1.7, 6), dark, sx, 1.9, 0.1);
    arm.rotation.z = sx > 0 ? -0.25 : 0.25;
    body.add(arm);
    const claw = mesh(new THREE.ConeGeometry(0.3, 0.9, 5), darker, sx * 1.42, 1.05, 0.25);
    claw.rotation.z = sx > 0 ? -0.45 : 0.45;
    body.add(claw);
  }
  group.scale.setScalar(boss.scale);
  const disc = mesh(new THREE.CircleGeometry(1.5, 22), basicMat(accent, 0.18, true));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.04;
  group.add(disc);

  let flashTime = 0;
  let sigilMesh: THREE.Mesh | null = null;
  let walk = 0;
  let auraPulse: THREE.Mesh | null = null;

  return {
    group,
    body,
    disposeHint: 1,
    update(dt, time, moving) {
      walk += dt * (moving ? 3.4 : 1.6);
      body.position.y = Math.sin(time * 1.6 + walk * 0.2) * 0.07;
      if (flashTime > 0) {
        flashTime = Math.max(0, flashTime - dt);
        body.scale.setScalar(1 + flashTime * 0.12);
      } else {
        body.scale.setScalar(1);
      }
      if (sigilMesh) {
        sigilMesh.rotation.z -= dt * 0.8;
        sigilMesh.position.y = 2.5 + Math.sin(time * 2) * 0.08;
      }
      if (auraPulse) {
        const pulse = 1 + Math.sin(time * 3.2) * 0.08;
        auraPulse.scale.setScalar(pulse);
      }
    },
    setSigil(active, color) {
      if (active && !sigilMesh) {
        sigilMesh = mesh(new THREE.TorusGeometry(1.28, 0.035, 4, 9), basicMat(color, 0.55, true), 0, 2.25, 0);
        sigilMesh.rotation.x = Math.PI / 2;
        body.add(sigilMesh);
      }
      if (sigilMesh) {
        sigilMesh.visible = active;
        (sigilMesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      }
      if (active && !auraPulse) {
        auraPulse = mesh(new THREE.TorusGeometry(1.62, 0.025, 4, 28), basicMat(color, 0.26, true), 0, 0.08, 0);
        auraPulse.rotation.x = Math.PI / 2;
        group.add(auraPulse);
      }
      if (auraPulse) auraPulse.visible = active;
    },
    flash() {
      flashTime = 0.16;
    },
    setOpacity(ratio) {
      const opacity = Math.max(0.1, ratio);
      group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const mat = child.material as THREE.MeshStandardMaterial;
          if (mat && 'opacity' in mat) {
            mat.transparent = opacity < 1;
            mat.opacity = opacity;
          }
        }
      });
    },
  };
}

/* ------------------------------------------------------------ oggetti di scena */

export function createCivilianModel(index: number): { group: THREE.Group; halo: THREE.Mesh } {
  const group = new THREE.Group();
  const colors = [0x6b7a8f, 0x7a5c6b, 0x5f7a69];
  const cloth = flatMat(colors[index % colors.length] ?? 0x6b7a8f);
  const body = mesh(new THREE.CylinderGeometry(0.26, 0.42, 1.15, 6), cloth, 0, 0.95, 0);
  const head = mesh(new THREE.IcosahedronGeometry(0.24, 1), flatMat(0xe8d0b0), 0, 1.68, 0);
  const hair = mesh(new THREE.SphereGeometry(0.255, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.55), flatMat(0x2a1e1a), 0, 1.74, -0.02);
  const halo = glowDisc(0xf2c879, 0.62, 0.28);
  halo.position.y = 0.04;
  group.add(body, head, hair, halo);
  return { group, halo };
}

export function createLetterPickup(): THREE.Group {
  const group = new THREE.Group();
  const paper = mesh(new THREE.BoxGeometry(0.46, 0.06, 0.3), flatMat(0xf4e6c8, { emissive: 0xf2c879, emissiveIntensity: 0.35 }), 0, 1.05, 0);
  paper.rotation.z = 0.12;
  const seal = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 8), flatMat(0xb83a34, { emissive: 0xb83a34, emissiveIntensity: 0.4 }), 0, 1.09, 0.02);
  const halo = glowDisc(0xf2c879, 0.5, 0.26);
  halo.position.y = 0.05;
  group.add(paper, seal, halo);
  group.userData.halo = halo;
  return group;
}

export function createAspectSource(aspect: AspectId, withLight = true): THREE.Group {
  const def = ASPECTS[aspect];
  const group = new THREE.Group();
  const stone = flatMat(0x2c2830);
  const gold = flatMat(0xb28a3e, { metalness: 0.45, roughness: 0.42 });
  const glowMat = flatMat(def.color, { emissive: def.color, emissiveIntensity: 1.7 });
  group.add(mesh(new THREE.CylinderGeometry(0.62, 0.78, 0.3, 8), stone, 0, 0.15, 0));
  if (aspect === 'flamme') {
    group.add(mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.22, 8), gold, 0, 0.4, 0));
    for (const [dx, dz, h] of [
      [0, 0, 1.15],
      [-0.24, 0.12, 0.8],
      [0.22, -0.12, 0.92],
    ] as const) {
      group.add(mesh(new THREE.CylinderGeometry(0.075, 0.09, h, 7), flatMat(0xf4e6c8), dx, 0.5 + h / 2, dz));
      const flame = mesh(new THREE.ConeGeometry(0.1, 0.34, 6), glowMat, dx, 0.62 + h, dz);
      flame.name = 'flame';
      group.add(flame);
      if (withLight) {
        const light = new THREE.PointLight(def.color, 8, 7, 2);
        light.position.set(dx, 1.5, dz);
        group.add(light);
      }
    }
  } else if (aspect === 'verite') {
    const frame = mesh(new THREE.TorusGeometry(0.66, 0.08, 6, 12, Math.PI), gold, 0, 1.25, 0);
    frame.rotation.z = 0;
    group.add(frame);
    for (const x of [-0.66, 0.66]) group.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.3, 6), stone, x, 0.7, 0));
    const glass = mesh(new THREE.CircleGeometry(0.58, 10), basicMat(def.color, 0.55, true), 0, 1.2, 0);
    glass.name = 'glass';
    group.add(glass);
    if (withLight) {
      const light = new THREE.PointLight(def.color, 9, 7, 2);
      light.position.set(0, 1.4, 0.6);
      group.add(light);
    }
  } else {
    group.add(mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.5, 8), gold, 0, 0.55, 0));
    const bowl = mesh(new THREE.TorusGeometry(0.3, 0.07, 6, 12), gold, 0, 0.9, 0);
    bowl.rotation.x = Math.PI / 2;
    group.add(bowl);
    const smoke = mesh(new THREE.SphereGeometry(0.26, 7, 5), basicMat(def.color, 0.32, true), 0, 1.16, 0);
    smoke.name = 'glass';
    group.add(smoke);
    if (withLight) {
      const light = new THREE.PointLight(def.color, 8, 7, 2);
      light.position.set(0, 1.3, 0);
      group.add(light);
    }
  }
  const ring = mesh(new THREE.RingGeometry(1.55, 1.72, 28), basicMat(def.color, 0.28, true));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  group.add(ring);
  return group;
}
