/* Sunset Compass — Three.js + Blender observatory scene.
   Loads models/tramonto.glb (horizon ring, compass dial, sun, clouds) and
   drives it with real solar azimuth/altitude, device heading and phase. */

import * as THREE from '../../../games/_vendor/three.module.js';
import { GLTFLoader } from '../../../games/_vendor/three-addons/GLTFLoader.js';

const MODEL_URL = new URL('../models/tramonto.glb', import.meta.url).href;
const DEG = Math.PI / 180;

const LOOKS = {
  day: {
    hemiSky: '#e4f1ff', hemiGround: '#5b668a', hemiInt: 1.35,
    keyColor: '#fff4de', keyInt: 2.0, rimColor: '#8fd6ff', rimInt: 0.85,
    sun: '#ffc861', glow: '#ffe0a0', glowOpacity: 0.5, sunEmit: 0.55,
    water: '#1b447d', ridgeFar: '#34346f', ridgeNear: '#1a1d4c', cloud: '#f0f3ff', dial: '#f0cf9a'
  },
  golden: {
    hemiSky: '#ffd8b4', hemiGround: '#4d386e', hemiInt: 1.15,
    keyColor: '#ffb06a', keyInt: 2.5, rimColor: '#8c8dff', rimInt: 1.0,
    sun: '#ff9f36', glow: '#ff9d5c', glowOpacity: 0.76, sunEmit: 0.95,
    water: '#281b58', ridgeFar: '#3d2e74', ridgeNear: '#1e1949', cloud: '#ffd9cf', dial: '#f2c78d'
  },
  blue: {
    hemiSky: '#a9beff', hemiGround: '#1c2454', hemiInt: 1.0,
    keyColor: '#91a9ff', keyInt: 1.25, rimColor: '#ff9cc2', rimInt: 0.78,
    sun: '#ff8f5a', glow: '#ff9c8f', glowOpacity: 0.46, sunEmit: 0.6,
    water: '#111d50', ridgeFar: '#282c6e', ridgeNear: '#141842', cloud: '#bcc8ff', dial: '#bfc7e8'
  },
  night: {
    hemiSky: '#7b8ce8', hemiGround: '#101638', hemiInt: 0.95,
    keyColor: '#a7b2ff', keyInt: 1.05, rimColor: '#ff9b6b', rimInt: 0.68,
    sun: '#b7a4ff', glow: '#b9a7ff', glowOpacity: 0.26, sunEmit: 0.35,
    water: '#101a50', ridgeFar: '#23296c', ridgeNear: '#101640', cloud: '#aab4e6', dial: '#b6bfe0',
    moon: '#e6e9ff', sky: 0.95
  }
};
LOOKS.day.sky = 0;
LOOKS.golden.sky = 0.1;
LOOKS.golden.moon = '#f4e7d8';
LOOKS.blue.sky = 0.58;
LOOKS.blue.moon = '#d4dfff';
LOOKS.day.moon = '#f2efe2';

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

function makeGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class SunsetScene3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ready = false;
    this.failed = false;
    this.active = true;
    this.disposed = false;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.model = null;
    this.materials = {};
    this.lights = {};
    this.nodes = {};
    this.clouds = [];
    this.obstaclesGroup = null;
    this.obstacleGeometry = null;
    this.obstacleMaterial = null;
    this.glowSprite = null;
    this.glowTexture = null;
    this.lastObstacleKey = '';
    this.cameraDistance = 9;
    this.lastTime = performance.now();
    this.clockTime = 0;
    this.needsRender = true;
    this.slowFrames = 0;
    this.skyScale = 46;
    try {
      this.prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) {
      this.prefersReduced = false;
    }
    const cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 8;
    this.maxPixelRatio = Math.min(window.devicePixelRatio || 1, cores <= 4 ? 1.5 : 2);
    this.pixelRatio = this.maxPixelRatio;
    this.state = {
      heading: 0, sunAz: 180, sunAlt: 20, phase: 'golden', obstacles: [], homeSpin: false
    };
    this.animate = this.animate.bind(this);
    this.resize = this.resize.bind(this);

    this.ro = new ResizeObserver(this.resize);
    this.ro.observe(canvas);
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.active) this.lastTime = performance.now();
    });

    this.boot();
    requestAnimationFrame(this.animate);
  }

  async boot() {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(this.pixelRatio);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;
      this.renderer.setClearColor(0x000000, 0);

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);
      this.camera.position.set(0, 5.2, 7.4);

      this.lights.hemi = new THREE.HemisphereLight(0xffd8b4, 0x4d386e, 1.12);
      this.scene.add(this.lights.hemi);
      this.lights.key = new THREE.DirectionalLight(0xffb06a, 2.5);
      this.lights.key.position.set(-4.5, 6.0, 5.0);
      this.scene.add(this.lights.key);
      this.lights.rim = new THREE.DirectionalLight(0x8c8dff, 1.0);
      this.lights.rim.position.set(5.0, 3.0, -4.5);
      this.scene.add(this.lights.rim);
      this.scene.add(new THREE.AmbientLight(0xffffff, 0.22));

      this.glowTexture = makeGlowTexture();
      this.glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTexture,
        color: 0xff9d5c,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      this.glowSprite.scale.set(2.4, 2.4, 1);
      this.scene.add(this.glowSprite);

      this.obstaclesGroup = new THREE.Group();
      this.scene.add(this.obstaclesGroup);
      this.obstacleGeometry = new THREE.OctahedronGeometry(0.11, 0);
      this.obstacleMaterial = new THREE.MeshStandardMaterial({
        color: 0xff7788,
        emissive: 0xff4f6a,
        emissiveIntensity: 1.4,
        roughness: 0.35,
        metalness: 0.2
      });

      const gltf = await new GLTFLoader().loadAsync(MODEL_URL);
      if (this.disposed) return;
      this.model = gltf.scene;
      this.scene.add(this.model);

      this.model.traverse((obj) => {
        if (!obj.isMesh) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          if (m.name === 'Star' || m.name === 'MilkyWay') {
            const isBand = m.name === 'MilkyWay';
            const basic = new THREE.MeshBasicMaterial({
              color: isBand ? 0xaebcff : 0xeef2ff,
              transparent: true,
              opacity: isBand ? 0.5 : 0.95,
              depthWrite: false,
              toneMapped: false,
              blending: isBand ? THREE.AdditiveBlending : THREE.NormalBlending
            });
            obj.material = basic;
            obj.frustumCulled = false;
            if (isBand) this.materials.MilkyWay = basic;
            else this.materials.Star = basic;
            continue;
          }
          if (m.name) this.materials[m.name] = m;
          if (m.transparent) m.depthWrite = false;
          if (m.name === 'SunHalo') { m.side = THREE.DoubleSide; obj.visible = false; }
          if (m.name === 'SunCore') m.toneMapped = true;
        }
      });

      this.nodes.root = this.model;
      this.nodes.horizon = this.model.getObjectByName('HorizonRing');
      this.nodes.dial = this.model.getObjectByName('CompassDial');
      this.nodes.sun = this.model.getObjectByName('Sun');
      this.nodes.clouds = this.model.getObjectByName('Clouds');
      this.nodes.sky = this.model.getObjectByName('SkyDome');
      this.nodes.moon = this.model.getObjectByName('Moon');
      if (this.nodes.sky) {
        this.nodes.sky.scale.setScalar(this.skyScale);
        this.nodes.sky.position.copy(this.camera.position);
      }
      for (let i = 0; i < 4; i += 1) {
        const cloud = this.model.getObjectByName(`Cloud_${i}`);
        if (cloud) this.clouds.push({ node: cloud, baseY: cloud.position.y, phase: i * 1.7 });
      }

      this.materials.Water?.color.set(LOOKS.golden.water);
      this.materials.Cloud?.color.set(LOOKS.golden.cloud);

      this.resize();
      this.applyLook();
      this.applySolar();
      this.applyObstacles();
      this.renderer.render(this.scene, this.camera);
      this.needsRender = false;
      this.ready = true;
      this.canvas.dispatchEvent(new CustomEvent('scene-ready'));
    } catch (error) {
      this.failed = true;
      this.failedReason = error && error.message ? error.message : String(error);
      this.canvas.dispatchEvent(new CustomEvent('scene-error'));
    }
  }

  resize() {
    if (!this.renderer || !this.camera || !this.canvas) return;
    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    const vFov = this.camera.fov * DEG;
    const hTan = Math.max(0.05, Math.tan(vFov / 2) * aspect);
    const portrait = aspect < 0.85;
    const fit = portrait ? 4.05 : 4.15;
    const dist = clamp(fit / hTan, 10.6, 34);
    const elev = (portrait ? 56 : 36) * DEG;
    const target = new THREE.Vector3(0, 0.42, 0);
    this.camera.position.set(
      0,
      target.y + Math.sin(elev) * dist,
      Math.cos(elev) * dist
    );
    this.camera.lookAt(target);
    this.cameraDistance = dist;
    if (this.nodes.sky) {
      this.nodes.sky.position.copy(this.camera.position);
      this.nodes.sky.scale.setScalar(this.skyScale);
    }
    this.needsRender = true;
    this.renderer.render(this.scene, this.camera);
  }

  setActive(value) {
    this.active = Boolean(value);
    if (this.active) this.lastTime = performance.now();
  }

  update(partial) {
    Object.assign(this.state, partial || {});
    this.needsRender = true;
    if (!this.ready) return;
    this.applyLook();
    this.applySolar();
    this.applyObstacles();
    this.refreshObstacleHeading();
  }

  applyLook() {
    const look = LOOKS[this.state.phase] || LOOKS.golden;
    this.lights.hemi.color.set(look.hemiSky);
    this.lights.hemi.groundColor.set(look.hemiGround);
    this.lights.hemi.intensity = look.hemiInt;
    this.lights.key.color.set(look.keyColor);
    this.lights.key.intensity = look.keyInt;
    this.lights.rim.color.set(look.rimColor);
    this.lights.rim.intensity = look.rimInt;
    this.renderer.toneMappingExposure = this.state.phase === 'night' ? 1.02 : 1.08;

    this.materials.Water?.color.set(look.water);
    this.materials.RidgeFar?.color.set(look.ridgeFar);
    this.materials.RidgeNear?.color.set(look.ridgeNear);
    this.materials.Cloud?.color.set(look.cloud);
    this.materials.DialBrass?.color.set(look.dial);
    this.materials.SunCore?.color.set(look.sun);
    this.materials.SunCore?.emissive?.set(look.sun);
    if (this.materials.SunCore) this.materials.SunCore.emissiveIntensity = look.sunEmit;
    if (this.materials.SunHalo) {
      this.materials.SunHalo.visible = false;
    }
    if (this.glowSprite) {
      this.glowSprite.material.color.set(look.glow);
      this.glowSprite.material.opacity = look.glowOpacity;
    }
    const starAlpha = look.sky ?? 0.2;
    if (this.nodes.sky) this.nodes.sky.visible = starAlpha > 0;
    if (this.materials.Star) this.materials.Star.opacity = starAlpha;
    if (this.materials.MilkyWay) this.materials.MilkyWay.opacity = starAlpha * 0.58;
    if (this.materials.MoonCore) {
      this.materials.MoonCore.color.set(look.moon || '#f2efe2');
      this.materials.MoonCore.emissive?.set(look.moon || '#f2efe2');
      this.materials.MoonCore.emissiveIntensity = this.state.phase === 'night' ? 0.55 : 0.4;
    }
    if (this.materials.MoonCrater) {
      this.materials.MoonCrater.color.set(this.state.phase === 'night' ? '#c9c8dc' : '#c3c1d4');
    }
  }

  altitudeToY(alt) {
    return 0.28 + clamp((alt + 10) / 100, 0, 1) * 2.55;
  }

  applySolar() {
    const { heading, sunAz, sunAlt } = this.state;
    const rot = heading * DEG;
    if (this.nodes.dial) this.nodes.dial.rotation.y = rot;
    if (this.nodes.horizon) this.nodes.horizon.rotation.y = rot;
    if (this.nodes.sun) {
      const rel = (sunAz - heading) * DEG;
      const radius = 2.55;
      const y = this.altitudeToY(sunAlt);
      const visible = sunAlt > -9;
      this.nodes.sun.visible = visible;
      this.nodes.sun.position.set(Math.sin(rel) * radius, y, -Math.cos(rel) * radius);
      const scale = clamp(1.16 - sunAlt / 200, 0.86, 1.18);
      this.nodes.sun.scale.setScalar(scale);
      if (this.glowSprite) {
        this.glowSprite.visible = visible;
        this.glowSprite.position.copy(this.nodes.sun.position);
        const gs = 1.9 * scale * clamp(1.25 - sunAlt / 150, 0.75, 1.35);
        this.glowSprite.scale.set(gs, gs, 1);
      }
    }
    if (this.nodes.clouds && !this.prefersReduced) {
      // clouds slowly circle the observatory
      this.nodes.clouds.rotation.y = 0.18 + this.clockTime * 0.018;
    }
    if (!this.prefersReduced) {
      this.clouds.forEach(({ node, baseY, phase }) => {
        node.position.y = baseY + Math.sin(this.clockTime * 0.35 + phase) * 0.07;
      });
    }
    if (this.nodes.sky) {
      this.nodes.sky.position.copy(this.camera.position);
      this.nodes.sky.scale.setScalar(this.skyScale);
      if (!this.prefersReduced) this.nodes.sky.rotation.y = this.clockTime * 0.0024;
    }
    if (this.nodes.moon) {
      const showMoon = this.state.phase === 'blue' || this.state.phase === 'night';
      this.nodes.moon.visible = showMoon;
      if (showMoon && this.camera) {
        // The moon is a background sky body: keep it far behind the diorama
        // in the upper-right of the view and face its craters to the camera.
        const forward = new THREE.Vector3();
        this.camera.getWorldDirection(forward);
        const right = new THREE.Vector3().crossVectors(forward, this.camera.up).normalize();
        const up = new THREE.Vector3().crossVectors(right, forward).normalize();
        this.nodes.moon.position.copy(this.camera.position)
          .addScaledVector(forward, 45)
          .addScaledVector(right, 14)
          .addScaledVector(up, 13.5);
        this.nodes.moon.quaternion.copy(this.camera.quaternion);
        this.nodes.moon.scale.setScalar(2.2);
      }
    }
  }

  applyObstacles() {
    if (!this.obstaclesGroup) return;
    const list = Array.isArray(this.state.obstacles) ? this.state.obstacles : [];
    const key = list.map((o) => `${o.id}:${o.azimuth}:${o.altitude}`).join('|');
    if (key === this.lastObstacleKey) return;
    this.lastObstacleKey = key;
    while (this.obstaclesGroup.children.length) {
      this.obstaclesGroup.remove(this.obstaclesGroup.children[0]);
    }
    for (const obs of list) {
      const marker = new THREE.Mesh(this.obstacleGeometry, this.obstacleMaterial);
      const rel = (obs.azimuth - this.state.heading) * DEG;
      marker.position.set(
        Math.sin(rel) * 2.16,
        this.altitudeToY(obs.altitude),
        -Math.cos(rel) * 2.16
      );
      marker.scale.setScalar(Math.max(1, this.cameraDistance / 10));
      marker.userData.baseY = marker.position.y;
      marker.userData.obstacleId = obs.id;
      this.obstaclesGroup.add(marker);
    }
  }

  /** Obstacles are in scene root coordinates; rotate markers with heading. */
  refreshObstacleHeading() {
    const { heading } = this.state;
    this.obstaclesGroup?.children.forEach((marker, i) => {
      const obs = this.state.obstacles[i];
      if (!obs) return;
      const rel = (obs.azimuth - heading) * DEG;
      marker.position.x = Math.sin(rel) * 2.16;
      marker.position.z = -Math.cos(rel) * 2.16;
      marker.scale.setScalar(Math.max(1, this.cameraDistance / 10));
    });
  }

  /** Return the id of the obstacle marker nearest to a screen point, if any. */
  pickObstacle(clientX, clientY) {
    if (!this.ready || !this.obstaclesGroup || !this.camera) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const threshold = Math.max(32, Math.min(58, rect.width * 0.055));
    let best = null;
    let bestDist = Infinity;
    for (const marker of this.obstaclesGroup.children) {
      const id = marker.userData.obstacleId;
      if (id === undefined) continue;
      const point = marker.position.clone().project(this.camera);
      if (point.z > 1) continue;
      const x = rect.left + (point.x * 0.5 + 0.5) * rect.width;
      const y = rect.top + (-point.y * 0.5 + 0.5) * rect.height;
      const dist = Math.hypot(clientX - x, clientY - y);
      if (dist <= threshold && dist < bestDist) {
        bestDist = dist;
        best = id;
      }
    }
    return best;
  }

  animate(now) {
    if (this.disposed) return;
    requestAnimationFrame(this.animate);
    const rawDelta = Math.max(0, (now - this.lastTime) / 1000);
    const delta = Math.min(0.05, rawDelta);
    this.lastTime = now;
    if (!this.ready || !this.active || document.hidden) return;

    if (this.prefersReduced) {
      if (!this.needsRender) return;
      this.needsRender = false;
      this.applySolar();
      this.refreshObstacleHeading();
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (rawDelta > 0.05) this.slowFrames += 1;
    else if (this.slowFrames > 0) this.slowFrames -= 1;
    if (this.slowFrames > 26 && this.pixelRatio > 1) {
      this.pixelRatio = Math.max(1, this.pixelRatio - 0.25);
      this.renderer.setPixelRatio(this.pixelRatio);
      this.slowFrames = 0;
      this.resize();
    }

    this.clockTime += delta;
    if (this.state.homeSpin) {
      this.state.heading = (this.state.heading + delta * 5.5) % 360;
    }
    this.applySolar();
    this.refreshObstacleHeading();
    this.obstaclesGroup?.children.forEach((marker, i) => {
      const baseY = marker.userData.baseY ?? marker.position.y;
      marker.position.y = baseY + Math.sin(this.clockTime * 2.2 + i) * 0.035;
    });
    this.needsRender = false;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    this.ro.disconnect();
    window.removeEventListener('resize', this.resize);
    this.obstacleGeometry?.dispose();
    this.obstacleMaterial?.dispose();
    this.glowTexture?.dispose();
    this.renderer?.dispose();
  }
}

export async function createScene3D(canvas) {
  return new SunsetScene3D(canvas);
}
