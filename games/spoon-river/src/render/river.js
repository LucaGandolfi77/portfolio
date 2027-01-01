/* The living Spoon River: rippling water that mirrors the sky and throws back a path of moonlight,
 * mist lifting off the surface, a lamplit barge and a rower going about their night.
 */
import * as T from '../../vendor/three.js';
import { makeMistTexture } from './atmosphere.js';
import { film, FILM_GLSL, toScene } from './film.js';

const WATER_Y = -4.6;
const WATER_Z = -78;

export function createRiver(scene, glowTex, live) {
  const uniforms = {
    ...film,
    uTime: { value: 0 }, uWind: { value: 1 }, uCloud: { value: 0 }, uDensity: { value: 0.01 }, uGlint: { value: 1 },
    uZenith: { value: live.zenith }, uHorizon: { value: live.horizon }, uDeep: { value: live.riverCol },
    uFog: { value: live.fog }, uDisc: { value: live.discDir }, uDiscCol: { value: live.discCol },
    uLampX: { value: 0 }, uLamp: { value: 0 },
  };
  const water = new T.Mesh(new T.PlaneGeometry(240, 34).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms,
    fog: false,
    toneMapped: false,
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      ${FILM_GLSL}
      uniform float uTime, uWind, uCloud, uDensity, uGlint, uLampX, uLamp;
      uniform vec3 uZenith, uHorizon, uDeep, uFog, uDisc, uDiscCol;
      varying vec3 vWorld;
      float wave(vec2 p, vec2 d, float f, float s) { return cos(dot(p, d) * f + uTime * s); }
      void main() {
        vec3 toEye = cameraPosition - vWorld;
        float dist = length(toEye);
        vec3 v = -toEye / dist;
        vec2 p = vWorld.xz;
        // bend the crests so the trains never line up into stripes
        p += vec2(sin(p.y * 0.31 + p.x * 0.11 + uTime * 0.13), sin(p.x * 0.23 - uTime * 0.11)) * 2.6;
        // slopes of four crossing wave trains drifting downstream
        vec2 slope = vec2(0.9, 0.3) * wave(p, vec2(0.9, 0.3), 1.3, 0.9)
                   + vec2(-0.4, 0.9) * wave(p, vec2(-0.4, 0.9), 2.1, 1.3)
                   + vec2(0.6, -0.8) * wave(p, vec2(0.6, -0.8), 4.3, 1.9) * 0.7
                   + vec2(1.0, 0.1) * wave(p, vec2(1.0, 0.1), 7.7, 2.6) * 0.45;
        vec3 n = normalize(vec3(slope.x * 0.045 * uWind, 1.0, slope.y * 0.07 * uWind));
        vec3 r = reflect(v, n);
        vec3 sky = mix(uHorizon, uZenith, pow(clamp(r.y, 0.0, 1.0), 0.5));
        float fres = 0.25 + 0.75 * pow(1.0 - clamp(dot(-v, n), 0.0, 1.0), 3.0);
        vec3 col = mix(uDeep, sky, fres);
        // the broken path of light under the moon (or the low sun)
        float g = max(dot(r, normalize(uDisc)), 0.0);
        col += uDiscCol * (pow(g, 160.0) * 1.1 + pow(g, 18.0) * 0.12) * uGlint * (1.0 - uCloud * 0.85);
        // the barge lamp trembling on the water
        float lamp = exp(-pow((vWorld.x - uLampX + slope.x * 0.5) * 0.9, 2.0)) * smoothstep(-79.0, -74.0, vWorld.z) * (1.0 - smoothstep(-70.0, -61.0, vWorld.z));
        col += vec3(1.0, 0.66, 0.28) * lamp * uLamp * (0.6 + 0.4 * slope.y);
        float f = 1.0 - exp(-pow(uDensity * dist * 0.8, 2.0));
        gl_FragColor = vec4(toScene(mix(col, uFog, clamp(f, 0.0, 0.92))), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  water.position.set(0, WATER_Y, WATER_Z);
  scene.add(water);

  // Mist lifting off the water
  const mistMat = new T.SpriteMaterial({ map: makeMistTexture(), transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false });
  const wisps = [];
  for (let i = 0; i < 9; i++) {
    const sprite = new T.Sprite(mistMat);
    sprite.scale.set(30 + (i % 3) * 9, 7 + (i % 4) * 1.6, 1);
    sprite.renderOrder = 1;
    scene.add(sprite);
    wisps.push({ sprite, x: -100 + i * 25, z: -66 - (i % 4) * 7, phase: i * 1.7 });
  }

  // Boats: plain dark hulls, readable as silhouettes from the crest
  const wood = new T.MeshLambertMaterial({ color: 0x3a2c22 });
  const dark = new T.MeshLambertMaterial({ color: 0x1b1a20 });
  const part = (geo, mat, x, y, z, parent) => {
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const barge = new T.Group();
  part(new T.BoxGeometry(11, 0.9, 3), wood, 0, 0.3, 0, barge);
  part(new T.BoxGeometry(1.4, 0.7, 2.4), wood, 6, 0.6, 0, barge).rotation.z = 0.35;
  part(new T.BoxGeometry(2.8, 1.7, 2.2), dark, -3.4, 1.5, 0, barge);
  part(new T.BoxGeometry(3.2, 0.18, 2.6), wood, -3.4, 2.4, 0, barge);
  for (let i = 0; i < 3; i++) part(new T.BoxGeometry(1.4, 0.8, 1.6), dark, 0.2 + i * 1.7, 1.1, 0, barge);
  part(new T.CylinderGeometry(0.05, 0.05, 2.2, 5), dark, 5, 1.8, 0, barge);
  const lamp = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffb45a, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
  lamp.position.set(5, 3, 0);
  lamp.scale.setScalar(2.6);
  barge.add(lamp);
  scene.add(barge);

  const row = new T.Group();
  const hull = part(new T.SphereGeometry(1, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), wood, 0, 0.45, 0, row);
  hull.scale.set(2.1, 0.6, 0.7);
  part(new T.CylinderGeometry(0.2, 0.3, 0.9, 7), dark, 0, 0.8, 0, row);
  part(new T.SphereGeometry(0.2, 8, 6), dark, 0, 1.4, 0, row);
  const oars = [1, -1].map(side => {
    const pivot = new T.Group();
    pivot.position.set(0.1, 0.65, side * 0.5);
    const oar = part(new T.BoxGeometry(0.06, 0.06, 2.4), wood, 0, -0.1, side * 1.1, pivot);
    oar.rotation.x = side * 0.16;
    row.add(pivot);
    return { pivot, side };
  });
  scene.add(row);

  let bargeX = -34;
  let rowX = 30;

  return {
    update(dt, elapsed, { reducedMotion = false, wind = 1, cloud = 0 } = {}) {
      const drift = reducedMotion ? 0 : dt;
      uniforms.uTime.value += reducedMotion ? dt * 0.15 : dt * (0.7 + wind * 0.3);
      uniforms.uWind.value = reducedMotion ? 0.6 : 0.6 + wind * 0.4;
      uniforms.uCloud.value = cloud;
      uniforms.uDensity.value = live.fogDensity;
      uniforms.uGlint.value = Math.min(1.2, live.discGlow * 1.5);

      bargeX += drift * 0.85;
      if (bargeX > 125) bargeX = -125;
      rowX -= drift * 0.5;
      if (rowX < -110) rowX = 110;
      const bob = Math.sin(elapsed * 0.8) * (reducedMotion ? 0 : 0.06);
      barge.position.set(bargeX, WATER_Y + 0.1 + bob, WATER_Z - 2);
      row.position.set(rowX, WATER_Y + 0.05 - bob, WATER_Z + 7);
      row.rotation.y = Math.PI;
      const stroke = reducedMotion ? 0 : Math.sin(elapsed * 1.5);
      for (const o of oars) o.pivot.rotation.set(o.side * Math.max(0, Math.cos(elapsed * 1.5)) * -0.14, stroke * 0.5 * o.side, 0);

      const night = Math.min(1, live.lanternInt / 5);
      lamp.material.opacity = 0.25 + night * 0.7;
      uniforms.uLampX.value = bargeX + 5;
      uniforms.uLamp.value = night * 0.7;

      mistMat.opacity = Math.min(0.5, 0.06 + live.mist * 1.1);
      mistMat.color.copy(live.fog).lerp(live.horizon, 0.6).offsetHSL(0, -0.05, 0.08);
      toScene(mistMat.color);
      for (const w of wisps) {
        w.x += drift * 0.35 * wind;
        if (w.x > 125) w.x = -125;
        w.sprite.position.set(w.x, WATER_Y + 2 + (reducedMotion ? 0 : Math.sin(elapsed * 0.16 + w.phase) * 1.1), w.z);
      }
    },
  };
}
