import * as THREE from "three";

export const TIME_PRESETS = {
  dawn: {
    label: "Misty Dawn",
    sunDir: [0.72, 0.18, -0.66],
    sunColor: 0xffb88c, sunInt: 2.0,
    hemiSky: 0x748ec2, hemiGnd: 0x353240, hemiInt: 0.85,
    rimColor: 0x7a8ee0, rimInt: 0.9,
    skyTop: 0x18254a, skyMid: 0x4b5c8c, skyHor: 0xdca08c,
    fogColor: 0xa296a8, fogDensity: 0.0112,
    bloomStrength: 0.62, bloomThreshold: 0.68, exposure: 1.08, starVis: 0.25
  },
  golden: {
    label: "Golden Hour",
    sunDir: [0.68, 0.28, -0.68],
    sunColor: 0xffd288, sunInt: 2.6,
    hemiSky: 0x8ab8f0, hemiGnd: 0x4e4230, hemiInt: 0.95,
    rimColor: 0x6ea6e8, rimInt: 0.85,
    skyTop: 0x1e4a8c, skyMid: 0x5c8ec4, skyHor: 0xf7be7c,
    fogColor: 0xdfb88a, fogDensity: 0.0082,
    bloomStrength: 0.58, bloomThreshold: 0.72, exposure: 1.15, starVis: 0.08
  },
  noon: {
    label: "Sunlit Noon",
    sunDir: [0.35, 0.82, -0.45],
    sunColor: 0xfff6e2, sunInt: 2.5,
    hemiSky: 0xa4d6ff, hemiGnd: 0x4d5e3e, hemiInt: 1.15,
    rimColor: 0x88c8ff, rimInt: 0.65,
    skyTop: 0x1b62b8, skyMid: 0x68b4ec, skyHor: 0xd8ecfa,
    fogColor: 0xc2def0, fogDensity: 0.0058,
    bloomStrength: 0.40, bloomThreshold: 0.82, exposure: 1.10, starVis: 0.0
  },
  sunset: {
    label: "Crimson Dusk",
    sunDir: [0.78, 0.14, -0.60],
    sunColor: 0xff8a4c, sunInt: 2.4,
    hemiSky: 0x9c68a4, hemiGnd: 0x3b242a, hemiInt: 0.85,
    rimColor: 0x6a52b8, rimInt: 1.05,
    skyTop: 0x1a1642, skyMid: 0x6c3c6e, skyHor: 0xff8654,
    fogColor: 0xb86a5e, fogDensity: 0.0095,
    bloomStrength: 0.72, bloomThreshold: 0.66, exposure: 1.12, starVis: 0.35
  },
  moonlit: {
    label: "Moonlit Wilds",
    sunDir: [-0.55, 0.42, -0.72],
    sunColor: 0xa8ccff, sunInt: 1.45,
    hemiSky: 0x3b5894, hemiGnd: 0x141a26, hemiInt: 0.75,
    rimColor: 0x7092d8, rimInt: 1.0,
    skyTop: 0x060b1c, skyMid: 0x14244a, skyHor: 0x2b426c,
    fogColor: 0x192844, fogDensity: 0.011,
    bloomStrength: 0.82, bloomThreshold: 0.60, exposure: 1.08, starVis: 0.92
  }
};

export function createSkyAndGodRays(scene) {
  const uniforms = {
    uTopColor: { value: new THREE.Color(0x1e4a8c) },
    uMidColor: { value: new THREE.Color(0x5c8ec4) },
    uHorColor: { value: new THREE.Color(0xf7be7c) },
    uSunDir: { value: new THREE.Vector3(0.68, 0.28, -0.68).normalize() },
    uSunColor: { value: new THREE.Color(0xffdfa0) },
    uTime: { value: 0 },
    uStarVis: { value: 0.1 },
    uStorm: { value: 0.0 }
  };

  const skyGeo = new THREE.SphereGeometry(180, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uTime;
      uniform float uStarVis;
      uniform float uStorm;
      varying vec3 vDir;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorColor, uMidColor, smoothstep(0.0, 0.34, h));
        col = mix(col, uTopColor, smoothstep(0.28, 0.88, h));

        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        float mieHalo = pow(sunDot, 7.0) * 0.42 + pow(sunDot, 48.0) * 0.55;
        float sunDisc = smoothstep(0.9982, 0.9994, sunDot) * 2.2;
        col += uSunColor * (mieHalo + sunDisc) * (1.0 - uStorm * 0.72);

        if (d.y > 0.04) {
          vec2 cuv = d.xz / (d.y + 0.18) * 1.4 + vec2(uTime * (0.014 + uStorm * 0.03), uTime * 0.006);
          float cl = sin(cuv.x * 2.1 + cos(cuv.y * 1.7)) * cos(cuv.y * 2.3 - sin(cuv.x * 1.5));
          float cloudMask = smoothstep(0.32 - uStorm * 0.25, 0.82 - uStorm * 0.2, cl * 0.5 + 0.5)
                          * smoothstep(0.04, 0.24, d.y) * (1.0 - smoothstep(0.55, 0.92, d.y));
          vec3 sunnyCloud = mix(uHorColor * 1.15, vec3(1.0, 0.97, 0.92), 0.55) + uSunColor * pow(sunDot, 4.0) * 0.45;
          vec3 stormCloud = vec3(0.22, 0.26, 0.34);
          col = mix(col, mix(sunnyCloud, stormCloud, uStorm), cloudMask * (0.42 + uStorm * 0.45));
        }

        if (uStarVis > 0.01 && uStorm < 0.4 && d.y > 0.15) {
          vec2 sg = floor(d.xz / (d.y + 0.1) * 95.0);
          float st = step(0.994, hash(sg)) * smoothstep(0.15, 0.45, d.y);
          col += vec3(0.92, 0.96, 1.0) * st * uStarVis * (1.0 - uStorm);
        }

        col = mix(col, col * vec3(0.56, 0.62, 0.72), uStorm * 0.55);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyMesh);

  // Volumetric Sun Shafts
  const raysGroup = new THREE.Group();
  const rayMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(0xffe09a) }, uOpacity: { value: 0.11 }, uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; uniform float uTime;
      varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      void main() {
        float edge = pow(abs(dot(vNormal, vView)), 1.6);
        float fadeV = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
        float shimmer = 0.85 + 0.15 * sin(uTime * 1.4 + vUv.x * 12.0);
        gl_FragColor = vec4(uColor, edge * fadeV * uOpacity * shimmer);
      }
    `
  });

  for (const rs of [
    { x: 0, y: 12, z: 0, r1: 2.2, r2: 6.2, h: 24 },
    { x: 18, y: 11, z: -14, r1: 1.5, r2: 4.5, h: 22 },
    { x: -16, y: 11, z: 14, r1: 1.6, r2: 4.6, h: 22 },
    { x: 0, y: 10, z: 32, r1: 1.4, r2: 4.2, h: 20 }
  ]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rs.r1, rs.r2, rs.h, 16, 1, true), rayMat);
    m.position.set(rs.x, rs.y, rs.z);
    raysGroup.add(m);
  }
  scene.add(raysGroup);

  return {
    skyMesh, skyUniforms: uniforms, raysGroup, rayUniforms: rayMat.uniforms,
    update(time, sunDir) {
      uniforms.uTime.value = time;
      rayMat.uniforms.uTime.value = time;
      if (sunDir) {
        const rx = -sunDir.z * 0.45, rz = sunDir.x * 0.45;
        raysGroup.children.forEach((m) => { m.rotation.x = rx; m.rotation.z = rz; });
      }
    },
    setVisible(skyOn, raysOn) { skyMesh.visible = skyOn; raysGroup.visible = raysOn; }
  };
}

/* ═══════════════ DYNAMIC RAIN WEATHER SYSTEM ═══════════════ */

export function createRainSystem(scene) {
  const count = 1400;
  const positions = new Float32Array(count * 6); // 2 vertices per diagonal streak
  const drops = [];
  for (let i = 0; i < count; i++) {
    drops.push({
      ox: (Math.random() - 0.5) * 44,
      oy: Math.random() * 24,
      oz: (Math.random() - 0.5) * 44,
      sp: 22 + Math.random() * 10
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xc2d8f0, transparent: true, opacity: 0.38, depthWrite: false });
  const lines = new THREE.LineSegments(geo, mat);
  lines.visible = false;
  lines.frustumCulled = false;
  scene.add(lines);

  return {
    setEnabled(on) { lines.visible = on; },
    update(dt, centerPos) {
      if (!lines.visible || !centerPos) return;
      const attr = geo.attributes.position;
      for (let i = 0; i < count; i++) {
        const d = drops[i];
        d.oy -= d.sp * dt;
        d.ox += 3.2 * dt;
        if (d.oy < -1.0) {
          d.oy = 22 + Math.random() * 4;
          d.ox = (Math.random() - 0.5) * 44;
          d.oz = (Math.random() - 0.5) * 44;
        }
        const x = centerPos.x + d.ox;
        const y = centerPos.y + d.oy;
        const z = centerPos.z + d.oz;
        const k = i * 6;
        attr.array[k] = x;           attr.array[k + 1] = y;        attr.array[k + 2] = z;
        attr.array[k + 3] = x - 0.14; attr.array[k + 4] = y + 0.95; attr.array[k + 5] = z;
      }
      attr.needsUpdate = true;
    }
  };
}

export function buildEnvMapForPreset(renderer, preset) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(preset.skyMid);
  for (const p of [
    { col: preset.sunColor, pos: [preset.sunDir[0] * 10, preset.sunDir[1] * 10 + 2, preset.sunDir[2] * 10], size: [7, 7] },
    { col: preset.skyTop, pos: [0, 12, 0], size: [16, 16] },
    { col: preset.skyHor, pos: [-8, 3, 8], size: [10, 6] },
    { col: preset.hemiGnd, pos: [0, -8, 0], size: [16, 16] }
  ]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p.size[0], p.size[1]), new THREE.MeshBasicMaterial({ color: p.col, side: THREE.DoubleSide }));
    m.position.set(...p.pos); m.lookAt(0, 0, 0);
    envScene.add(m);
  }
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

/* ═══════════════ NATIVE MULTI-PASS BLOOM + FILMIC COLOR GRADING + EDGE DOF ═══════════════ */

export function createPostFX(renderer) {
  const w = Math.max(2, renderer.domElement.width), h = Math.max(2, renderer.domElement.height);
  const rtOpts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: THREE.HalfFloatType };

  let rtScene = new THREE.WebGLRenderTarget(w, h, rtOpts);
  let rtBright = new THREE.WebGLRenderTarget(Math.floor(w / 2), Math.floor(h / 2), rtOpts);
  let rtBlurA = new THREE.WebGLRenderTarget(Math.floor(w / 2), Math.floor(h / 2), rtOpts);
  let rtBlurB = new THREE.WebGLRenderTarget(Math.floor(w / 2), Math.floor(h / 2), rtOpts);

  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fsGeo = new THREE.PlaneGeometry(2, 2);
  const vert = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

  const brightMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uThreshold: { value: 0.72 } },
    vertexShader: vert,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float uThreshold; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
        float soft = smoothstep(uThreshold - 0.14, uThreshold + 0.35, lum);
        gl_FragColor = vec4(c * soft, 1.0);
      }
    `
  });

  const blurMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2(1 / (w / 2), 0) } },
    vertexShader: vert,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform vec2 uDir; varying vec2 vUv;
      void main() {
        vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;
        sum += texture2D(tDiffuse, vUv + uDir * 1.384615).rgb * 0.316216;
        sum += texture2D(tDiffuse, vUv - uDir * 1.384615).rgb * 0.316216;
        sum += texture2D(tDiffuse, vUv + uDir * 3.230769).rgb * 0.070270;
        sum += texture2D(tDiffuse, vUv - uDir * 3.230769).rgb * 0.070270;
        gl_FragColor = vec4(sum, 1.0);
      }
    `
  });

  const compMat = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: null }, tBloom: { value: null },
      uBloomStrength: { value: 0.58 }, uExposure: { value: 1.15 },
      uVignette: { value: 0.28 }, uFlash: { value: 0.0 },
      uFlashColor: { value: new THREE.Color(0xffe096) }
    },
    vertexShader: vert,
    fragmentShader: `
      uniform sampler2D tScene; uniform sampler2D tBloom;
      uniform float uBloomStrength; uniform float uExposure; uniform float uVignette;
      uniform float uFlash; uniform vec3 uFlashColor; varying vec2 vUv;

      vec3 acesFilm(vec3 x) {
        float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
        return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
      }

      void main() {
        vec3 base = texture2D(tScene, vUv).rgb;
        vec3 bloom = texture2D(tBloom, vUv).rgb;
        float dofMask = smoothstep(0.66, 0.98, vUv.y) * 0.20;
        vec3 col = mix(base, bloom * 1.1 + base * 0.5, dofMask) + bloom * uBloomStrength;
        col += uFlashColor * uFlash * 0.25;
        col = acesFilm(col * uExposure);
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        col += mix(vec3(-0.012, 0.0, 0.022), vec3(0.024, 0.012, -0.012), lum);
        vec2 centered = vUv - 0.5;
        col *= clamp(1.0 - dot(centered, centered) * uVignette * 2.2, 0.55, 1.0);
        col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });

  const quad = new THREE.Mesh(fsGeo, brightMat);
  const fsScene = new THREE.Scene();
  fsScene.add(quad);

  function resize(nw, nh) {
    const bw = Math.max(2, Math.floor(nw / 2)), bh = Math.max(2, Math.floor(nh / 2));
    rtScene.setSize(nw, nh); rtBright.setSize(bw, bh); rtBlurA.setSize(bw, bh); rtBlurB.setSize(bw, bh);
  }

  function render(scene, camera, enabled) {
    if (!enabled) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    const prevTone = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;

    renderer.setRenderTarget(rtScene); renderer.render(scene, camera);
    quad.material = brightMat; brightMat.uniforms.tDiffuse.value = rtScene.texture;
    renderer.setRenderTarget(rtBright); renderer.render(fsScene, fsCam);

    const tx = 1.0 / rtBlurA.width, ty = 1.0 / rtBlurA.height;
    quad.material = blurMat;
    blurMat.uniforms.tDiffuse.value = rtBright.texture; blurMat.uniforms.uDir.value.set(tx * 1.4, 0);
    renderer.setRenderTarget(rtBlurA); renderer.render(fsScene, fsCam);
    blurMat.uniforms.tDiffuse.value = rtBlurA.texture; blurMat.uniforms.uDir.value.set(0, ty * 1.4);
    renderer.setRenderTarget(rtBlurB); renderer.render(fsScene, fsCam);
    blurMat.uniforms.tDiffuse.value = rtBlurB.texture; blurMat.uniforms.uDir.value.set(tx * 2.4, 0);
    renderer.setRenderTarget(rtBlurA); renderer.render(fsScene, fsCam);
    blurMat.uniforms.tDiffuse.value = rtBlurA.texture; blurMat.uniforms.uDir.value.set(0, ty * 2.4);
    renderer.setRenderTarget(rtBlurB); renderer.render(fsScene, fsCam);

    quad.material = compMat;
    compMat.uniforms.tScene.value = rtScene.texture;
    compMat.uniforms.tBloom.value = rtBlurB.texture;
    renderer.setRenderTarget(null); renderer.render(fsScene, fsCam);
    renderer.toneMapping = prevTone;
  }

  return { resize, render, brightUniforms: brightMat.uniforms, compUniforms: compMat.uniforms };
}
