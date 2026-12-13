/* Pocket Tails: an Actor is a pet in the world: a model (Blender GLB or the procedural stand-in) plus movement, a small autonomy
   brain (wander, sit, sniff, groom, nap, sulk...), expressions and a thought bubble. It never touches the simulation numbers:
   the game loop tells it what to do and reads back events. */
import { THREE, blobShadow, damp, dampAngle } from './gfx.js';
import { mood as moodOf } from './sim.js';
import { breedById } from './data.js';

const V = THREE.Vector3;
const tmp = new V();

export class Actor {
  constructor(pet, model, opts = {}) {
    this.pet = pet; this.model = model; this.species = pet.species;
    this.group = new THREE.Group(); this.group.name = 'actor_' + pet.id;
    this.group.add(model.root);
    this.shadow = blobShadow(0.75, 1.0); this.group.add(this.shadow);
    this.x = opts.x ?? 0; this.z = opts.z ?? 0; this.heading = opts.heading ?? 0; this.speed = 0;
    this.bounds = opts.bounds || { x0: -1.5, x1: 1.5, z0: -1.4, z1: 1.3 };
    this.mode = 'idle'; this.timer = 1 + Math.random() * 2; this.clip = 'idle';
    this.goal = null; this.then = null; this.run = false; this.cmd = null; this.cmdT = 0; this.cmdThen = null;
    this.bubble = null; this.bubbleCd = 4 + Math.random() * 4; this.blinkT = 2 + Math.random() * 3; this.blink = 0;
    this.held = false; this.attention = 0; this.look = null; this.lookT = 0;
    this.events = []; this.lastMood = null; this.excite = 0; this.autonomy = true; this.hop = 0;
    this.applyLook();
  }
  get size() { return this.model.size || 1; }
  applyLook() {
    const b = breedById(this.pet.species, this.pet.breed);
    const c = this.pet.coat; this.model.setLook({ coat: { base: c.base, patch: c.patch, cream: c.cream || b.coat.cream }, pattern: Number.isInteger(c.pattern) ? c.pattern : b.pattern, morph: b.morph, size: b.size * 1.4 });
    this.pitch = b.pitch;
    this.syncPlace();
  }
  syncPlace() { this.group.position.set(this.x, 0, this.z); this.group.rotation.y = this.heading; }
  /* heading 0 faces -z. A direction (dx, dz) has heading atan2(-dx, -dz). */
  static headingTo(dx, dz) { return Math.atan2(-dx, -dz); }

  say(emoji, secs = 2.4) { this.bubble = { emoji, t: secs }; }
  playClip(name, { then = null, fade = 0.15, restart = false } = {}) { this.model.play(name, { fade, restart }); this.clip = name; this.cmdThen = then; }
  /** Walk (or run) to a point, then call `then`. */
  goTo(x, z, then = null, run = false) {
    this.goal = { x: Math.min(this.bounds.x1, Math.max(this.bounds.x0, x)), z: Math.min(this.bounds.z1, Math.max(this.bounds.z0, z)) };
    this.then = then; this.run = run; this.mode = 'goto'; this.cmd = null;
  }
  /** Plays a one-shot clip and returns to idle (or calls then) when it finishes. */
  perform(clip, then = null, hold = 0) {
    this.mode = 'cmd'; this.cmd = clip; this.cmdT = 0; this.cmdHold = hold; this.cmdThen = then; this.goal = null;
    this.model.play(clip, { fade: 0.12, restart: true }); this.clip = clip;
  }
  /** Stays in a looping clip until stop() (eating, sleeping, being brushed...). */
  hold(clip, then = null) { this.mode = 'hold'; this.cmd = clip; this.goal = null; this.cmdThen = then; this.model.play(clip, { fade: 0.2 }); this.clip = clip; }
  release() { if (this.mode === 'hold' || this.mode === 'cmd') { this.mode = 'idle'; this.timer = 0.4; this.cmd = null; } }
  face(x, z) { this.faceTo = { x, z }; }
  headWorld(out) { return this.model.jointWorld('head', out); }
  bodyWorld(out) { return this.model.jointWorld('chest', out); }

  react(kind) {                                    // short feedback: expression + sound event
    if (kind === 'happy') { this.excite = 1.6; this.say('💖', 1.8); }
    this.events.push(kind);
  }

  chooseNext() {
    const m = moodOf(this.pet);
    const dog = this.species === 'dog';
    if (this.pet.sleeping) { this.hold('sleep'); return; }
    if (m.key === 'sulky') { this.mode = 'idle'; this.timer = 4 + Math.random() * 3; this.model.play('sulk'); this.clip = 'sulk'; return; }
    const r = Math.random();
    if (r < 0.42) { // wander
      const a = Math.random() * 6.28, d = 0.5 + Math.random() * 1.2;
      this.goTo(this.x + Math.cos(a) * d, this.z + Math.sin(a) * d, null, false);
    } else if (r < 0.58) { this.mode = 'idle'; this.timer = 3 + Math.random() * 3; this.model.play('sit'); this.clip = 'sit'; this.sitQueue = true; }
    else if (r < 0.72) { this.perform('sniff', null, 2 + Math.random() * 2); }
    else if (r < 0.84) { if (dog) this.perform('stretch'); else this.perform('groom', null, 3); }
    else if (r < 0.92) { this.mode = 'idle'; this.timer = 2 + Math.random() * 2; this.model.play('idle'); this.clip = 'idle'; this.look = { x: (Math.random() - 0.5) * 3, z: (Math.random() - 0.5) * 3 }; this.lookT = 2; }
    else { this.perform('happy', null, 1.4); }
  }

  update(dt, ctx = {}) {
    const m = this.model, pet = this.pet;
    // mood driven expression + bubble
    const md = moodOf(pet);
    this.excite = Math.max(0, this.excite - dt);
    const happyT = this.excite > 0 ? 1 : md.key === 'ecstatic' ? 0.9 : md.key === 'happy' ? 0.45 : 0;
    this.happyV = damp(this.happyV || 0, happyT, 6, dt);
    m.setExpr('happy', pet.sleeping ? 0 : this.happyV);
    const sad = md.key === 'sulky' ? 0.35 : 0;
    this.sadV = damp(this.sadV || 0, sad, 4, dt);
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blink = 1; this.blinkT = 2 + Math.random() * 4; }
    this.blink = Math.max(0, this.blink - dt * 9);
    m.setExpr('blink', pet.sleeping ? 1 : this.blink);
    m.setExpr('eyesClosed', this.sadV);
    // mouth open while a speak/eat clip is playing
    m.setExpr('mouth', this.clip === 'speak' ? 0.9 : this.clip === 'eat' ? 0.3 + 0.25 * Math.sin(performance.now() * 0.012) : this.clip === 'sleep' ? 0 : (this.clip === 'happy' ? 0.5 : 0));
    // thought bubbles from needs
    this.bubbleCd -= dt;
    if (this.bubble) { this.bubble.t -= dt; if (this.bubble.t <= 0) this.bubble = null; }
    if (!this.bubble && this.bubbleCd <= 0 && !pet.sleeping && !this.held) {
      this.bubbleCd = 6 + Math.random() * 6;
      if (md.key === 'wants' || md.key === 'sulky' || md.key === 'sleepy') this.say({ hunger: '🍖', thirst: '💧', clean: '🫧', energy: '💤', fun: '🎾' }[md.need] || '❔', 3);
      else if (md.key === 'ecstatic') this.say(Math.random() < 0.5 ? '💖' : '✨', 2.2);
    }
    if (pet.sleeping && this.mode !== 'hold') { this.hold('sleep'); }
    if (!pet.sleeping && this.clip === 'sleep' && this.mode === 'hold') { this.release(); }

    // behaviour
    const prevClipDone = m.clipDone;
    if (this.mode === 'idle') {
      this.timer -= dt;
      if (this.sitQueue && m.cur === 'sit' && m.clipDone) { m.play('sitidle'); this.clip = 'sitidle'; this.sitQueue = false; }
      if (this.look) { this.lookT -= dt; if (this.lookT <= 0) this.look = null; }
      if (this.timer <= 0 && this.autonomy) this.chooseNext();
    } else if (this.mode === 'goto' && this.goal) {
      const dx = this.goal.x - this.x, dz = this.goal.z - this.z, d = Math.hypot(dx, dz);
      const sp = this.run ? 1.7 : 0.62;
      if (d < 0.07) {
        this.speed = 0; const cb = this.then; this.then = null; this.goal = null; this.mode = 'idle'; this.timer = 0.6 + Math.random();
        m.play('idle'); this.clip = 'idle'; if (cb) cb(this);
      } else {
        const want = Math.min(sp, d * 5 + 0.2);
        this.speed = damp(this.speed, want, 8, dt);
        const h = Actor.headingTo(dx, dz);
        this.heading = dampAngle(this.heading, h, 9, dt);
        const f = Math.max(0, Math.cos(this.heading - h));
        this.x += (dx / d) * this.speed * dt * (0.4 + 0.6 * f); this.z += (dz / d) * this.speed * dt * (0.4 + 0.6 * f);
        const wantClip = this.run ? 'run' : 'walk';
        if (this.clip !== wantClip) { m.play(wantClip, { fade: 0.2 }); this.clip = wantClip; }
        m.speed = this.run ? 0.8 + this.speed * 0.25 : 0.55 + this.speed * 0.9;
      }
    } else if (this.mode === 'cmd') {
      this.cmdT += dt;
      const meta = m.clipLoops ? m.clipLoops(this.cmd) : null;
      const done = (m.clipDone && !(meta === true)) || (meta === true && this.cmdT >= (this.cmdHold || 2));
      if (done && this.cmdT >= (this.cmdHold || 0)) {
        const stay = ['sit', 'dead'].includes(this.cmd);
        const cb = this.cmdThen; this.cmdThen = null;
        if (stay && !cb) { this.mode = 'idle'; this.timer = 1.6; this.sitQueue = this.cmd === 'sit'; this.clip = this.cmd; }
        else { this.mode = 'idle'; this.timer = 0.5 + Math.random(); m.play('idle', { fade: 0.25 }); this.clip = 'idle'; }
        if (cb) cb(this);
      }
    } else if (this.mode === 'hold') { /* waits for release() */ }
    if (this.mode !== 'goto') { this.speed = damp(this.speed, 0, 10, dt); m.speed = 1; }
    // turning to face something
    if (this.faceTo && this.mode !== 'goto') {
      const h = Actor.headingTo(this.faceTo.x - this.x, this.faceTo.z - this.z);
      this.heading = dampAngle(this.heading, h, 6, dt);
    } else if (this.look && this.mode === 'idle') {
      const h = Actor.headingTo(this.look.x - this.x, this.look.z - this.z); this.heading = dampAngle(this.heading, h, 2, dt);
    }
    // keep inside, separate from friends
    const b = this.bounds;
    this.x = Math.min(b.x1, Math.max(b.x0, this.x)); this.z = Math.min(b.z1, Math.max(b.z0, this.z));
    if (ctx.others) for (const o of ctx.others) {
      if (o === this) continue;
      const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz), min = 0.55;
      if (d < min && d > 1e-4) { const push = (min - d) * 0.5 * Math.min(1, dt * 6); this.x += (dx / d) * push; this.z += (dz / d) * push; }
    }
    this.syncPlace();
    m.update(dt);
    this.shadow.scale.set(1 + (this.model.size || 1) * 0.1, 1, 1);
    this.shadow.position.set(0, 0.012, 0.02);
  }
}
