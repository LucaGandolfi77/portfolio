import * as THREE from 'three';
import { P, c } from '../world/palette.js';
import { part, merge, ico, cyl } from '../world/geometry.js';
import { MAP, groundY, isSolid, isSea, SPAWNS } from '../world/layout.js';
import { kitMaterial } from '../world/kit.js';
import { makeRng } from '../core/utils.js';

/**
 * I potenziamenti: gemme che compaiono nel mondo e che chiunque può
 * agganciare. Durano una partita, si sommano (con priorità) e si vedono
 * nell'HUD con il tempo che resta.
 *
 * Le gemme hanno un modello scolpito in Blender (public/models/kit-powers.glb,
 * caricato a parte): se il kit non arriva resta la gemma procedurale.
 */
export const POWERS = {
  turbo: {
    label: 'TURBO',
    desc: 'velocità doppia',
    color: 0xffd15c,
    dur: 9,
    icon: '⚡',
  },
  magnetismo: {
    label: 'MAGNETISMO',
    desc: 'risucchia molto più lontano',
    color: 0x6fd8ff,
    dur: 10,
    icon: '🧲',
  },
  punti: {
    label: 'PUNTI DORATI',
    desc: 'punti doppi',
    color: 0xff6fa8,
    dur: 13,
    icon: '★',
  },
  gigante: {
    label: 'INGHIO',
    desc: 'diventa subito più grande',
    color: 0xa8ff8f,
    dur: 0,
    icon: '＋',
  },
  scudo: {
    label: 'SCUDO',
    desc: 'nessuno può divorarti',
    color: 0x8fd8ff,
    dur: 14,
    icon: '⛨',
  },
  ruba: {
    label: 'COLPO DI FORTUNA',
    desc: 'rubi punti al leader',
    color: 0xc08bff,
    dur: 0,
    icon: '♛',
  },
  gelo: {
    label: 'GELO',
    desc: 'congela i rivali per 4 secondi',
    color: 0x9fecff,
    dur: 0,
    icon: '❄',
    freeze: 4,
  },
  tempo: {
    label: 'TEMPO EXTRA',
    desc: 'aggiunge 8 secondi alla partita',
    color: 0xb6e86f,
    dur: 0,
    icon: '⏱',
    bonus: 8,
  },
};

const ORDER = Object.keys(POWERS);
const DEFS = ORDER.map((id) => ({ id, ...POWERS[id] }));

function gemGeometry(color) {
  return merge([
    part(ico(0.55, 0), color, { y: 1.1 }),
    part(ico(0.26, 0), 0xffffff, { y: 1.55 }),
    part(cyl(0.36, 0.5, 0.22, 6), 0x2b2b3a, { y: 0.11 }),
  ]);
}

const RING_GEO = new THREE.RingGeometry(0.8, 1.05, 24).rotateX(-Math.PI / 2);
const BEAM_GEO = new THREE.CylinderGeometry(0.75, 0.95, 5, 10, 1, true);
const ORBIT_GEO = new THREE.TorusGeometry(0.68, 0.035, 4, 18);

export class PowerUps {
  constructor(scene, options = /** @type {any} */ ({})) {
    const { rng, max = 3 } = options;
    this.scene = scene;
    this.rng = rng ?? makeRng(99);
    this.max = max;
    this.active = [];
    this.spawned = 0;
    this.kitGeos = new Map();
    this.group = new THREE.Group();
    this.group.name = 'potenziamenti';
    scene.add(this.group);

    const geo = new Map(DEFS.map((d) => [d.id, gemGeometry(d.color)]));
    this.gemGeo = geo;
    for (let i = 0; i < max; i++) {
      const def = DEFS[i % DEFS.length];
      const root = new THREE.Group();
      const baseMat = new THREE.MeshLambertMaterial({
        color: c(def.color),
        flatShading: true,
        emissive: c(def.color),
        emissiveIntensity: 0.35,
      });
      const gem = new THREE.Mesh(geo.get(def.id), baseMat);
      gem.castShadow = true;
      const ring = new THREE.Mesh(
        RING_GEO,
        new THREE.MeshBasicMaterial({
          color: c(def.color),
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const beam = new THREE.Mesh(
        BEAM_GEO,
        new THREE.MeshBasicMaterial({
          color: c(def.color),
          transparent: true,
          opacity: 0.09,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      beam.position.y = 2.5;
      // anello orbitante attorno alla gemma: gira e oscilla, dà vita al pickup
      const orbit = new THREE.Mesh(
        ORBIT_GEO,
        new THREE.MeshBasicMaterial({
          color: c(def.color),
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        })
      );
      orbit.position.y = 1.14;
      root.add(ring, beam, orbit, gem);
      root.visible = false;
      root.userData = { def, gem, ring, beam, orbit, baseMat, t: 0, life: 0, x: 0, z: 0 };
      this.group.add(root);
      this.active.push(root);
      this._look(root.userData);
    }
  }

  /** Sceglie geometria e materiale della gemma: kit di Blender se disponibile. */
  _look(u) {
    const def = u.def;
    const kitGeo = this.kitGeos.get(def.id);
    if (kitGeo) {
      u.gem.geometry = kitGeo;
      u.gem.material = kitMaterial();
    } else {
      u.gem.geometry = this.gemGeo.get(def.id);
      u.baseMat.color.set(def.color);
      u.baseMat.emissive.set(def.color);
      u.gem.material = u.baseMat;
    }
    u.ring.material.color.set(def.color);
    u.beam.material.color.set(def.color);
    u.orbit.material.color.set(def.color);
  }

  /**
   * Installa le gemme scolpite in Blender: `provider(id)` restituisce la
   * BufferGeometry del potenziamento (o undefined se manca).
   */
  applyKit(provider) {
    for (const def of DEFS) {
      const geo = typeof provider === 'function' ? provider(def.id) : provider?.get?.(def.id);
      if (geo) this.kitGeos.set(def.id, geo);
    }
    for (const root of this.active) this._look(root.userData);
    return this.kitGeos.size;
  }

  /** Trova un posto libero sulla terraferma. */
  _spot(holes) {
    for (let i = 0; i < 40; i++) {
      const x = this.rng.range(-MAP.half * 0.82, MAP.half * 0.82);
      const z = this.rng.range(-MAP.half * 0.82, MAP.half * 0.55);
      if (!isSolid(x, z) || isSea(x, z)) continue;
      if (SPAWNS.some((s) => (s.x - x) ** 2 + (s.z - z) ** 2 < 400)) continue;
      if (this.active.some((a) => a.visible && (a.userData.x - x) ** 2 + (a.userData.z - z) ** 2 < 900))
        continue;
      let busy = false;
      for (const h of holes) if (!h.out && (h.x - x) ** 2 + (h.z - z) ** 2 < 900) busy = true;
      if (busy) continue;
      return { x, z };
    }
    return null;
  }

  spawn(holes, now) {
    const slot = this.active.find((a) => !a.visible);
    if (!slot) return null;
    const p = this._spot(holes);
    if (!p) return null;
    // evita di ripetere troppo spesso lo stesso potenziamento
    const pool = DEFS.filter((d) => this.rng() < 0.6 || this.spawned < 3);
    const def = this.rng.pick(pool.length ? pool : DEFS);
    slot.userData.def = def;
    this._look(slot.userData);
    slot.userData.x = p.x;
    slot.userData.z = p.z;
    slot.userData.y = isSea(p.x, p.z) ? MAP.seaLevel + 0.2 : groundY(p.x, p.z);
    slot.userData.life = 17;
    slot.userData.t = 0;
    slot.userData.gem.rotation.set(0, 0, 0);
    slot.visible = true;
    this.spawned++;
    return { def, x: p.x, z: p.z, y: slot.userData.y };
  }

  update(dt, now, holes, hooks) {
    for (const a of this.active) {
      const u = a.userData;
      if (!a.visible) continue;
      u.t += dt;
      u.life -= dt;
      u.gem.rotation.y += dt * 2.0;
      u.gem.rotation.x = Math.sin(u.t * 1.5) * 0.16;
      u.gem.position.y = 1.15 + Math.sin(u.t * 2.2) * 0.17;
      u.ring.rotation.y += dt * 0.7;
      u.ring.scale.setScalar(1 + Math.sin(u.t * 2.6) * 0.09);
      u.beam.rotation.y -= dt * 0.4;
      u.beam.scale.setScalar(1 + Math.sin(u.t * 3.1) * 0.04);
      // anello orbitante: gira attorno alla gemma oscillando
      u.orbit.rotation.set(Math.PI / 2 + Math.sin(u.t * 1.3) * 0.55, u.t * 2.1, 0.3);
      u.orbit.scale.setScalar(1 + Math.sin(u.t * 3.4) * 0.07);
      // lampeggia quando sta per sparire
      const blink = u.life < 4 ? (Math.sin(u.t * 16) > 0 ? 1 : 0.25) : 1;
      u.ring.material.opacity = 0.55 * blink;
      u.beam.material.opacity = 0.09 * blink;
      u.orbit.material.opacity = 0.85 * blink;

      let eaten = false;
      for (const h of holes) {
        if (h.out) continue; // i buchi fuori partita non agganciano nulla
        const reach = h.r * 0.6 + 1.1;
        if ((u.x - h.x) ** 2 + (u.z - h.z) ** 2 < reach * reach) {
          hooks.onPickup(h, u.def, { x: u.x, z: u.z, y: u.y });
          eaten = true;
          break;
        }
      }
      if (eaten || u.life <= 0) a.visible = false;
    }
  }

  clear() {
    for (const a of this.active) a.visible = false;
    this.spawned = 0;
  }
}

/** Stato degli effetti attivi su un buco. */
export function makePowerState() {
  return {
    turbo: 0,
    magnetismo: 0,
    punti: 0,
    gigante: 0,
    scudo: 0,
    ruba: 0,
    gelo: 0,
    tempo: 0,
  };
}

/** Applica un potenziamento a un buco e restituisce la notizia per l'HUD. */
export function applyPower(hole, id, ctx) {
  const p = POWERS[id];
  if (!p) return null;
  const st = (hole.powers ??= makePowerState());
  switch (id) {
    case 'gigante':
      hole.addMass(9);
      return p;
    case 'ruba': {
      const rival = ctx.rivals
        .filter((h) => h !== hole && !h.out)
        .sort((a, b) => b.score - a.score)[0];
      if (!rival) return null;
      const steal = Math.round(rival.score * 0.2);
      rival.score = Math.max(0, rival.score - steal);
      hole.addScore(steal);
      return { ...p, amount: steal, victim: rival.name };
    }
    case 'gelo': {
      const rivals = (ctx.rivals ?? []).filter((h) => h !== hole && !h.out);
      if (!rivals.length) return null;
      const reach = 52 + hole.r * 2.5;
      let targets = rivals.filter((r) => Math.hypot(r.x - hole.x, r.z - hole.z) <= reach);
      if (!targets.length) {
        // nessuno vicino: congela comunque il più vicino, così non si spreca
        targets = [rivals.slice().sort(
          (a, b) => Math.hypot(a.x - hole.x, a.z - hole.z) - Math.hypot(b.x - hole.x, b.z - hole.z)
        )[0]];
      }
      for (const r of targets) {
        if (typeof r.freeze === 'function') r.freeze(p.freeze ?? 4);
        else {
          r.stun = Math.max(r.stun ?? 0, p.freeze ?? 4);
          r.frozen = Math.max(r.frozen ?? 0, p.freeze ?? 4);
        }
      }
      return { ...p, amount: targets.length, victims: targets.map((r) => r.name) };
    }
    case 'tempo':
      return { ...p, amount: p.bonus ?? 8 };
    default:
      st[id] = Math.max(st[id] ?? 0, p.dur);
      return p;
  }
}

export function tickPowers(hole, dt) {
  const st = hole.powers;
  if (!st) return;
  for (const k of ORDER) {
    if (st[k] > 0) st[k] = Math.max(0, st[k] - dt);
  }
}

export const powerList = () => DEFS;
