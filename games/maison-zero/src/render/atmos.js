/* Lighting rigs, fog and rain for the show. Rigs: strobe, golden, cold, noir. */
import * as T from '../../vendor/three.js';
import { RUNWAY } from './venues.js';

export class Atmosphere {
  constructor(scene) {
    this.scene = scene;
    this.group = new T.Group();
    this.group.name = 'atmos';
    scene.add(this.group);
    this.hemi = new T.HemisphereLight('#ffffff', '#222222', 0.6);
    this.key = new T.SpotLight('#ffffff', 60, 40, Math.PI / 7, 0.45, 1.2);
    this.key.position.set(0, 9, 6);
    this.sun = new T.DirectionalLight('#ffffff', 0);
    this.rim = new T.DirectionalLight('#ffffff', 0.6);
    this.rim.position.set(0, 5, -10);
    this.follow = new T.Vector3(0, 1, 0);
    this.key.target.position.set(0, 0, 0);
    this.sun.target.position.set(0, 0, -2);
    this.group.add(this.hemi, this.key, this.key.target, this.sun, this.sun.target, this.rim);
    this.flashes = [0, 1, 2].map(() => {
      const l = new T.PointLight('#ffffff', 0, 14, 2);
      this.group.add(l);
      return l;
    });
    this.rain = null;
    this.haze = null;
    this.t = 0;
    this.rig = 'cold';
  }

  configure({ rig, venue, fog, rain, tier }) {
    this.rig = rig;
    const outdoor = !venue.indoor;
    const shadows = tier.shadows;
    const sun = venue.sun;
    this.key.castShadow = false;
    this.sun.castShadow = false;
    this.sun.intensity = 0;
    const presets = {
      strobe: { hemi: ['#d9e4ff', '#111111', 0.35], key: ['#ffffff', 90, Math.PI / 6], rim: ['#9fb8ff', 1.2] },
      golden: { hemi: ['#ffd7a3', '#4a3828', 0.8], key: ['#ffb36b', 50, Math.PI / 5], rim: ['#ff9a4a', 1.4] },
      cold: { hemi: ['#dfeaff', '#30343a', 0.9], key: ['#e9f1ff', 70, Math.PI / 5.5], rim: ['#bcd3ff', 0.9] },
      noir: { hemi: ['#6d7280', '#050505', 0.12], key: ['#fff6e8', 160, Math.PI / 16], rim: ['#ffffff', 1.6] }
    }[rig] || {};
    this.hemi.color.set(presets.hemi[0]);
    this.hemi.groundColor.set(presets.hemi[1]);
    this.hemi.intensity = presets.hemi[2] * (outdoor ? 1.4 : 1);
    this.key.color.set(presets.key[0]);
    this.baseKey = presets.key[1];
    this.key.intensity = this.baseKey;
    this.key.angle = presets.key[2];
    this.rim.color.set(presets.rim[0]);
    this.rim.intensity = presets.rim[1];
    if (outdoor && sun) {
      this.sun.color.set(rig === 'golden' ? '#ffb46a' : sun.color);
      this.sun.intensity = rig === 'noir' ? 0.6 : 2.6;
      this.sun.position.set(...sun.dir);
      this.key.intensity *= rig === 'noir' ? 1 : 0.4;
    }
    const caster = outdoor && sun && rig !== 'noir' ? this.sun : this.key;
    if (shadows) {
      caster.castShadow = true;
      caster.shadow.mapSize.set(tier.shadowSize, tier.shadowSize);
      caster.shadow.bias = -0.0004;
      caster.shadow.normalBias = 0.02;
      if (caster === this.sun) {
        const c = caster.shadow.camera;
        Object.assign(c, { left: -8, right: 8, top: 10, bottom: -10, near: 0.5, far: 40 });
        c.updateProjectionMatrix();
      }
    }
    // fog
    this.scene.fog = fog ? new T.FogExp2(venue.fog || '#888888', outdoor ? 0.035 : 0.06) : null;
    this.#haze(fog);
    this.#rain(rain, tier.rain);
  }

  #haze(on) {
    if (this.haze) { this.group.remove(this.haze); this.haze = null; }
    if (!on) return;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new T.CanvasTexture(c);
    const m = new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.35, depthWrite: false, color: '#dddddd' });
    this.haze = new T.Group();
    for (let i = 0; i < 14; i++) {
      const p = new T.Mesh(new T.PlaneGeometry(6, 2.2), m);
      p.position.set((i % 2 ? 1 : -1) * (1.5 + (i * 0.37) % 3), 0.3 + (i % 3) * 0.25, RUNWAY.start + i * 1.1);
      p.userData.drift = 0.15 + (i % 5) * 0.05;
      this.haze.add(p);
    }
    this.group.add(this.haze);
  }

  #rain(on, count) {
    if (this.rain) { this.group.remove(this.rain); this.rain.geometry.dispose(); this.rain = null; }
    if (!on) return;
    const pos = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 9, y = Math.random() * 8, z = RUNWAY.start - 2 + Math.random() * 16;
      pos.set([x, y, z, x + 0.02, y - 0.35, z], i * 6);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    this.rain = new T.LineSegments(geo, new T.LineBasicMaterial({ color: '#cfd8e4', transparent: true, opacity: 0.45 }));
    this.rain.frustumCulled = false;
    this.group.add(this.rain);
  }

  /* target: the featured model's chest, for the noir follow-spot. */
  update(dt, target, camera) {
    this.t += dt;
    if (target) this.follow.lerp(target, Math.min(1, dt * 4));
    if (this.rig === 'noir') {
      this.key.position.set(this.follow.x, 8, this.follow.z + 2);
      this.key.target.position.copy(this.follow).setY(0);
    } else {
      this.key.position.set(0, 9, 6);
      this.key.target.position.set(0, 0, this.follow.z * 0.5);
    }
    if (this.rig === 'strobe') {
      const beat = Math.floor(this.t * 7);
      const on = (beat * 2654435761 >>> 0) % 5 !== 0;
      this.key.intensity = on ? this.baseKey : this.baseKey * 0.05;
    }
    // photographers' flashes from the pit
    for (const [i, f] of this.flashes.entries()) {
      f.intensity = Math.max(0, f.intensity - dt * 400);
      if (Math.random() < dt * (this.rig === 'strobe' ? 3 : 1.2)) {
        f.position.set((i - 1) * 1.2, 1.4, RUNWAY.end + 3);
        f.intensity = 40;
      }
    }
    if (this.rain) {
      const p = this.rain.geometry.attributes.position;
      const a = p.array;
      for (let i = 0; i < a.length; i += 6) {
        a[i + 1] -= dt * 9;
        a[i + 4] -= dt * 9;
        if (a[i + 4] < RUNWAY.floor) { a[i + 1] += 8; a[i + 4] += 8; }
      }
      p.needsUpdate = true;
    }
    if (this.haze) for (const h of this.haze.children) {
      h.position.x += Math.sin(this.t * h.userData.drift) * dt * 0.2;
      if (camera) h.quaternion.copy(camera.quaternion);
    }
  }

  dispose() {
    this.scene.remove(this.group);
    this.scene.fog = null;
  }
}
