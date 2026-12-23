import * as THREE from 'three';
import {
  makeBackdropTexture,
  makeBlobShadowTexture,
  makeBrushedRoughness,
  makeIceTexture,
  makePlateTexture,
  makeSnowBump,
  makeWoodTextures,
} from './textures';

/** Builds a PMREM studio environment with round HDR softboxes (no HDR files). */
export function createEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x070d18);

  const softbox = (
    rgb: [number, number, number],
    pos: [number, number, number],
    radius: number,
    scale: [number, number, number] = [1, 1, 1],
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.scale.set(scale[0], scale[1], scale[2]);
    envScene.add(mesh);
  };
  // Warm key softbox (upper right front), cool rim softbox (upper left back),
  // low warm bounce, soft blue ceiling and a broad front fill for the brass
  // nameplate / glass highlights.
  softbox([4.8, 3.6, 2.4], [5.5, 6.6, 4.6], 1.7);
  softbox([1.1, 2.2, 4.8], [-6.0, 4.4, -3.4], 1.9);
  softbox([1.5, 0.85, 0.4], [3.4, -2.2, 3.2], 1.4);
  softbox([0.16, 0.26, 0.55], [0, 9, 0], 3.6, [1.6, 0.3, 1.6]);
  softbox([2.4, 1.9, 1.35], [3.2, 4.2, 11.0], 2.2);

  const renderTarget = pmrem.fromScene(envScene, 0.09);
  envScene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) mat?.dispose();
    }
  });
  pmrem.dispose();
  return renderTarget.texture;
}

export interface Materials {
  woodBase: THREE.MeshPhysicalMaterial;
  tableWood: THREE.MeshPhysicalMaterial;
  brass: THREE.MeshPhysicalMaterial;
  brassDark: THREE.MeshPhysicalMaterial;
  glass: THREE.MeshPhysicalMaterial;
  snow: THREE.MeshPhysicalMaterial;
  painted: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  windows: THREE.MeshStandardMaterial;
  clockFace: THREE.MeshStandardMaterial;
  bulbs: THREE.MeshStandardMaterial;
  ice: THREE.MeshPhysicalMaterial;
  brassPlate: THREE.MeshStandardMaterial;
  cloud: THREE.MeshStandardMaterial;
  smoke: THREE.MeshBasicMaterial;
  plateLabel: THREE.MeshStandardMaterial;
  backdrop: THREE.MeshBasicMaterial;
  blobShadow: THREE.MeshBasicMaterial;
  bokeh: { warm: THREE.MeshBasicMaterial; amber: THREE.MeshBasicMaterial; cool: THREE.MeshBasicMaterial; rose: THREE.MeshBasicMaterial };
  dispose: () => void;
}

export function createMaterials(): Materials {
  const walnut = makeWoodTextures(11, false);
  const ebony = makeWoodTextures(29, true);
  const brushed = makeBrushedRoughness(21);
  const snowBump = makeSnowBump(77);
  const plateTex = makePlateTexture();
  const iceTex = makeIceTexture(41);
  const backdropTex = makeBackdropTexture();
  const blobTex = makeBlobShadowTexture();

  const woodBase = new THREE.MeshPhysicalMaterial({
    map: walnut.map,
    roughnessMap: walnut.roughnessMap,
    bumpMap: walnut.bumpMap,
    bumpScale: 0.018,
    roughness: 0.44,
    metalness: 0,
    clearcoat: 0.42,
    clearcoatRoughness: 0.26,
    envMapIntensity: 0.9,
  });

  const tableWood = new THREE.MeshPhysicalMaterial({
    map: ebony.map,
    roughnessMap: ebony.roughnessMap,
    bumpMap: ebony.bumpMap,
    bumpScale: 0.012,
    color: 0xa89a8f,
    roughness: 0.5,
    metalness: 0.04,
    clearcoat: 0.36,
    clearcoatRoughness: 0.32,
    envMapIntensity: 0.75,
  });
  walnut.map.repeat.set(1.2, 1);
  walnut.roughnessMap.repeat.set(1.2, 1);
  walnut.bumpMap.repeat.set(1.2, 1);
  ebony.map.repeat.set(3.2, 3.2);
  ebony.roughnessMap.repeat.set(3.2, 3.2);
  ebony.bumpMap.repeat.set(3.2, 3.2);

  const brass = new THREE.MeshPhysicalMaterial({
    color: 0xc9a14f,
    metalness: 1,
    roughness: 0.27,
    roughnessMap: brushed,
    envMapIntensity: 1.25,
    clearcoat: 0.15,
    clearcoatRoughness: 0.2,
  });
  brushed.repeat.set(1.4, 1);

  const brassDark = new THREE.MeshPhysicalMaterial({
    color: 0x8a6a32,
    metalness: 1,
    roughness: 0.44,
    envMapIntensity: 1,
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.021,
    transmission: 1,
    thickness: 0.28,
    ior: 1.46,
    attenuationColor: new THREE.Color(0xc2e2ff),
    attenuationDistance: 8.5,
    clearcoat: 0.8,
    clearcoatRoughness: 0.045,
    envMapIntensity: 1.0,
    specularIntensity: 0.95,
    transparent: false,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  const snow = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0,
    clearcoat: 0.22,
    clearcoatRoughness: 0.55,
    sheen: 0.38,
    sheenColor: new THREE.Color(0xbfd6f0),
    sheenRoughness: 0.75,
    envMapIntensity: 0.6,
  });

  const painted = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.68,
    metalness: 0.02,
    envMapIntensity: 0.8,
  });

  const metal = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.82,
    envMapIntensity: 1.1,
  });

  const windows = new THREE.MeshStandardMaterial({
    color: 0x3a220d,
    emissive: new THREE.Color(0xffb45c),
    emissiveIntensity: 3.4,
    roughness: 0.45,
    metalness: 0,
  });

  const clockFace = new THREE.MeshStandardMaterial({
    color: 0xf4e2b8,
    emissive: new THREE.Color(0xffe1a0),
    emissiveIntensity: 1.8,
    roughness: 0.5,
    metalness: 0,
  });

  const bulbs = new THREE.MeshStandardMaterial({
    color: 0xfff0cf,
    emissive: new THREE.Color(0xffc16a),
    emissiveIntensity: 4.6,
    roughness: 0.35,
    metalness: 0,
  });

  const ice = new THREE.MeshPhysicalMaterial({
    map: iceTex.map,
    bumpMap: iceTex.bumpMap,
    bumpScale: 0.03,
    color: 0xc9ecff,
    roughness: 0.09,
    metalness: 0.04,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.93,
    envMapIntensity: 1.45,
    ior: 1.31,
  });

  const cloud = new THREE.MeshStandardMaterial({
    color: 0x556a8f,
    emissive: new THREE.Color(0x9fc6ff),
    emissiveIntensity: 0.07,
    roughness: 1,
    metalness: 0,
  });

  const smoke = new THREE.MeshBasicMaterial({
    color: 0xe6eefb,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  const brassPlate = new THREE.MeshStandardMaterial({
    color: 0xd9b161,
    metalness: 0.72,
    roughness: 0.4,
    roughnessMap: brushed,
    envMapIntensity: 1.15,
  });

  const plateLabel = new THREE.MeshStandardMaterial({
    map: plateTex,
    roughness: 0.42,
    metalness: 0.55,
    envMapIntensity: 0.95,
  });

  const backdrop = new THREE.MeshBasicMaterial({
    map: backdropTex,
    depthWrite: false,
    fog: false,
  });

  const blobShadow = new THREE.MeshBasicMaterial({
    map: blobTex,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    toneMapped: false,
  });

  const bokehColor = (hex: number, boost: number) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hex).multiplyScalar(boost),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    return mat;
  };
  const bokeh = {
    warm: bokehColor(0xffc27a, 1.5),
    amber: bokehColor(0xff9655, 1.3),
    cool: bokehColor(0x8fc4ff, 1.4),
    rose: bokehColor(0xff9ab8, 1.2),
  };

  const mats = [
    woodBase,
    tableWood,
    brass,
    brassDark,
    glass,
    snow,
    painted,
    metal,
    windows,
    clockFace,
    bulbs,
    ice,
    cloud,
    smoke,
    brassPlate,
    plateLabel,
    backdrop,
    blobShadow,
    bokeh.warm,
    bokeh.amber,
    bokeh.cool,
    bokeh.rose,
  ];
  const textures = [
    walnut.map,
    walnut.roughnessMap,
    walnut.bumpMap,
    ebony.map,
    ebony.roughnessMap,
    ebony.bumpMap,
    brushed,
    snowBump,
    plateTex,
    iceTex.map,
    iceTex.bumpMap,
    backdropTex,
    blobTex,
  ];
  return {
    woodBase,
    tableWood,
    brass,
    brassDark,
    glass,
    snow,
    painted,
    metal,
    windows,
    clockFace,
    bulbs,
    ice,
    cloud,
    smoke,
    brassPlate,
    plateLabel,
    backdrop,
    blobShadow,
    bokeh,
    dispose: () => {
      for (const m of mats) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
