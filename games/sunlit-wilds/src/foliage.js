import * as THREE from "three";
import { getHeight, getNormal, SHRINE_SPOTS, WATER_LEVEL } from "./terrain.js";

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function buildGrassTuftGeometry() {
  const positions = [], uvs = [], indices = [];
  let vOffset = 0;
  const addBlade = (rotY, offsetX, offsetZ, lean) => {
    const segs = 3, wBase = 0.085, hTotal = 0.72;
    const c = Math.cos(rotY), s = Math.sin(rotY);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, w = wBase * (1.0 - t * 0.92), y = t * hTotal, curve = t * t * lean;
      const lx = -w, lz = curve, rx = w, rz = curve;
      positions.push(
        offsetX + lx * c - lz * s, y, offsetZ + lx * s + lz * c,
        offsetX + rx * c - rz * s, y, offsetZ + rx * s + rz * c
      );
      uvs.push(0, t, 1, t);
    }
    for (let i = 0; i < segs; i++) {
      const a = vOffset + i * 2, b = a + 1, cIdx = a + 2, d = a + 3;
      indices.push(a, b, cIdx, b, d, cIdx);
    }
    vOffset += (segs + 1) * 2;
  };
  addBlade(0.0, 0, 0, 0.14);
  addBlade(Math.PI * 0.52, 0.03, -0.02, 0.16);
  addBlade(Math.PI * 1.08, -0.03, 0.02, 0.12);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createWindGrass(count = 11000) {
  const geo = buildGrassTuftGeometry();
  const rand = seededRand(4219);

  const uniforms = {
    uTime: { value: 0 },
    uWindBoost: { value: 1.0 },
    uPlayerPos: { value: new THREE.Vector3(0, 0, 30) },
    uSunDir: { value: new THREE.Vector3(0.65, 0.32, -0.68).normalize() },
    uSunColor: { value: new THREE.Color(0xffe09c) },
    uBaseColor: { value: new THREE.Color(0x285624) },
    uTipColor: { value: new THREE.Color(0x8bc246) },
    uFogColor: { value: new THREE.Color(0xdcb890) },
    uFogDensity: { value: 0.0082 }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      uniform float uWindBoost;
      uniform vec3 uPlayerPos;
      varying float vH;
      varying float vGust;
      varying vec3 vWorldPos;
      varying float vSeed;

      void main() {
        vH = uv.y;
        vec4 instOrigin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vSeed = fract(sin(dot(instOrigin.xz, vec2(12.9898, 78.233))) * 43758.5453);

        vec3 local = position;
        float speed = 2.1 * uWindBoost;
        float gust = sin(instOrigin.x * 0.14 + uTime * speed + cos(instOrigin.z * 0.12 + uTime * 1.3 * uWindBoost));
        float micro = sin(instOrigin.x * 0.7 + instOrigin.z * 0.6 + uTime * 3.8 * uWindBoost) * 0.25;
        float bend = (gust * 0.26 * uWindBoost + micro * 0.09 + 0.10 * uWindBoost) * (vH * vH);
        vGust = gust * 0.5 + 0.5;

        vec4 worldPos = instanceMatrix * vec4(local, 1.0);
        worldPos.x += bend;
        worldPos.z += bend * 0.48;

        vec2 toBlade = worldPos.xz - uPlayerPos.xz;
        float pDist = length(toBlade);
        float push = smoothstep(1.85, 0.15, pDist) * vH;
        vec2 pushDir = normalize(toBlade + vec2(0.0001));
        worldPos.xz += pushDir * push * 0.75;
        worldPos.y -= push * 0.28 * vH;

        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uBaseColor;
      uniform vec3 uTipColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;

      varying float vH;
      varying float vGust;
      varying vec3 vWorldPos;
      varying float vSeed;

      void main() {
        vec3 base = uBaseColor * (0.78 + vSeed * 0.34);
        vec3 tip  = uTipColor  * (0.86 + vSeed * 0.28);
        vec3 col  = mix(base, tip, smoothstep(0.08, 0.95, vH));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float backLight = pow(clamp(dot(-V, uSunDir), 0.0, 1.0), 3.0);
        float rimSun = (0.28 + backLight * 0.95 + vGust * 0.22) * vH;
        col += uSunColor * rimSun * 0.32;
        col *= mix(0.52, 1.08, smoothstep(0.0, 0.55, vH));

        float dist = length(cameraPosition - vWorldPos);
        float fogF = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;

  const dummy = new THREE.Object3D();
  let placed = 0, attempts = 0;
  while (placed < count && attempts < count * 5) {
    attempts++;
    const a = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 62;
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    const y = getHeight(x, z);
    if (y < 0.58 || y > 7.6) continue;
    if (getNormal(x, z).y < 0.80) continue;
    if (rad < 6.4) continue;
    if (SHRINE_SPOTS.some((s) => Math.hypot(x - s.x, z - s.z) < 3.4)) continue;

    dummy.position.set(x, y - 0.03, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const sc = 0.72 + rand() * 0.82;
    dummy.scale.set(sc, sc * (0.85 + rand() * 0.45), sc);
    dummy.updateMatrix();
    mesh.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  mesh.count = placed;
  mesh.instanceMatrix.needsUpdate = true;

  // Clustered Wildflowers
  const flowerCount = 650;
  const fGeo = new THREE.IcosahedronGeometry(0.11, 0);
  const fMat = new THREE.MeshStandardMaterial({ roughness: 0.55 });
  const flowers = new THREE.InstancedMesh(fGeo, fMat, flowerCount);
  const palette = [new THREE.Color(0xffd662), new THREE.Color(0xfff4de), new THREE.Color(0x7ac4ff), new THREE.Color(0xff8a6b)];
  let fPlaced = 0;
  for (let i = 0; i < flowerCount * 3 && fPlaced < flowerCount; i++) {
    const a = rand() * Math.PI * 2, rad = 24 + rand() * 34;
    const x = Math.cos(a) * rad + (rand() - 0.5) * 2.2, z = Math.sin(a) * rad + (rand() - 0.5) * 2.2;
    const y = getHeight(x, z);
    if (y < 0.75 || y > 6.8) continue;
    dummy.position.set(x, y + 0.36 + rand() * 0.16, z);
    dummy.rotation.set(rand(), rand(), rand());
    const sc = 0.7 + rand() * 0.65;
    dummy.scale.set(sc, sc * 0.65, sc);
    dummy.updateMatrix();
    flowers.setMatrixAt(fPlaced, dummy.matrix);
    flowers.setColorAt(fPlaced, palette[Math.floor(rand() * palette.length)]);
    fPlaced++;
  }
  flowers.count = fPlaced;
  flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;

  // Floating Golden Pollen Motes
  const moteN = 280;
  const motePos = new Float32Array(moteN * 3);
  for (let i = 0; i < moteN; i++) {
    const a = rand() * Math.PI * 2, r = rand() * 54;
    motePos[i * 3] = Math.cos(a) * r;
    motePos[i * 3 + 1] = 1.2 + rand() * 7.5;
    motePos[i * 3 + 2] = Math.sin(a) * r;
  }
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(mGeo, new THREE.PointsMaterial({ color: 0xffe498, size: 0.13, transparent: true, opacity: 0.75, depthWrite: false }));

  // LIVING FAUNA 1: Fluttering Meadow Butterflies
  const bflyN = 36;
  const bflyGeo = new THREE.PlaneGeometry(0.22, 0.16);
  const bflyMat = new THREE.MeshBasicMaterial({ color: 0xffe27a, side: THREE.DoubleSide });
  const butterflies = new THREE.InstancedMesh(bflyGeo, bflyMat, bflyN);
  const bflyData = [];
  for (let i = 0; i < bflyN; i++) {
    const a = rand() * Math.PI * 2, r = 24 + rand() * 24;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    bflyData.push({ cx, cz, cy: Math.max(1.2, getHeight(cx, cz) + 1.1), phase: rand() * 20, speed: 0.7 + rand() * 0.7, rad: 2.0 + rand() * 2.5 });
    butterflies.setColorAt(i, palette[i % palette.length]);
  }
  if (butterflies.instanceColor) butterflies.instanceColor.needsUpdate = true;

  // LIVING FAUNA 2: Darting Shallow-Water Koi Fish swimming beneath water caustics
  const koiN = 20;
  const koiGeo = new THREE.ConeGeometry(0.11, 0.56, 6);
  koiGeo.rotateX(Math.PI / 2);
  const koiMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.1 });
  const koiMesh = new THREE.InstancedMesh(koiGeo, koiMat, koiN);
  const koiColors = [new THREE.Color(0xff6b35), new THREE.Color(0xffd460), new THREE.Color(0xf8f4ec)];
  const koiData = [];
  for (let i = 0; i < koiN; i++) {
    koiData.push({
      ang: (i / koiN) * Math.PI * 2,
      rad: 13.5 + (i % 5) * 1.45,
      speed: (0.14 + (i % 3) * 0.05) * (i % 2 === 0 ? 1 : -1),
      y: WATER_LEVEL - 0.38 - (i % 3) * 0.15
    });
    koiMesh.setColorAt(i, koiColors[i % koiColors.length]);
  }
  if (koiMesh.instanceColor) koiMesh.instanceColor.needsUpdate = true;

  const group = new THREE.Group();
  group.add(mesh, flowers, motes, butterflies, koiMesh);

  return {
    group,
    uniforms,
    update(dt, time, playerPos) {
      uniforms.uTime.value = time;
      if (playerPos) uniforms.uPlayerPos.value.copy(playerPos);

      const attr = motes.geometry.attributes.position;
      for (let i = 0; i < moteN; i++) {
        attr.array[i * 3] += Math.sin(time * 0.6 + i) * 0.18 * dt;
        attr.array[i * 3 + 1] += Math.cos(time * 0.8 + i * 1.3) * 0.12 * dt;
      }
      attr.needsUpdate = true;

      for (let i = 0; i < bflyN; i++) {
        const b = bflyData[i];
        const a = time * b.speed + b.phase;
        const x = b.cx + Math.cos(a) * b.rad;
        const z = b.cz + Math.sin(a * 1.3) * b.rad;
        const y = b.cy + Math.sin(time * 3.5 + b.phase) * 0.45;
        dummy.position.set(x, y, z);
        dummy.rotation.set(Math.sin(time * 16 + b.phase) * 0.6, a + Math.PI / 2, 0);
        dummy.scale.setScalar(1.0);
        dummy.updateMatrix();
        butterflies.setMatrixAt(i, dummy.matrix);
      }
      butterflies.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < koiN; i++) {
        const k = koiData[i];
        k.ang += k.speed * dt;
        const x = Math.cos(k.ang) * k.rad;
        const z = Math.sin(k.ang) * k.rad;
        dummy.position.set(x, k.y, z);
        const tangentYaw = Math.atan2(-Math.sin(k.ang) * Math.sign(k.speed), Math.cos(k.ang) * Math.sign(k.speed));
        dummy.rotation.set(0, tangentYaw + Math.sin(time * 7 + i) * 0.12, 0);
        dummy.scale.set(0.85, 0.7, 1.0);
        dummy.updateMatrix();
        koiMesh.setMatrixAt(i, dummy.matrix);
      }
      koiMesh.instanceMatrix.needsUpdate = true;
    },
    setVisible(v) { group.visible = v; }
  };
}
