/**
 * Renderer, scene, sky, sun and the day–night cycle. Units are metres:
 * x grows east, z grows south, y is up (the frame of Fidenza 3D).
 */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, HemisphereLight, DirectionalLight, Vector3,
  SRGBColorSpace, NeutralToneMapping, PCFSoftShadowMap, Mesh, SphereGeometry, MeshBasicMaterial, BackSide,
  BufferGeometry, Float32BufferAttribute, Points, PointsMaterial, PlaneGeometry, AmbientLight,
} from '../vendor/three.js';
import { daylight, minuteOfDay } from './logic.js';

export const phone = matchMedia('(pointer: coarse)').matches;

export const QUALITY = {
  bassa: { ratio: 1, shadows: 0, traffic: 10, people: 14, view: 650, label: 'Bassa' },
  media: { ratio: 1.35, shadows: 1024, traffic: 18, people: 26, view: 1000, label: 'Media' },
  alta: { ratio: 2, shadows: 2048, traffic: 28, people: 40, view: 1500, label: 'Alta' },
};
export function defaultQuality() {
  const mem = navigator.deviceMemory || 4;
  if (!phone) return 'alta';
  return mem <= 3 ? 'bassa' : 'media';
}

export class Engine {
  constructor(canvas, quality) {
    this.renderer = new WebGLRenderer({ canvas, antialias: !phone, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.scene = new Scene();
    this.camera = new PerspectiveCamera(62, innerWidth / innerHeight, 0.25, 6000);
    this.sky = new Color('#cfe0ea');
    this.scene.background = this.sky;
    this.scene.fog = new Fog(this.sky, 200, 1000);
    this.hemi = new HemisphereLight('#e6f0f8', '#9a8c70', 1.1);
    this.ambient = new AmbientLight('#ffffff', 0.0);
    this.sun = new DirectionalLight('#fff0d8', 2.6);
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.5;
    const c = this.sun.shadow.camera;
    c.left = -70; c.right = 70; c.top = 70; c.bottom = -70; c.near = 10; c.far = 400;
    this.scene.add(this.hemi, this.ambient, this.sun, this.sun.target);
    this.fogBoost = 0;          // the Po valley fog, set by the events
    this.makeDome();
    this.makeStars();
    // the countryside beyond the data, so the horizon is never empty
    const far = new Mesh(new PlaneGeometry(60000, 60000), new MeshBasicMaterial({ color: '#a9b783' }));
    far.rotation.x = -Math.PI / 2;
    far.position.y = -0.25;
    this.scene.add(far);
    this.farGround = far;
    this.setQuality(quality);
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  setQuality(q) {
    this.q = QUALITY[q] ? q : 'media';
    const Q = QUALITY[this.q];
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.ratio));
    this.renderer.shadowMap.enabled = Q.shadows > 0;
    this.sun.castShadow = Q.shadows > 0;
    if (Q.shadows) {
      this.sun.shadow.mapSize.set(Q.shadows, Q.shadows);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.view = Q.view;
    this.camera.far = Q.view * 3;
    this.camera.updateProjectionMatrix();
    // the sky dome (radius 5000) and the stars must stay inside the far plane
    const k = (this.camera.far * 0.8) / 5000;
    this.dome?.scale.setScalar(k);
    this.stars?.scale.setScalar(k);
  }

  resize() {
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    // a tall phone sees less across: widen the lens a little
    this.camera.fov = this.camera.aspect < 0.8 ? 72 : 62;
    this.camera.updateProjectionMatrix();
  }

  makeDome() {
    const g = new SphereGeometry(5000, 24, 12);
    const cols = new Float32Array(g.attributes.position.count * 3);
    g.setAttribute('color', new Float32BufferAttribute(cols, 3));
    this.dome = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false }));
    this.dome.renderOrder = -1;
    this.scene.add(this.dome);
  }

  makeStars() {
    const n = 500, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, b = Math.random() * 1.3 + 0.15;
      p[i * 3] = Math.cos(a) * Math.cos(b) * 4000;
      p[i * 3 + 1] = Math.sin(b) * 4000;
      p[i * 3 + 2] = Math.sin(a) * Math.cos(b) * 4000;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(p, 3));
    this.stars = new Points(g, new PointsMaterial({ color: '#ffffff', size: 2, sizeAttenuation: false, fog: false, transparent: true }));
    this.scene.add(this.stars);
  }

  /** Sun, sky, fog and lights for a game minute; focus is where the player is. */
  setTime(m, focus) {
    const d = daylight(m);
    const t = minuteOfDay(m) / 60;
    const dusk = Math.max(0, 1 - Math.abs(t - 19.2) / 1.6) + Math.max(0, 1 - Math.abs(t - 6.6) / 1.4);
    const night = new Color('#0d1626'), day = new Color('#9cc3e6'), sunset = new Color('#f2a36b');
    const top = night.clone().lerp(day, d);
    const horizon = new Color('#1b2538').lerp(new Color('#dce8ef'), d).lerp(sunset, Math.min(0.7, dusk * 0.7));
    const fogCol = horizon.clone().lerp(new Color('#cfd3d4'), this.fogBoost);
    this.sky.copy(fogCol);
    this.scene.fog.color.copy(fogCol);
    const view = this.view * (1 - this.fogBoost * 0.86);
    this.scene.fog.near = Math.max(15, view * 0.25);
    this.scene.fog.far = Math.max(70, view);
    // dome colours: horizon at the bottom, sky at the top
    const pos = this.dome.geometry.attributes.position, col = this.dome.geometry.attributes.color;
    const c = new Color();
    for (let i = 0; i < pos.count; i++) {
      const h = Math.max(0, pos.getY(i) / 5000);
      c.copy(fogCol).lerp(top, Math.min(1, h * 1.6) * (1 - this.fogBoost));
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
    this.dome.position.copy(focus);
    this.stars.position.copy(focus);
    this.stars.material.opacity = Math.max(0, 1 - d * 3) * (1 - this.fogBoost);
    // the sun travels east (sunrise) to west (sunset), low in the sky in the Bassa
    const ang = ((t - 6) / 13) * Math.PI;
    const dir = new Vector3(Math.cos(ang), Math.max(0.12, Math.sin(ang)) * 0.9, 0.35).normalize();
    if (d <= 0) dir.set(-0.3, 0.8, 0.4).normalize(); // moonlight
    this.sun.position.copy(focus).addScaledVector(dir, 150);
    this.sun.target.position.copy(focus);
    this.sun.intensity = d > 0 ? 0.4 + 2.3 * d * (1 - this.fogBoost * 0.6) : 0.35;
    this.sun.color.set(d > 0 ? '#fff0d8' : '#9fb4ff').lerp(new Color('#ffb070'), Math.min(1, dusk * 0.8));
    this.hemi.intensity = 0.45 + 0.75 * d;
    this.hemi.color.set('#e6f0f8').lerp(new Color('#5a6f9a'), 1 - d);
    this.ambient.intensity = d < 0.3 ? 0.35 * (1 - d / 0.3) : 0;
    this.farGround.material.color.set('#a9b783').multiplyScalar(0.35 + 0.65 * d);
    this.night = 1 - d;
  }

  render(scene) {
    this.renderer.render(scene || this.scene, this.camera);
  }
}
