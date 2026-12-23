import * as THREE from 'three';
import type { Materials } from './materials';
import type { QualityProfile } from '../core/quality';
import { GLOBE_CENTER, GLASS_RADIUS, SHOWPIECE_BASE_TOP } from './constants';
import { latheGeometry, roundedBox, type ProfilePoint } from './geometry';
import { makeRng } from '../core/rng';

/** The snow globe body: turned walnut base, brass collar + curved nameplate, glass sphere. */
export interface Showpiece {
  group: THREE.Group;
  glass: THREE.Mesh;
  base: THREE.Mesh;
}

export function createShowpiece(mats: Materials): Showpiece {
  const group = new THREE.Group();
  group.name = 'sfera-di-neve';

  // --- Wooden pedestal: lathe with filleted profile corners (bevel).
  const pedestalProfile: ProfilePoint[] = [
    [0, 0],
    [1.3, 0],
    [1.39, 0.055],
    [1.39, 0.115],
    [1.29, 0.19],
    [1.15, 0.275],
    [1.17, 0.4],
    [1.205, 0.54],
    [1.13, 0.7],
    [1.075, 0.82],
    [1.085, 0.9],
    [1.0, 0.965],
    [0.86, SHOWPIECE_BASE_TOP],
    [0, SHOWPIECE_BASE_TOP],
  ];
  const baseGeo = latheGeometry(pedestalProfile, 96, 0.05, 5);
  const base = new THREE.Mesh(baseGeo, mats.woodBase);
  base.name = 'base-in-legno-tornito';
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Brass inlay line around the foot.
  const footRing = new THREE.Mesh(new THREE.TorusGeometry(1.33, 0.014, 8, 96), mats.brass);
  footRing.rotation.x = Math.PI / 2;
  footRing.position.y = 0.145;
  footRing.castShadow = true;
  group.add(footRing);

  // --- Brass collar wrapping the glass where it enters the pedestal.
  const collar = new THREE.Group();
  collar.name = 'collare-in-ottone';
  const lowerRing = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.066, 14, 96), mats.brass);
  lowerRing.rotation.x = Math.PI / 2;
  lowerRing.position.y = 1.0;
  lowerRing.castShadow = true;
  lowerRing.receiveShadow = true;
  collar.add(lowerRing);

  const upperRing = new THREE.Mesh(new THREE.TorusGeometry(0.952, 0.042, 12, 96), mats.brass);
  upperRing.rotation.x = Math.PI / 2;
  upperRing.position.y = 1.062;
  upperRing.castShadow = true;
  collar.add(upperRing);

  // Beaded rivets around the collar (shared rounded sphere geometry).
  const beadGeo = new THREE.SphereGeometry(0.024, 10, 8);
  const beads = new THREE.InstancedMesh(beadGeo, mats.brassDark, 36);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const r = 0.952;
    m4.makeTranslation(Math.cos(a) * r, 1.005, Math.sin(a) * r);
    beads.setMatrixAt(i, m4);
  }
  beads.castShadow = false;
  collar.add(beads);
  group.add(collar);

  // --- Curved brass nameplate on the front of the wooden base.
  const plateArc = 0.86;
  const plateBack = new THREE.Mesh(
    new THREE.CylinderGeometry(1.222, 1.222, 0.33, 64, 1, true, -plateArc / 2, plateArc),
    mats.brassPlate,
  );
  plateBack.name = 'targhetta-ottone';
  plateBack.position.y = 0.545;
  plateBack.castShadow = true;
  group.add(plateBack);

  const plateLabel = new THREE.Mesh(
    new THREE.CylinderGeometry(1.228, 1.228, 0.25, 64, 1, true, -plateArc * 0.44, plateArc * 0.88),
    mats.plateLabel,
  );
  plateLabel.name = 'incisione-targhetta';
  plateLabel.position.y = 0.55;
  plateLabel.renderOrder = 2;
  group.add(plateLabel);

  // Tiny beveled rivets fixing the plate.
  for (const side of [-1, 1]) {
    for (const dy of [-0.125, 0.125]) {
      const a = side * plateArc * 0.4;
      const rivet = new THREE.Mesh(
        roundedBox(0.028, 0.028, 0.02, 0.008, 2),
        mats.brassDark,
      );
      rivet.position.set(Math.sin(a) * 1.232, 0.55 + dy, Math.cos(a) * 1.232);
      rivet.rotation.y = a;
      rivet.castShadow = false;
      group.add(rivet);
    }
  }

  // --- Glass globe: physical transmission material (IOR 1.46), no shadow casting
  // so the miniature world inside stays lit and crisp.
  const glassGeo = new THREE.SphereGeometry(GLASS_RADIUS, 96, 64);
  const glass = new THREE.Mesh(glassGeo, mats.glass);
  glass.name = 'vetro-sfera';
  glass.position.copy(GLOBE_CENTER);
  glass.castShadow = false;
  glass.receiveShadow = false;
  glass.renderOrder = 7;
  glass.userData.isGlass = true;
  group.add(glass);

  // Fresnel rim: only the silhouette catches light, like real glass edges.
  // (Zero opacity in the middle, so it never fogs the miniature world.)
  const rimMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xc4e2ff) },
      uIntensity: { value: 0.55 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float rim = pow(1.0 - clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0), 3.0);
        gl_FragColor = vec4(uColor, rim * uIntensity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: THREE.FrontSide,
  });
  const rim = new THREE.Mesh(new THREE.SphereGeometry(GLASS_RADIUS + 0.003, 80, 56), rimMat);
  rim.name = 'bordo-vetro';
  rim.position.copy(GLOBE_CENTER);
  rim.renderOrder = 8;
  group.add(rim);

  return { group, glass, base };
}

/** The studio set: lacquered table, painterly backdrop, soft bokeh orbs and lights. */
export interface Studio {
  group: THREE.Group;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  warmLight: THREE.PointLight;
  hemi: THREE.HemisphereLight;
  bokehGroup: THREE.Group;
  applyProfile: (profile: QualityProfile) => void;
  update: (dt: number, time: number) => void;
}

export function createStudio(mats: Materials, profile: QualityProfile): Studio {
  const group = new THREE.Group();
  group.name = 'studio';

  // Dark lacquered tabletop with a beveled edge (lathe profile with fillets).
  const tableProfile: ProfilePoint[] = [
    [0, -0.42],
    [8.5, -0.42],
    [8.78, -0.35],
    [8.9, -0.22],
    [8.9, -0.08],
    [8.8, -0.005],
    [8.62, 0.012],
    [0, 0.012],
  ];
  const table = new THREE.Mesh(latheGeometry(tableProfile, 96, 0.08, 5), mats.tableWood);
  table.name = 'tavolo';
  table.receiveShadow = true;
  table.castShadow = false;
  group.add(table);

  // Soft contact shadow blob under the base (in addition to real soft shadows).
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 3.9), mats.blobShadow);
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.018;
  blob.renderOrder = 1;
  blob.name = 'ombra-contatto';
  group.add(blob);

  // Painterly backdrop plane.
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(46, 28), mats.backdrop);
  backdrop.position.set(0, 5.2, -9.5);
  backdrop.name = 'fondale';
  group.add(backdrop);

  // Out-of-focus fairy lights floating behind the globe.
  const bokehGroup = new THREE.Group();
  bokehGroup.name = 'bokeh';
  const rng = makeRng(0xb0ce);
  const orbGeo = new THREE.SphereGeometry(1, 14, 10);
  const orbMats = [mats.bokeh.warm, mats.bokeh.amber, mats.bokeh.cool, mats.bokeh.rose];
  const orbs: Array<{ mesh: THREE.Mesh; base: THREE.Vector3; phase: number; speed: number; radius: number }> = [];
  for (let i = 0; i < 22; i++) {
    const mat = orbMats[i % orbMats.length]!;
    const mesh = new THREE.Mesh(orbGeo, mat);
    const side = rng.chance(0.5) ? 1 : -1;
    const x = side * rng.range(1.7, 5.1);
    const y = rng.range(1.0, 4.6);
    const z = rng.range(-7.6, -3.6);
    const r = rng.range(0.032, 0.078) * (z < -5.4 ? 1.35 : 1);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(r);
    mesh.renderOrder = 0;
    bokehGroup.add(mesh);
    orbs.push({
      mesh,
      base: mesh.position.clone(),
      phase: rng() * Math.PI * 2,
      speed: rng.range(0.18, 0.45),
      radius: r,
    });
  }
  group.add(bokehGroup);

  // --- Lighting rig (tuned for ACES + soft studio reflections)
  const hemi = new THREE.HemisphereLight(0xa9c6ff, 0x2a1c12, 0.36);
  group.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffdfb8, 1.95);
  keyLight.name = 'luce-chiave';
  keyLight.position.set(4.4, 7.8, 5.6);
  keyLight.target.position.set(0, 1.8, 0);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(profile.shadowSize, profile.shadowSize);
  keyLight.shadow.camera.left = -3.1;
  keyLight.shadow.camera.right = 3.1;
  keyLight.shadow.camera.top = 3.6;
  keyLight.shadow.camera.bottom = -2.2;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 22;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.035;
  keyLight.shadow.radius = profile.shadowRadius;
  keyLight.shadow.blurSamples = profile.shadowBlur;
  group.add(keyLight, keyLight.target);

  // Soft frontal bounce so the turned wood base and brass plate stay readable.
  const frontFill = new THREE.DirectionalLight(0xffe2c4, 0.34);
  frontFill.name = 'rimbalzo-frontale';
  frontFill.position.set(-3.6, 3.2, 6.5);
  frontFill.target.position.set(0, 1.0, 0);
  group.add(frontFill, frontFill.target);

  const rimLight = new THREE.DirectionalLight(0x6fa8ff, 0.62);
  rimLight.name = 'luce-rim';
  rimLight.position.set(-5.5, 4.8, -4.5);
  rimLight.target.position.set(0, 2.1, 0);
  group.add(rimLight, rimLight.target);

  const warmLight = new THREE.PointLight(0xffb264, 0.14, 2.4, 2);
  warmLight.name = 'luce-villaggio';
  warmLight.position.set(0.12, 1.66, 0.36);
  group.add(warmLight);

  // Cool fill inside the glass so the mountains and snow stay readable.
  const fillLight = new THREE.PointLight(0xbfd9ff, 0.85, 4.6, 2);
  fillLight.name = 'luce-riempimento';
  fillLight.position.set(-0.55, 2.85, 1.0);
  group.add(fillLight);

  const applyProfile = (next: QualityProfile) => {
    if (keyLight.shadow.mapSize.x !== next.shadowSize) {
      keyLight.shadow.mapSize.set(next.shadowSize, next.shadowSize);
      keyLight.shadow.map?.dispose();
      keyLight.shadow.map = null;
    }
    keyLight.shadow.radius = next.shadowRadius;
    keyLight.shadow.blurSamples = next.shadowBlur;
  };

  const update = (dt: number, time: number) => {
    for (const o of orbs) {
      o.mesh.position.x = o.base.x + Math.sin(time * o.speed + o.phase) * 0.16;
      o.mesh.position.y = o.base.y + Math.cos(time * o.speed * 0.8 + o.phase) * 0.12;
      const pulse = 0.88 + 0.12 * Math.sin(time * 0.9 + o.phase * 3);
      o.mesh.scale.setScalar(o.radius * pulse);
    }
  };

  return { group, keyLight, rimLight, warmLight, hemi, bokehGroup, applyProfile, update };
}
