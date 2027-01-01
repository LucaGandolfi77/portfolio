/* Rain, snow and puddles. Drops live in the vertex shader (they wrap around the camera), so the
 * CPU cost is one uniform per frame whatever the quality tier.
 */
import * as T from '../../vendor/three.js';
import { film, FILM_GLSL } from './film.js';
import { surface } from './surface.js';

const BOX = { x: 28, y: 13, z: 28 };

function dropGeometry(count, perDrop) {
  const seed = new Float32Array(count * perDrop * 3);
  const end = new Float32Array(count * perDrop);
  for (let i = 0; i < count; i++) {
    const s = [Math.random(), Math.random(), Math.random()];
    for (let k = 0; k < perDrop; k++) {
      seed.set(s, (i * perDrop + k) * 3);
      end[i * perDrop + k] = k;
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(seed, 3));
  g.setAttribute('aEnd', new T.BufferAttribute(end, 1));
  return g;
}

const WRAP = /* glsl */`
  uniform vec3 uCam; uniform vec3 uBox; uniform vec3 uOffset;
  attribute float aEnd;
  varying float vFade;
  vec3 wrapped(vec3 seed, vec3 drift) {
    vec3 p = fract(seed + (drift - uCam) / uBox) - 0.5;
    vFade = 1.0 - smoothstep(0.32, 0.5, length(p.xz));
    return uCam + p * uBox;
  }
`;

// Drops are painted in the screen's own colours: bring them back to light when the frame is developed later
const PAINT = /* glsl */`${FILM_GLSL}
  vec3 paint(vec3 c) { return uLinear > 0.5 ? toScene(pow(c, vec3(2.2))) : c; }
`;

export function createWeatherFx(scene, { terrainHeight, paths, max }) {
  const shared = {
    uCam: { value: new T.Vector3() },
    uBox: { value: new T.Vector3(BOX.x, BOX.y, BOX.z) },
    uColor: { value: new T.Color() },
  };
  const material = (vertexShader, fragmentShader) => new T.ShaderMaterial({
    uniforms: { ...film, ...shared, uOffset: { value: new T.Vector3() }, uAlpha: { value: 0 }, uLean: { value: 0 }, uTime: { value: 0 }, uScale: { value: 1 } },
    vertexShader, fragmentShader, transparent: true, depthWrite: false, fog: false, toneMapped: false,
  });

  const rainMat = material(/* glsl */`${WRAP}
    uniform float uLean;
    void main() {
      vec3 p = wrapped(position, uOffset);
      p += vec3(uLean, 1.0, uLean * 0.3) * aEnd * 0.5;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`, /* glsl */`${PAINT}
    uniform vec3 uColor; uniform float uAlpha; varying float vFade;
    void main() { gl_FragColor = vec4(paint(uColor), uAlpha * vFade); }`);
  const rain = new T.LineSegments(dropGeometry(max, 2), rainMat);

  const snowMat = material(/* glsl */`${WRAP}
    uniform float uTime; uniform float uScale;
    void main() {
      vec3 sway = vec3(sin(uTime * 0.7 + position.x * 40.0), 0.0, cos(uTime * 0.6 + position.z * 40.0)) * 0.5;
      vec4 mv = viewMatrix * vec4(wrapped(position, uOffset + sway), 1.0);
      gl_PointSize = clamp((0.06 + position.y * 0.07) * uScale / -mv.z, 1.5, 18.0);
      gl_Position = projectionMatrix * mv;
    }`, /* glsl */`${PAINT}
    uniform vec3 uColor; uniform float uAlpha; varying float vFade;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      // flakes stay lighter than a bright dawn or midday sky
      vec3 flake = mix(uColor, vec3(1.0), 0.85 * smoothstep(0.12, 0.45, uColor.g));
      gl_FragColor = vec4(paint(flake), uAlpha * vFade * (1.0 - smoothstep(0.2, 0.5, d)));
    }`);
  const snow = new T.Points(dropGeometry(max, 1), snowMat);
  for (const o of [rain, snow]) {
    o.frustumCulled = false;
    o.visible = false;
    o.renderOrder = 5;
    scene.add(o);
  }

  // Puddles gather along the gravel avenues and mirror the sky
  const spots = [];
  let s = 7;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const PUDDLES = 60;
  for (let guard = 0; spots.length < PUDDLES && guard < 2000; guard++) {
    const poly = paths[Math.floor(rnd() * paths.length)];
    const k = Math.floor(rnd() * (poly.length - 1));
    const t = rnd();
    const x = poly[k][0] + (poly[k + 1][0] - poly[k][0]) * t + (rnd() - 0.5) * 2.2;
    const z = poly[k][1] + (poly[k + 1][1] - poly[k][1]) * t + (rnd() - 0.5) * 2.2;
    if (z < -50 || Math.hypot(x, z - 14) < 3.2) continue;
    if (spots.some(p => Math.hypot(p.x - x, p.z - z) < 2)) continue;
    spots.push({ x, z, r: 0.45 + rnd() * 0.75 });
  }
  const puddleMat = new T.MeshStandardMaterial({ color: 0x20262e, emissive: 0x000000, roughness: 0.06, metalness: 0.6, transparent: true, opacity: 0, depthWrite: false, envMapIntensity: 1.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const shape = new T.CircleGeometry(1, 18);
  const ring = shape.attributes.position;
  for (let i = 1; i < ring.count; i++) {
    const a = ((i - 1) / (ring.count - 2)) * Math.PI * 2;
    const r = 0.84 + Math.sin(a * 2) * 0.1 + Math.sin(a * 3 + 1) * 0.07;
    ring.setXY(i, ring.getX(i) * r, ring.getY(i) * r);
  }
  shape.rotateX(-Math.PI / 2);
  const puddles = new T.InstancedMesh(shape, puddleMat, spots.length);
  const m = new T.Object3D();
  const up = new T.Vector3(0, 1, 0);
  const n = new T.Vector3();
  spots.forEach((p, i) => {
    n.set(terrainHeight(p.x - 0.4, p.z) - terrainHeight(p.x + 0.4, p.z), 0.8, terrainHeight(p.x, p.z - 0.4) - terrainHeight(p.x, p.z + 0.4)).normalize();
    m.position.set(p.x, terrainHeight(p.x, p.z) + 0.035, p.z);
    m.quaternion.setFromUnitVectors(up, n);
    m.scale.set(p.r, 1, p.r * 0.72);
    m.updateMatrix();
    puddles.setMatrixAt(i, m.matrix);
  });
  puddles.receiveShadow = true;
  puddles.visible = false;
  scene.add(puddles);

  let budget = max;
  let puddleBudget = spots.length;
  const lift = new T.Color(0xc8d4e8);
  const wrap = (v, box) => { v.x %= box.x; v.y %= box.y; v.z %= box.z; };

  return {
    setBudget(drops, puddleCount) {
      budget = Math.min(max, drops);
      puddleBudget = Math.min(spots.length, puddleCount);
      puddles.count = puddleBudget;
    },
    update(dt, elapsed, camera, live, w, { reducedMotion = false, viewHeight = 800 } = {}) {
      surface.uWet.value = w.wet;
      surface.uCover.value = w.cover;
      shared.uCam.value.copy(camera.position);
      shared.uColor.value.copy(live.horizon).lerp(lift, 0.55);
      const share = reducedMotion ? 0.3 : 1;
      const speed = reducedMotion ? 0.35 : 1;

      rain.visible = w.rain > 0.03;
      if (rain.visible) {
        const u = rainMat.uniforms;
        u.uOffset.value.add(m.position.set(-w.wind * 1.6, -15, -w.wind * 0.5).multiplyScalar(dt * speed));
        wrap(u.uOffset.value, BOX);
        u.uLean.value = w.wind * 0.1;
        u.uAlpha.value = 0.42 * w.rain;
        rain.geometry.setDrawRange(0, Math.floor(budget * share * Math.min(1, w.rain + 0.2)) * 2);
      }
      snow.visible = w.snow > 0.03;
      if (snow.visible) {
        const u = snowMat.uniforms;
        u.uOffset.value.add(m.position.set(w.wind * 0.7, -1.15, w.wind * 0.2).multiplyScalar(dt * speed));
        wrap(u.uOffset.value, BOX);
        u.uTime.value = reducedMotion ? 0 : elapsed;
        u.uScale.value = viewHeight * 1.1;
        u.uAlpha.value = 0.85 * w.snow;
        snow.geometry.setDrawRange(0, Math.floor(budget * share * Math.min(1, w.snow + 0.2)));
      }
      puddles.visible = w.wet > 0.04 && w.cover < 0.6;
      // still water shows the sky, a little darker than it is
      puddleMat.color.copy(live.horizon).multiplyScalar(0.6);
      puddleMat.emissive.copy(live.horizon).lerp(live.zenith, 0.3).multiplyScalar(0.32);
      puddleMat.opacity = Math.min(0.8, w.wet * 0.9) * (1 - w.cover);
    },
  };
}
