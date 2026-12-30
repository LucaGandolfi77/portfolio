import * as THREE from "three";

export const WORLD_RADIUS = 84;
export const WATER_LEVEL = 0.0;

// 5 Scenic Ancient Shrine locations around the sunlit valley
// Shrines 1 & 3 feature 3-Crystal Resonance Seal micro-puzzles!
export const SHRINE_SPOTS = [
  { id: 0, name: "South Meadow Gate",   x:   0, z:  34, sealed: false },
  { id: 1, name: "Eastern Ruin Grove",  x:  34, z:   8, sealed: true  },
  { id: 2, name: "Northern Overlook",   x:  12, z: -36, sealed: false },
  { id: 3, name: "Western Moss Ridge",  x: -35, z: -12, sealed: true  },
  { id: 4, name: "Lakeside Dawn Altar", x: -26, z:  26, sealed: false }
];

function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm(x, z, octaves = 4) {
  let v = 0, amp = 0.5, freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    v += amp * (noise2(x * freq, z * freq) * 2 - 1);
    freq *= 2.05;
    amp *= 0.5;
  }
  return v;
}

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export function getHeight(x, z) {
  const r = Math.hypot(x, z);

  // 1. Central Sanctuary Island (r < 11)
  const island = 2.05 * (1 - smoothstep(7.5, 13.5, r));

  // 2. Shimmering Valley Lake moat (r = 10..23)
  const lakeRing = smoothstep(8.5, 13.5, r) * (1 - smoothstep(19.5, 25.5, r));
  let h = island - lakeRing * 2.15;

  // 3. Outer rolling meadows (r = 22..64)
  const meadowMask = smoothstep(20.0, 27.0, r);
  const hills = (fbm(x * 0.032, z * 0.032, 4) * 3.8 + 2.35) + fbm(x * 0.09, z * 0.09, 2) * 0.55;
  h += meadowMask * hills;

  // 4. Four shallow stone-bridge approaches at N/S/E/W
  const ang = Math.atan2(z, x);
  const cardinal = Math.max(Math.abs(Math.cos(ang)), Math.abs(Math.sin(ang)));
  const bridgeZone = smoothstep(0.955, 0.995, cardinal) * smoothstep(9.0, 12.0, r) * (1 - smoothstep(21.0, 25.0, r));
  h = h * (1 - bridgeZone * 0.55) + (-0.35) * (bridgeZone * 0.55);

  // 5. Flatten gentle plateaus around each of the 5 Ancient Shrines
  for (const s of SHRINE_SPOTS) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < 8.5) {
      const k = 1 - smoothstep(3.6, 8.5, d);
      h = h * (1 - k) + 2.65 * k;
    }
  }

  // 6. Northern Waterfall cliff ledge around (-15, -24)
  const wfD = Math.hypot(x - (-15), z - (-27));
  if (wfD < 9.5) {
    const wk = 1 - smoothstep(2.5, 9.5, wfD);
    h = Math.max(h, 2.2 + wk * 9.5);
  }

  // 7. Towering Outer Alpine Mountain Rim (r > 58)
  if (r > 58) {
    const rimT = smoothstep(58, 86, r);
    const ridge = Math.abs(fbm(x * 0.045, z * 0.045, 3)) * 16.0 + 11.0;
    h += rimT * rimT * ridge;
  }

  return h;
}

export function getNormal(x, z, eps = 0.35) {
  const hL = getHeight(x - eps, z);
  const hR = getHeight(x + eps, z);
  const hD = getHeight(x, z - eps);
  const hU = getHeight(x, z + eps);
  return new THREE.Vector3(hL - hR, 2 * eps, hD - hU).normalize();
}

/* ═══════════════ PROCEDURAL PBR DETAIL MAPS ═══════════════ */

export function generatePBRDetailTextures() {
  const size = 256;
  const cDiff = document.createElement("canvas");
  const cNorm = document.createElement("canvas");
  const cRough = document.createElement("canvas");
  cDiff.width = cDiff.height = size;
  cNorm.width = cNorm.height = size;
  cRough.width = cRough.height = size;

  const dCtx = cDiff.getContext("2d"), nCtx = cNorm.getContext("2d"), rCtx = cRough.getContext("2d");
  const dImg = dCtx.createImageData(size, size), nImg = nCtx.createImageData(size, size), rImg = rCtx.createImageData(size, size);

  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const n1 = Math.sin(u * 4 + Math.cos(v * 3)) * Math.cos(v * 4 - Math.sin(u * 3));
      const n2 = Math.sin(u * 11 + v * 7) * 0.45 + Math.cos(u * 17 - v * 13) * 0.25;
      const grain = ((x * 73 + y * 151) % 29) / 29 - 0.5;
      heights[y * size + x] = 0.5 + n1 * 0.22 + n2 * 0.14 + grain * 0.12;
    }
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const h = heights[idx];
      const hL = heights[y * size + ((x - 1 + size) % size)];
      const hR = heights[y * size + ((x + 1) % size)];
      const hD = heights[((y - 1 + size) % size) * size + x];
      const hU = heights[((y + 1) % size) * size + x];
      const p = idx * 4;

      const lum = Math.max(195, Math.min(255, Math.round(224 + (h - 0.5) * 58)));
      dImg.data[p] = lum; dImg.data[p + 1] = lum; dImg.data[p + 2] = Math.max(185, lum - 4); dImg.data[p + 3] = 255;

      const dx = (hL - hR) * 2.8, dy = (hD - hU) * 2.8, dz = 1.0;
      const len = Math.hypot(dx, dy, dz);
      nImg.data[p] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      nImg.data[p + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      nImg.data[p + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      nImg.data[p + 3] = 255;

      const rough = Math.max(165, Math.min(248, Math.round(205 + (0.5 - h) * 85)));
      rImg.data[p] = rough; rImg.data[p + 1] = rough; rImg.data[p + 2] = rough; rImg.data[p + 3] = 255;
    }
  }

  dCtx.putImageData(dImg, 0, 0); nCtx.putImageData(nImg, 0, 0); rCtx.putImageData(rImg, 0, 0);
  const setup = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(28, 28);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return { map: setup(cDiff, true), normalMap: setup(cNorm, false), roughnessMap: setup(cRough, false) };
}

/* ═══════════════ TERRAIN MESH BUILDER ═══════════════ */

export function createTerrain() {
  const segs = 160;
  const size = WORLD_RADIUS * 2.15;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const colSand = new THREE.Color(0xc8b482), colWetSand = new THREE.Color(0x7c7054);
  const colGrassA = new THREE.Color(0x52883e), colGrassB = new THREE.Color(0x6d9c44);
  const colPath = new THREE.Color(0x9a8662), colRock = new THREE.Color(0x686b6e), colSnow = new THREE.Color(0xdbe4f0);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) pos.setY(i, getHeight(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();

  const norm = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ny = norm.getY(i);
    const nPatch = fbm(x * 0.08, z * 0.08, 2) * 0.5 + 0.5;
    tmp.copy(colGrassA).lerp(colGrassB, nPatch);

    let nearPath = 0;
    const r = Math.hypot(x, z), ang = Math.atan2(z, x);
    const card = Math.max(Math.abs(Math.cos(ang)), Math.abs(Math.sin(ang)));
    if (r > 7 && r < 40 && card > 0.965) nearPath = Math.max(nearPath, smoothstep(0.965, 0.992, card));
    for (const s of SHRINE_SPOTS) {
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < 5.5) nearPath = Math.max(nearPath, 1 - smoothstep(2.5, 5.5, d));
    }
    if (nearPath > 0) tmp.lerp(colPath, nearPath * 0.62);

    if (y < 0.65) {
      const sandT = 1 - smoothstep(-0.3, 0.65, y);
      tmp.lerp(y < 0.05 ? colWetSand : colSand, sandT);
    }
    const rockT = 1 - smoothstep(0.68, 0.87, ny);
    if (rockT > 0.01) tmp.lerp(colRock, rockT);

    if (y > 9.5) {
      const highT = smoothstep(9.5, 16.5, y);
      tmp.lerp(colRock, highT * 0.7);
      if (y > 14.0) tmp.lerp(colSnow, smoothstep(14.0, 20.0, y) * 0.82);
    }
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const detail = generatePBRDetailTextures();
  const pbrMat = new THREE.MeshStandardMaterial({
    vertexColors: true, map: detail.map, normalMap: detail.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85), roughnessMap: detail.roughnessMap,
    roughness: 0.92, metalness: 0.02
  });
  const flatMat = new THREE.MeshLambertMaterial({ color: 0x4a8244 });
  const mesh = new THREE.Mesh(geo, pbrMat);
  mesh.receiveShadow = true;

  return {
    mesh,
    setPBR(enabled) { mesh.material = enabled ? pbrMat : flatMat; },
    setWetness(wet) {
      // Wet glossy surface sheen during Rain mode!
      pbrMat.roughness = wet ? 0.42 : 0.92;
      pbrMat.metalness = wet ? 0.14 : 0.02;
    }
  };
}

/* ═══════════════ REAL PLANAR REFLECTIVE WATER + FRESNEL + CAUSTICS + RAIN RIPPLES ═══════════════ */

export function createWater(renderer) {
  const geo = new THREE.PlaneGeometry(66, 66, 110, 110);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const depths = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    depths[i] = Math.max(0.0, WATER_LEVEL - getHeight(pos.getX(i), pos.getZ(i)));
  }
  geo.setAttribute("aDepth", new THREE.BufferAttribute(depths, 1));

  // Half-resolution planar reflection render target + mirrored camera
  const rtReflect = new THREE.WebGLRenderTarget(512, 512, {
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat
  });
  const reflectCam = new THREE.PerspectiveCamera();
  const reflectMatrix = new THREE.Matrix4();
  const biasMat = new THREE.Matrix4().set(
    0.5, 0, 0, 0.5,
    0, 0.5, 0, 0.5,
    0, 0, 0.5, 0.5,
    0, 0, 0, 1
  );

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.65, 0.32, -0.68).normalize() },
    uSunColor: { value: new THREE.Color(0xffe0a0) },
    uSkyColor: { value: new THREE.Color(0x6ea8e5) },
    uHorizonColor: { value: new THREE.Color(0xf6c588) },
    uFogColor: { value: new THREE.Color(0xdcb890) },
    uFogDensity: { value: 0.0082 },
    uPlayerPos: { value: new THREE.Vector3(0, 0, 30) },
    uPlayerRipple: { value: 0.0 },
    uRain: { value: 0.0 },
    tReflection: { value: rtReflect.texture },
    uReflectMatrix: { value: reflectMatrix },
    uUsePlanar: { value: 1.0 }
  };

  const shaderMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float aDepth;
      uniform float uTime;
      uniform mat4 uReflectMatrix;
      varying vec3 vWorldPos;
      varying float vDepth;
      varying vec4 vReflectUv;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 0.55 + uTime * 1.45) * cos(p.z * 0.48 + uTime * 1.15);
        float w2 = sin((p.x + p.z) * 0.95 - uTime * 2.1) * 0.45;
        float shoreDamp = smoothstep(0.0, 0.5, aDepth);
        p.y += (w1 + w2) * 0.045 * shoreDamp;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vDepth = aDepth;
        vReflectUv = uReflectMatrix * wp;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uPlayerPos;
      uniform float uPlayerRipple;
      uniform float uRain;
      uniform sampler2D tReflection;
      uniform float uUsePlanar;

      varying vec3 vWorldPos;
      varying float vDepth;
      varying vec4 vReflectUv;

      void main() {
        vec2 p = vWorldPos.xz;
        float nx = cos(p.x * 1.2 + uTime * 1.7) * 0.14
                 + cos((p.x - p.y) * 2.3 - uTime * 2.5) * 0.08
                 + sin(p.x * 4.5 + p.y * 2.1 + uTime * 3.1) * 0.04;
        float nz = sin(p.y * 1.15 + uTime * 1.5) * 0.14
                 + sin((p.x + p.y) * 2.1 + uTime * 2.3) * 0.08
                 + cos(p.y * 4.2 - p.x * 2.4 - uTime * 2.9) * 0.04;

        // Rain drop concentric micro-ripples on water surface
        if (uRain > 0.05) {
          vec2 cell = fract(p * 0.65) - 0.5;
          float dCell = length(cell);
          float rDrop = sin(dCell * 26.0 - uTime * 12.0) * exp(-dCell * 5.0) * uRain;
          nx += cell.x * rDrop * 0.45;
          nz += cell.y * rDrop * 0.45;
        }

        // Interactive expanding ripple rings around player when wading
        float pd = length(p - uPlayerPos.xz);
        float pRing = sin(pd * 5.2 - uTime * 9.0) * exp(-pd * 0.45) * uPlayerRipple;
        vec2 pDir = normalize(p - uPlayerPos.xz + vec2(0.0001));
        nx += pDir.x * pRing * 0.38;
        nz += pDir.y * pRing * 0.38;

        vec3 N = normalize(vec3(nx, 1.0, nz));
        vec3 V = normalize(cameraPosition - vWorldPos);

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        fresnel = clamp(0.16 + fresnel * 0.84, 0.0, 1.0);

        vec3 shallowCol = vec3(0.15, 0.56, 0.58);
        vec3 deepCol    = vec3(0.04, 0.16, 0.30);
        vec3 waterBody  = mix(shallowCol, deepCol, smoothstep(0.08, 1.75, vDepth));

        // Animated underwater caustics
        float c1 = sin(p.x * 2.8 + uTime * 2.0 + sin(p.y * 2.2 - uTime * 1.4));
        float c2 = cos(p.y * 3.1 - uTime * 1.8 + cos(p.x * 2.4 + uTime * 1.6));
        float caustic = pow(clamp((c1 * c2) * 0.5 + 0.5, 0.0, 1.0), 4.0);
        waterBody += uSunColor * caustic * (1.0 - smoothstep(0.15, 1.35, vDepth)) * (0.34 - uRain * 0.18);

        // REAL PLANAR REFLECTION sampled from inverted camera + wave distortion
        vec3 R = reflect(-V, N);
        vec3 fallbackSky = mix(uHorizonColor, uSkyColor, smoothstep(-0.05, 0.52, R.y));
        vec3 reflCol = fallbackSky;
        if (uUsePlanar > 0.5 && vReflectUv.w > 0.01) {
          vec2 ruv = vReflectUv.xy / vReflectUv.w;
          ruv += vec2(nx, nz) * 0.095;
          ruv = clamp(ruv, vec2(0.005), vec2(0.995));
          vec3 planarSample = texture2D(tReflection, ruv).rgb;
          reflCol = mix(fallbackSky, planarSample, 0.82);
        }

        // Golden Sun Specular Sparkles
        vec3 H = normalize(uSunDir + V);
        float specSharp = pow(max(dot(N, H), 0.0), 160.0) * (2.3 - uRain * 1.1);
        float specBroad = pow(max(dot(N, H), 0.0), 22.0) * 0.30;
        vec3 spec = uSunColor * (specSharp + specBroad);

        // Animated Shoreline Foam + Waterfall plunge foam around (-14, -21)
        float foamNoise = sin(p.x * 3.8 + uTime * 2.2) * cos(p.y * 3.6 - uTime * 1.9);
        float shoreFoam = smoothstep(0.42, 0.04, vDepth + foamNoise * 0.08);
        float wfFoam = exp(-length(p - vec2(-14.2, -21.2)) * 0.42) * 0.95;
        float rippleFoam = smoothstep(0.22, 0.65, abs(pRing)) * 0.75;
        float foam = clamp(shoreFoam * 0.85 + rippleFoam + wfFoam, 0.0, 1.0);

        vec3 col = mix(waterBody, reflCol, fresnel) + spec;
        col = mix(col, vec3(0.95, 0.97, 0.99), foam);

        float dist = length(cameraPosition - vWorldPos);
        float fogF = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));

        float alpha = clamp(smoothstep(0.0, 0.22, vDepth) * 0.92 + foam * 0.55 + fresnel * 0.25, 0.14, 0.97);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });

  const basicMat = new THREE.MeshBasicMaterial({ color: 0x2a6fb8, transparent: true, opacity: 0.72 });
  const mesh = new THREE.Mesh(geo, shaderMat);
  mesh.position.y = WATER_LEVEL;
  mesh.renderOrder = 2;

  const tmpTarget = new THREE.Vector3();
  const clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER_LEVEL + 0.08);

  function renderPlanarReflection(scene, mainCam, enabled) {
    uniforms.uUsePlanar.value = enabled ? 1.0 : 0.0;
    if (!enabled || !renderer) return;

    // Mirror main camera vertically across y = WATER_LEVEL
    reflectCam.fov = mainCam.fov;
    reflectCam.aspect = mainCam.aspect;
    reflectCam.near = mainCam.near;
    reflectCam.far = mainCam.far;
    reflectCam.updateProjectionMatrix();

    reflectCam.position.set(mainCam.position.x, 2 * WATER_LEVEL - mainCam.position.y, mainCam.position.z);
    mainCam.getWorldDirection(tmpTarget);
    tmpTarget.y = -tmpTarget.y;
    reflectCam.up.set(0, -1, 0);
    reflectCam.lookAt(reflectCam.position.clone().add(tmpTarget));
    reflectCam.updateMatrixWorld();

    reflectMatrix.copy(biasMat)
      .multiply(reflectCam.projectionMatrix)
      .multiply(reflectCam.matrixWorldInverse);

    const prevVis = mesh.visible;
    const prevClip = renderer.clippingPlanes;
    const prevShadow = renderer.shadowMap.enabled;
    mesh.visible = false;
    renderer.clippingPlanes = [clipPlane];
    renderer.shadowMap.enabled = false;

    renderer.setRenderTarget(rtReflect);
    renderer.clear();
    renderer.render(scene, reflectCam);
    renderer.setRenderTarget(null);

    renderer.shadowMap.enabled = prevShadow;
    renderer.clippingPlanes = prevClip;
    mesh.visible = prevVis;
  }

  return {
    mesh,
    uniforms,
    renderPlanarReflection,
    setEnhanced(enabled) { mesh.material = enabled ? shaderMat : basicMat; }
  };
}

/* ═══════════════ CASCADING CLIFF WATERFALL + SPLASH MIST ═══════════════ */

export function createWaterfall() {
  const group = new THREE.Group();

  // Curved cascading water sheet pouring down northern cliff (-14.5, -24.5 -> -14.2, -21.2)
  const geo = new THREE.PlaneGeometry(3.8, 12.2, 8, 22);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i); // -6.1..+6.1
    const t = (6.1 - y) / 12.2; // 0 at top -> 1 at lake
    const curveZ = Math.pow(t, 1.55) * 3.4;
    pos.setZ(i, curveZ);
  }
  geo.computeVertexNormals();

  const uniforms = { uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float edgeFade = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
        float scroll1 = sin(vUv.x * 22.0 + sin(vUv.y * 8.0 + uTime * 5.2)) * 0.5 + 0.5;
        float scroll2 = sin(vUv.x * 40.0 - vUv.y * 16.0 - uTime * 8.4) * 0.5 + 0.5;
        float foam = smoothstep(0.45, 0.92, scroll1 * 0.6 + scroll2 * 0.55);
        float plunge = smoothstep(0.28, 0.0, vUv.y);
        vec3 col = mix(vec3(0.45, 0.80, 0.92), vec3(0.96, 0.98, 1.0), clamp(foam * 0.85 + plunge, 0.0, 1.0));
        float alpha = edgeFade * (0.68 + foam * 0.28 + plunge * 0.25);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
      }
    `
  });

  const sheet = new THREE.Mesh(geo, mat);
  sheet.position.set(-14.4, 5.8, -24.8);
  sheet.rotation.y = 0.22;
  group.add(sheet);

  // Rising Mist Spray Particles at the Waterfall Plunge Pool
  const mistN = 75;
  const mPos = new Float32Array(mistN * 3);
  const mSeeds = new Float32Array(mistN);
  for (let i = 0; i < mistN; i++) {
    mSeeds[i] = Math.random() * 10;
    mPos[i * 3] = -14.0 + (Math.random() - 0.5) * 4.2;
    mPos[i * 3 + 1] = Math.random() * 2.8;
    mPos[i * 3 + 2] = -21.2 + (Math.random() - 0.5) * 3.2;
  }
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute("position", new THREE.BufferAttribute(mPos, 3));
  const mMat = new THREE.PointsMaterial({ color: 0xecf8ff, size: 0.52, transparent: true, opacity: 0.34, depthWrite: false });
  const mist = new THREE.Points(mGeo, mMat);
  group.add(mist);

  return {
    group,
    update(dt, time) {
      uniforms.uTime.value = time;
      const attr = mGeo.attributes.position;
      for (let i = 0; i < mistN; i++) {
        attr.array[i * 3 + 1] += 1.45 * dt;
        attr.array[i * 3] += Math.sin(time * 2.2 + mSeeds[i]) * 0.4 * dt;
        if (attr.array[i * 3 + 1] > 3.2) {
          attr.array[i * 3 + 1] = 0.1;
          attr.array[i * 3] = -14.0 + (Math.random() - 0.5) * 3.8;
        }
      }
      attr.needsUpdate = true;
    }
  };
}
