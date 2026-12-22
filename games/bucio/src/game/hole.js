import * as THREE from 'three';
import { P, c } from '../world/palette.js';
import { clampToBounds, groundY } from '../world/layout.js';
import { makePowerState, tickPowers } from './powerups.js';

export const R0 = 1.15; // raggio iniziale
export const R_MAX = 15.5; // oltre questo si continua a mangiare, non a crescere
const GROWTH = 0.42; // esponente < 0.5 = crescita con rendimenti decrescenti
const BASE_SPEED = 17.5;
const ACCEL = 46;
const DRAG = 4.6;

/** Le fasi della crescita: ognuna sblocca qualcosa. */
export const TIERS = [
  { r: 0, name: 'Ossetto', perk: 'Sei appena caduto dal cielo.' },
  { r: 2.3, name: 'Fame', perk: '+20% punti su tutto.' },
  { r: 4.2, name: 'Attrazione', perk: 'Risucchi roba quasi troppo grande.' },
  { r: 6.6, name: 'Boccone', perk: 'Divori i rivali: 3× il loro punteggio.' },
  { r: 9.6, name: 'Ondata', perk: 'SPAZIO: onda di gravità.' },
  { r: 12.6, name: 'Singolarità', perk: '+50% punti e ondata devastante.' },
];

export const tierOf = (r) => {
  let t = 0;
  for (let i = 1; i < TIERS.length; i++) if (r >= TIERS[i].r) t = i;
  return t;
};

const RIVALS = [
  { name: 'Buco Nero', color: 0x2b2f45 },
  { name: 'Vermezzo', color: 0xd9455f },
  { name: 'Sfregio', color: 0x3f9ecf },
  { name: 'Boccone', color: 0x6bbf59 },
  { name: 'Tunnel', color: 0xc07be0 },
];

const lighten = (hex, k = 0.4) => c(hex).lerp(c(0xffffff), k).getHex();

/**
 * Un buco: disco nero, imbuto a vortice, bordo colorato, disco di
 * accrescimento che gira, bolla di scudo, ghiaccio quando è congelato.
 * Vale sia per il giocatore sia per i rivali IA.
 */
export class Hole {
  constructor(opts) {
    this.isPlayer = !!opts.isPlayer;
    this.name = opts.name;
    this.color = opts.color;
    this.x = opts.x;
    this.z = opts.z;
    this.vx = 0;
    this.vz = 0;
    this.mass = 1;
    this.r = R0;
    this.score = 0;
    this.combo = 0;
    this.comboT = 0;
    this.tier = 0;
    this.invuln = 0;
    this.stun = 0;
    this.frozen = 0;
    this.eaten = 0;
    this.kills = 0;
    this.bestR = R0;
    this.input = { x: 0, y: 0, mag: 0 };
    this.pulse = null;
    this.satiety = 0;
    this.idleT = 0;
    this.powers = makePowerState();
    this.lastVictim = null;
    this.out = false; // divorato in modo definitivo: non torna più in partita
    this.knockout = false; // regola della modalità corrente (la imposta il regista)
    this._spin = 0;
    this._chomp = 0;
    this._tierPop = 0;
    this.skin = null;
    this._accent = this.isPlayer ? 0xffc93c : lighten(this.color, 0.45);
    this._accent2 = this.isPlayer ? 0xef7d6b : this.color;

    this.group = new THREE.Group();
    this.group.position.set(this.x, 0, this.z);
    this._build();
    if (this.isPlayer) this.group.renderOrder = 6;
  }

  _build() {
    const g = this.group;

    // La buca: nero piatto, quasi nero, non illuminato.
    const pitGeo = new THREE.CircleGeometry(1.0, 28);
    const pp = pitGeo.attributes.position;
    const pc = new Float32Array(pp.count * 3);
    const mid = new THREE.Color(0x0a0710);
    const edge = new THREE.Color(0x241a26);
    const pitCol = new THREE.Color();
    for (let i = 0; i < pp.count; i++) {
      const t = Math.min(1, Math.hypot(pp.getX(i), pp.getY(i)));
      pitCol.copy(mid).lerp(edge, Math.pow(t, 1.6));
      pc[i * 3] = pitCol.r;
      pc[i * 3 + 1] = pitCol.g;
      pc[i * 3 + 2] = pitCol.b;
    }
    pitGeo.setAttribute('color', new THREE.BufferAttribute(pc, 3));
    const pit = new THREE.Mesh(
      pitGeo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        fog: false,
        toneMapped: false,
        side: THREE.DoubleSide,
        // il terreno ha piccoli rilievi: senza offset spunterebbe dentro la buca
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -16,
      })
    );
    pit.rotation.x = -Math.PI / 2;
    pit.position.y = 0.09;
    pit.renderOrder = 5;
    this.pit = pit;
    g.add(pit);

    // Imbuto: cilindro aperto con spicchi a spirale (il "vortice").
    const geo = new THREE.CylinderGeometry(1.0, 0.12, 1.5, 18, 2, true);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const deep = c(0x000000);
    const rim = c(0x2a2233);
    const col = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 1.5 + 0.5; // 0 dentro, 1 fuori
      const a = Math.atan2(pos.getZ(i), pos.getX(i));
      const swirl = 0.5 + 0.5 * Math.sin(a * 3 + y * 7.5);
      col.copy(deep).lerp(rim, Math.pow(y, 2.2) * (0.55 + swirl * 0.75));
      cols[i * 3] = col.r;
      cols[i * 3 + 1] = col.g;
      cols[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    this.funnel = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.BackSide,
        transparent: true,
        opacity: 0.97,
      })
    );
    this.funnel.position.y = -0.72;
    this.funnel.renderOrder = 4;
    g.add(this.funnel);

    // Rim: terra smossa colorata, così distingui subito chi è chi.
    const rimMat = new THREE.MeshLambertMaterial({
      color: this.isPlayer ? c(0x4a3b30) : c(this.color),
      flatShading: true,
    });
    this.rim = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.1, 4, 24), rimMat);
    this.rim.rotation.x = -Math.PI / 2;
    this.rim.position.y = 0.07;
    this.rim.castShadow = true;
    this.rim.receiveShadow = true;
    g.add(this.rim);

    // Disco di accrescimento: due archi luminosi che girano in senso opposto.
    const diskGeoA = new THREE.RingGeometry(1.13, 1.38, 36, 1, 0, Math.PI * 1.45).rotateX(-Math.PI / 2);
    const diskGeoB = new THREE.RingGeometry(1.36, 1.62, 36, 1, Math.PI * 0.7, Math.PI * 1.15).rotateX(-Math.PI / 2);
    this.diskA = new THREE.Mesh(
      diskGeoA,
      new THREE.MeshBasicMaterial({
        color: this._accent,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.diskA.position.y = 0.05;
    this.diskA.renderOrder = 4;
    this.diskB = new THREE.Mesh(
      diskGeoB,
      new THREE.MeshBasicMaterial({
        color: this._accent2,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.diskB.position.y = 0.06;
    this.diskB.renderOrder = 4;
    g.add(this.diskA, this.diskB);

    // Alone del livello: compare da Attrazione in su e pulsa.
    this.aura = new THREE.Mesh(
      new THREE.RingGeometry(1.02, 1.12, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: this._accent,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.aura.position.y = 0.08;
    this.aura.renderOrder = 4;
    this.aura.visible = false;
    g.add(this.aura);

    // Ghiaccio: anello azzurro quando il buco è congelato dal potenziamento.
    this.freezeRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.07, 4, 24),
      new THREE.MeshBasicMaterial({ color: 0xbfefff, transparent: true, opacity: 0.9 })
    );
    this.freezeRing.rotation.x = -Math.PI / 2;
    this.freezeRing.position.y = 0.12;
    this.freezeRing.visible = false;
    g.add(this.freezeRing);

    // Bolla dello scudo: sfera trasparente + reticolo, solo quando shielded.
    this.bubble = new THREE.Group();
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(1.08, 16, 10),
      new THREE.MeshBasicMaterial({
        color: 0x8fd8ff,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const lattice = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.1, 1),
      new THREE.MeshBasicMaterial({
        color: 0xc8f0ff,
        wireframe: true,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      })
    );
    shell.position.y = 0.08;
    lattice.position.y = 0.08;
    this.bubble.add(shell, lattice);
    this.shell = shell;
    this.lattice = lattice;
    this.bubble.visible = false;
    g.add(this.bubble);

    // Ombra di contatto: anello scuro attorno alla buca.
    const shade = new THREE.Mesh(
      new THREE.RingGeometry(1.0, 1.2, 24),
      new THREE.MeshBasicMaterial({
        color: 0x120c04,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      })
    );
    shade.rotation.x = -Math.PI / 2;
    shade.position.y = 0.075;
    g.add(shade);
    this.shade = shade;
  }

  /**
   * Applica una skin (colori di bordo, vortice e dischi). Il giocatore usa le
   * skin sbloccate nella progressione; i rivali restano del loro colore.
   */
  setSkin(skin) {
    this.skin = skin ?? null;
    const rim = skin?.rim ?? (this.isPlayer ? 0x4a3b30 : this.color);
    this._accent = skin?.accent ?? (this.isPlayer ? 0xffc93c : lighten(this.color, 0.45));
    this._accent2 = skin?.accent2 ?? (this.isPlayer ? 0xef7d6b : this.color);
    this.rim.material.color.set(rim);
    this.diskA.material.color.set(this._accent);
    this.diskB.material.color.set(this._accent2);
    this.aura.material.color.set(this._accent);
    this.shell.material.color.set(this._accent2);
    this.lattice.material.color.set(this._accent);
    return this;
  }

  get speed() {
    const turbo = this.powers.turbo > 0 ? 1.85 : 1;
    return BASE_SPEED * Math.pow(R0 / this.r, 0.26) * turbo;
  }

  get massRatio() {
    return this.mass;
  }

  /**
   * Cosa può inghiottire: un po' meno del proprio raggio (altrimenti un
   * oggetto grande quanto te resterebbe incastonato), e un po' di più dal
   * livello 3 grazie all'attrazione. Unica fonte di verità: IA e fisica
   * devono usare la stessa regola, altrimenti si gira intorno a un palazzo
   * che non potrà mai mangiare.
   */
  get eatReach() {
    const magnet = this.powers.magnetismo > 0 ? 1.7 : 1;
    const sing = this.tier >= 5 ? 1.1 : 1;
    return this.r * 0.95 * (this.tier >= 2 ? 1.16 : 1) * magnet * sing;
  }

  /** Un buco saturo non si allarga più: è un tetto, non un bug. */
  get saturated() {
    return this.r >= R_MAX - 0.01;
  }

  get pulseReady() {
    return this.tier >= 4;
  }

  /**
   * Moltiplicatore punti: +20% dal livello 2, +50% da Singolarità, ma metà
   * punti quando il buco è già saturo — a quel punto la partita si decide tra
   * rivali, non a spazzare.
   */
  get scoreMul() {
    const fame = this.tier >= 1 ? 1.2 : 1;
    const sing = this.tier >= 5 ? 1.5 : 1;
    const golden = this.powers.punti > 0 ? 2 : 1;
    return (this.saturated ? fame * sing * 0.55 : fame * sing) * golden;
  }

  /** Lo scudo rende intoccabile: nessun buco più grosso può divorarti. */
  get shielded() {
    return this.powers.scudo > 0;
  }

  /** Un morso con bocca piena: anima il bordo e il disco. */
  chomp(strength = 1) {
    this._chomp = Math.max(this._chomp, Math.min(0.24, 0.16 * strength));
  }

  /** Congela il buco (potenziamento Gelo): non si muove per `sec` secondi. */
  freeze(sec = 4) {
    this.stun = Math.max(this.stun, sec);
    this.frozen = Math.max(this.frozen, sec);
    return this;
  }

  /** È ancora in partita? */
  get alive() {
    return !this.out;
  }

  /**
   * Divorato per sempre: sparisce dalla mappa e da tutte le regole. Il
   * punteggio resta congelato (serve alla classifica finale), il resto no.
   */
  eliminate() {
    if (this.out) return false;
    this.out = true;
    this.pulse = null;
    this.input.x = 0;
    this.input.y = 0;
    this.input.mag = 0;
    this.vx = 0;
    this.vz = 0;
    this.breakCombo();
    this.resetPowers();
    this.group.visible = false;
    return true;
  }

  /** Torna in partita (nuova partita, nuovo tema). */
  comeBack() {
    this.out = false;
    this.group.visible = true;
  }

  resetPowers() {
    this.powers = makePowerState();
  }

  addMass(m) {
    this.mass += m;
    this.r = Math.min(R_MAX, R0 * Math.pow(this.mass, GROWTH));
    this.bestR = Math.max(this.bestR, this.r);
  }

  addScore(pts) {
    this.score += Math.round(pts * this.scoreMul);
  }

  bumpCombo() {
    this.comboT = 1.5;
    this.combo = Math.min(this.combo + 1, 50);
    return this.combo;
  }

  breakCombo() {
    this.combo = 0;
    this.comboT = 0;
  }

  firePulse() {
    if (!this.pulseReady || this.pulse) return false;
    this.pulse = {
      t: 0,
      dur: 0.85,
      r: this.r,
      x: this.x,
      z: this.z,
      boost: this.tier >= 5 ? 1.35 : 1,
    };
    this.justPulsed = true;
    return true;
  }

  knock(dx, dz, power = 1) {
    const len = Math.hypot(dx, dz) || 1;
    this.vx += (dx / len) * 26 * power;
    this.vz += (dz / len) * 26 * power;
  }

  update(dt, now) {
    tickPowers(this, dt);
    const inp = this.input;
    const mag = this.stun > 0 ? 0 : Math.min(1, inp.mag);
    const dirx = inp.mag > 0.06 ? inp.x / Math.max(0.06, inp.mag) : 0;
    const dirz = inp.mag > 0.06 ? inp.y / Math.max(0.06, inp.mag) : 0;

    const acc = ACCEL * mag;
    this.vx += dirx * acc * dt;
    this.vz += dirz * acc * dt;
    const drag = Math.exp(-DRAG * dt);
    this.vx *= drag;
    this.vz *= drag;

    // mai più veloce della velocità massima
    const sp = Math.hypot(this.vx, this.vz);
    const max = this.speed;
    if (sp > max) {
      this.vx = (this.vx / sp) * max;
      this.vz = (this.vz / sp) * max;
    }

    this.x += this.vx * dt;
    this.z += this.vz * dt;
    clampToBounds(this);

    if (this.invuln > 0) this.invuln -= dt;
    if (this.stun > 0) this.stun -= dt;
    if (this.frozen > 0) this.frozen -= dt;
    if (this._chomp > 0) this._chomp = Math.max(0, this._chomp - dt);
    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.combo = 0;
    }
    if (this.pulse) {
      this.pulse.t += dt;
      if (this.pulse.t >= this.pulse.dur) this.pulse = null;
    }

    const prevTier = this.tier;
    this.tier = tierOf(this.r);
    this.newTier = this.tier > prevTier ? this.tier : 0;
    if (this.newTier) this._tierPop = 1;

    // Animazione
    const moving = Math.min(1.4, sp / 16);
    this._spin += dt * (1.25 + (this.powers.turbo > 0 ? 1.6 : 0) + moving * 0.8);
    if (this._tierPop > 0) this._tierPop = Math.max(0, this._tierPop - dt * 1.6);
    const s = this.r;
    // "boccone": il buco si allarga di scatto quando inghiotte qualcosa
    const chompK = this._chomp > 0 ? Math.sin((1 - this._chomp / 0.24) * Math.PI) * 0.06 : 0;
    const pop = 1 + Math.sin(this._tierPop * Math.PI) * 0.1;
    this.group.position.set(this.x, groundY(this.x, this.z) + 0.01, this.z);
    this.group.scale.setScalar(s * (1 + chompK) * pop);
    this.funnel.rotation.y = this._spin * 1.4;
    const wob = 1 + Math.sin(this._spin * 5) * 0.015 + (this.stun > 0 ? Math.sin(this._spin * 26) * 0.05 : 0);
    this.rim.scale.set(wob, wob, 1);
    this.pit.scale.setScalar(1 + Math.sin(this._spin * 3) * 0.012 + chompK * 0.3);

    // dischi di accrescimento: girano in senso opposto e si accendono col turbo
    const powered = this.powers.turbo > 0 || this.tier >= 4 ? 1 : 0.75;
    const flick = 0.82 + 0.18 * Math.sin(this._spin * 6.3);
    this.diskA.rotation.y = -this._spin * 1.15;
    this.diskB.rotation.y = this._spin * 0.85;
    this.diskA.material.opacity = 0.62 * powered * flick;
    this.diskB.material.opacity = 0.5 * powered * (0.9 + 0.1 * Math.sin(this._spin * 4.1));
    this.diskA.scale.setScalar(1 + Math.sin(this._spin * 2.4) * 0.035);
    this.diskB.scale.setScalar(1 + Math.sin(this._spin * 2.4 + 1.2) * 0.035);

    // alone del livello
    const auraOn = this.tier >= 2;
    this.aura.visible = auraOn;
    if (auraOn) {
      const tierK = 0.2 + (this.tier - 2) * 0.07;
      this.aura.material.opacity = tierK * (0.7 + 0.3 * Math.sin(this._spin * 4.2)) + this._tierPop * 0.5;
      this.aura.rotation.y = -this._spin * 0.6;
      const auraS = 1 + Math.sin(this._spin * 3.1) * 0.03 + this._tierPop * 0.4;
      this.aura.scale.setScalar(auraS);
    }

    // ghiaccio
    const frozenOn = this.frozen > 0;
    this.freezeRing.visible = frozenOn;
    if (frozenOn) {
      this.freezeRing.rotation.z = this._spin * 2.2;
      this.freezeRing.material.opacity = 0.65 + 0.25 * Math.sin(this._spin * 9);
      this.rim.material.emissive.setHex(0x1c4f6e);
    } else if (this.rim.material.emissive.getHex() !== 0) {
      this.rim.material.emissive.setHex(0x000000);
    }

    // scudo
    const shielded = this.shielded;
    this.bubble.visible = shielded;
    if (shielded) {
      this.bubble.rotation.y += dt * 0.9;
      this.shell.material.opacity = 0.14 + 0.06 * Math.sin(this._spin * 5);
      this.lattice.material.opacity = 0.28 + 0.12 * Math.sin(this._spin * 5 + 1);
      const pulse = 1 + Math.sin(this._spin * 4.5) * 0.03;
      this.bubble.scale.setScalar(pulse);
    }

    if (this.invuln > 0) {
      const f = 0.55 + 0.45 * Math.sin(this._spin * 22);
      this.pit.material.opacity = f;
      this.pit.material.transparent = true;
    } else if (this.pit.material.transparent) {
      this.pit.material.transparent = false;
      this.pit.material.opacity = 1;
    }
  }

  /** La testa del buco insegue il puntatore del mouse. */
  steerTo(tx, tz) {
    const dx = tx - this.x;
    const dz = tz - this.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.6) {
      this.input.mag = 0;
      return;
    }
    this.input.x = dx;
    this.input.y = dz;
    this.input.mag = Math.min(1, d / 3);
  }

  dispose() {
    this.group.removeFromParent();
  }
}

export { RIVALS };

/** Crea il buco del giocatore e i quattro rivali, sparpagliati. */
export function createHoles(spawns) {
  const holes = [];
  const start = spawns[0];
  holes.push(
    new Hole({ isPlayer: true, name: 'Tu', color: P.stoneDark, x: start.x, z: start.z })
  );
  const picks = [...RIVALS];
  for (let i = 0; i < 4; i++) {
    const info = picks[i];
    const s = spawns[1 + i];
    holes.push(
      new Hole({
        name: info.name,
        color: info.color,
        x: s.x,
        z: s.z,
      })
    );
  }
  return holes;
}
