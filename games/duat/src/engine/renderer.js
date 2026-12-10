/* Renderer, sky, sun and atmosphere: ACES Filmic, a strong warm sun with golden shadows,
   an environment map baked from the sky for the gold leaf, cheap god-rays and drifting gold dust. */
import * as T from '../../vendor/three.js';
import { createPost } from './post.js';
import { createMirror } from './water.js';
import { CAUSTICS } from './materials.js';

export const ZONE_LOOKS = {
  isfet:  { zenith: 0x4f8fdc, horizon: 0xffe2a8, fog: 0xf0d29a, fogNear: 45, fogFar: 230, sun: 0xfff0c8, sunI: 1.75, hemiSky: 0xbfd8ff, hemiGround: 0xc98f4c, hemiI: 0.5, exposure: 0.9, sunDir: [0.45, 0.8, 0.35], dust: 0xffd27a },
  truths: { zenith: 0x6aa5e8, horizon: 0xfff3d6, fog: 0xf7ecd6, fogNear: 55, fogFar: 260, sun: 0xfff7e2, sunI: 1.75, hemiSky: 0xd6e8ff, hemiGround: 0xd8c4a0, hemiI: 0.5, exposure: 0.9, sunDir: [-0.3, 0.85, 0.42], dust: 0xfff1c0 },
  fire:   { zenith: 0x3a3f8a, horizon: 0xffa25a, fog: 0xd98a5a, fogNear: 40, fogFar: 210, sun: 0xffc08a, sunI: 1.5, hemiSky: 0xa89ad8, hemiGround: 0xc0582a, hemiI: 0.55, exposure: 0.92, sunDir: [0.1, 0.32, 0.95], dust: 0xff9a4a },
  scales: { zenith: 0x3f7fd6, horizon: 0xffd98a, fog: 0xf4cf86, fogNear: 45, fogFar: 220, sun: 0xffe3a0, sunI: 1.75, hemiSky: 0xc4d6ff, hemiGround: 0xc8903a, hemiI: 0.5, exposure: 0.9, sunDir: [0.05, 0.9, 0.42], dust: 0xffcc55 },
};

const skyVert = `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`;
const skyFrag = `uniform vec3 zenith; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vDir;
void main(){ vec3 d = normalize(vDir); float h = clamp(d.y, -0.2, 1.0);
  vec3 col = mix(horizon, zenith, pow(max(h, 0.0), 0.55));
  col = mix(col, horizon * 0.92, smoothstep(0.0, -0.2, d.y));
  float s = max(dot(d, normalize(sunDir)), 0.0);
  col += sunCol * (pow(s, 900.0) * 6.0 + pow(s, 24.0) * 0.45 + pow(s, 4.0) * 0.12);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createRenderer(canvas, level) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(72, 1, 0.05, 420);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  /* sky dome */
  const skyU = { zenith: { value: new T.Color() }, horizon: { value: new T.Color() }, sunDir: { value: new T.Vector3() }, sunCol: { value: new T.Color() } };
  const sky = new T.Mesh(new T.SphereGeometry(380, 32, 16), new T.ShaderMaterial({ uniforms: skyU, vertexShader: skyVert, fragmentShader: skyFrag, side: T.BackSide, depthWrite: false, fog: false }));
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);

  /* lights */
  const sun = new T.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  const sc = sun.shadow.camera;
  sc.left = -28; sc.right = 28; sc.top = 28; sc.bottom = -28; sc.near = 1; sc.far = 160;
  scene.add(sun, sun.target);
  const hemi = new T.HemisphereLight(0xffffff, 0xffffff, 1);
  scene.add(hemi);
  /* warm bounce from the sand, no shadows: the "golden shadows" */
  const bounce = new T.DirectionalLight(0xffb85a, 0.35);
  scene.add(bounce, bounce.target);
  scene.fog = new T.Fog(0xffffff, 40, 200);

  const post = createPost(renderer, scene, camera);
  const mirror = createMirror(renderer);
  let mirrorScale = 0.5;
  const pmrem = new T.PMREMGenerator(renderer);
  let envRT = null;
  const sunDir = new T.Vector3();

  /* gold dust: points that drift in a box around the camera, animated on the GPU */
  const DUST_MAX = 900;
  const dustGeo = new T.BufferGeometry();
  const seeds = new Float32Array(DUST_MAX * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  dustGeo.setAttribute('position', new T.BufferAttribute(seeds, 3));
  const dustU = { uTime: { value: 0 }, uCam: { value: new T.Vector3() }, uColor: { value: new T.Color(0xffd27a) }, uSize: { value: 30 }, uStorm: { value: 0 } };
  const dust = new T.Points(dustGeo, new T.ShaderMaterial({
    uniforms: dustU, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `uniform float uTime; uniform vec3 uCam; uniform float uSize; uniform float uStorm; varying float vA;
      void main(){ vec3 s = position; vec3 box = vec3(36.0, 12.0, 36.0);
        vec3 drift = vec3(sin(uTime*0.3 + s.y*20.0)*0.6 + uTime*(0.25 + uStorm*5.0), sin(uTime*0.2 + s.x*30.0)*0.4 + 0.1*uTime, cos(uTime*0.25 + s.z*25.0)*0.6 + uTime*uStorm*1.5);
        vec3 p = mod(s*box + drift - uCam + box*0.5, box) - box*0.5 + uCam; p.y = uCam.y - 2.0 + mod(s.y*box.y + drift.y, box.y);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        float tw = 0.55 + 0.45*sin(uTime*2.0 + s.x*60.0); vA = tw * smoothstep(36.0, 4.0, -mv.z);
        gl_PointSize = uSize * (0.4 + s.z) / -mv.z; }`,
    fragmentShader: `uniform vec3 uColor; varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; float d = dot(c,c); if (d > 0.25) discard; gl_FragColor = vec4(uColor * (1.0 - d*4.0) * vA * 1.6, 1.0); }`,
  }));
  dust.frustumCulled = false;
  scene.add(dust);

  /* god rays: additive light shafts slanting from the sun, placed by the zone */
  const rayTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(255,240,200,0)'); grad.addColorStop(0.25, 'rgba(255,236,190,0.9)'); grad.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 256);
    const side = g.createLinearGradient(0, 0, 64, 0);
    side.addColorStop(0, 'rgba(0,0,0,1)'); side.addColorStop(0.5, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = side; g.fillRect(0, 0, 64, 256);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  })();
  const rayMat = new T.MeshBasicMaterial({ map: rayTex, transparent: true, opacity: 0.09, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
  const rayGeo = new T.PlaneGeometry(2.6, 26);
  const rays = new T.Group();
  scene.add(rays);

  const api = {
    renderer, scene, camera, sun, hemi, sky, dust, rays, sunDir, post,
    look: null,
    water: null,         // the zone's reflective surface, if any
    reflectHide: [],     // objects kept out of reflections (first-person hands)
    setLook(id) {
      const L = ZONE_LOOKS[id];
      api.look = L;
      skyU.zenith.value.setHex(L.zenith); skyU.horizon.value.setHex(L.horizon); skyU.sunCol.value.setHex(L.sun);
      sunDir.set(...L.sunDir).normalize();
      skyU.sunDir.value.copy(sunDir);
      sun.color.setHex(L.sun); sun.intensity = L.sunI;
      hemi.color.setHex(L.hemiSky); hemi.groundColor.setHex(L.hemiGround); hemi.intensity = L.hemiI;
      scene.fog.color.setHex(L.fog); scene.fog.near = L.fogNear; scene.fog.far = L.fogFar;
      renderer.toneMappingExposure = L.exposure;
      dustU.uColor.value.setHex(L.dust);
      /* bake the sky into an environment map for the metals */
      const envScene = new T.Scene();
      envScene.add(new T.Mesh(sky.geometry, sky.material));
      if (envRT) envRT.dispose();
      envRT = pmrem.fromScene(envScene, 0.02, 0.1, 1000);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.4;
      scene.background = null;
    },
    /* shafts of light at the given points (world positions of gaps between columns) */
    setRays(points) {
      for (const m of [...rays.children]) rays.remove(m);
      for (const [x, z, s = 1] of points) {
        const m = new T.Mesh(rayGeo, rayMat);
        m.position.set(x, 9 * s, z);
        m.scale.setScalar(s);
        /* lean along the sun direction, face roughly toward the camera axis */
        m.rotation.set(0, Math.atan2(sunDir.x, sunDir.z) + Math.PI / 2, -Math.atan2(Math.hypot(sunDir.x, sunDir.z), sunDir.y));
        rays.add(m);
      }
    },
    setStorm(v) { dustU.uStorm.value = v; },
    applyQuality(q) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.ratio));
      renderer.shadowMap.enabled = q.shadowsOn;
      sun.castShadow = q.shadowsOn;
      if (sun.shadow.mapSize.x !== q.shadows) {
        sun.shadow.mapSize.set(q.shadows, q.shadows);
        if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      }
      dustGeo.setDrawRange(0, q.dust);
      rays.visible = q.rays;
      post.setLevel(q.post ?? 0, q.msaa ?? 0);
      mirrorScale = q.mirror ?? 0;
      mirror.setScale(mirrorScale);
      rayMat.opacity = (q.post ?? 0) >= 2 ? 0.05 : 0.09;
      api.resize();
    },
    resize() {
      const w = window.innerWidth, h = window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = w < h ? 82 : 72;
      camera.updateProjectionMatrix();
    },
    /* keep the sun's shadow box centred on the player */
    follow(x, y, z, time) {
      sun.position.set(x + sunDir.x * 60, y + sunDir.y * 60, z + sunDir.z * 60);
      sun.target.position.set(x, y, z);
      bounce.position.set(x - sunDir.x * 30, y + 5, z - sunDir.z * 30);
      bounce.target.position.set(x, y, z);
      sky.position.set(x, 0, z);
      dustU.uTime.value = time;
      CAUSTICS.uCTime.value = time;
      dustU.uCam.value.set(x, y, z);
    },
    render() {
      const w = api.water;
      if (w && w.parent) {
        const u = w.userData.uniforms, L = api.look;
        u.uTime.value = dustU.uTime.value;
        u.uSunDir.value.copy(sunDir);
        if (L) { u.uSunCol.value.setHex(L.sun); u.uSky.value.setHex(L.zenith); u.uHorizon.value.setHex(L.horizon); }
        mirror.render(w, scene, camera, api.reflectHide);
      }
      post.render(sunDir);
    },
  };
  api.resize();
  void level;
  return api;
}
