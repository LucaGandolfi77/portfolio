/* Puts bodies on what the simulation knows: the hero, the enemies, the souls. */
import * as T from '../../vendor/three.js';
import { Actor } from '../gfx/models.js';
import { NPC, foeLook } from './cast.js';
import { moveOf, P, weaponOf, wrap } from '../sim/combat.js';

const v = new T.Vector3();
const turn = (a, b, k) => a + wrap(b - a) * k;
/* a blow lands at second 1.0 of its clip, follows through to 1.4 and recovers by 2.4 */
const LAND = 1, DONE = 1.4, END = 2.35;
const phase = (t, w, a, r, from) => (t < w ? from + (LAND - from) * Math.pow(t / w, 0.85) : t < w + a ? LAND + (DONE - LAND) * (t - w) / a : DONE + (END - DONE) * Math.min(1, (t - w - a) / r));

export function createActors({ scene, lib, stage }) {
  let hero = null, foes = new Map(), souls = [], extras = [];
  const heroState = { yaw: 0, x: 0, z: 0, sp: 0, dir: 0, y: 0 };
  const light = (a, x, y, z) => { const c = stage.s.torch(x, y + 1.1, z, null); a.u.uTorch.value.setRGB(c[0] * 0.8, c[1] * 0.8, c[2] * 0.8); };

  function load(J) {
    clear();
    hero = lib.actor('hero'); scene.add(hero.root);
    heroState.yaw = J.p.yaw; heroState.x = J.p.x; heroState.z = J.p.z; heroState.y = J.p.y; heroState.sp = 0;
    for (const n of J.npcs) souls.push(soul(n, J));
    for (const e of J.zone.extras || []) { const s = soul({ ...e, id: e.look, y: e.y || 0 }, J); s.extra = e; }
  }
  function soul(n, J) {
    const d = NPC[n.look || n.id] || NPC.soul_m, s = { n, d, actors: [], props: [] };
    const y = n.y ?? 0;
    for (const q of d.pair || [d]) {
      const a = lib.actor(q.model, { scale: (d.scale || 1) * (n.scale || 1), ghost: d.ghost || 0, tint: n.tint || null }); a.u.uGlow.value = 0.08;
      const c = Math.cos(n.yaw || 0), k = Math.sin(n.yaw || 0), ox = q.x || 0, oz = -(d.back || 0);
      a.root.position.set(n.x + ox * c + oz * k, y + (d.lift || 0), n.z - ox * k + oz * c); a.root.rotation.y = (n.yaw || 0) + (q.yaw || 0);
      a.base = n.clip || q.clip || d.clip; a.play(a.base, { from: Math.random() * 2 }); a.update(0); light(a, n.x, y, n.z);
      scene.add(a.root); s.actors.push(a);
    }
    if (d.prop) { const m = new T.Mesh(lib.props[d.prop], stage.mats.matLoose); m.position.set(n.x, y, n.z); m.rotation.y = n.yaw || 0; m.castShadow = m.receiveShadow = true; scene.add(m); s.props.push(m); }
    if (d.flame) stage.s.flame(n.x, y + 0.1, n.z, 2.6, [1.2, 1, 0.7]);
    if (n.extra) extras.push(s);
    void J;
    return s;
  }
  function clear() {
    hero?.dispose(); hero = null;
    for (const f of foes.values()) f.a.dispose();
    foes.clear();
    for (const s of [...souls, ...extras]) { s.actors.forEach(a => a.dispose()); s.props.forEach(m => m.removeFromParent()); }
    souls = []; extras = [];
  }

  /* --------------------------------------------------------------- hero */
  const HERO_CLIP = { khopesh: ['light1', 'light2', 'light3'], glaive: ['thrust', 'sweep'], twin: ['light1', 'light2', 'light3', 'light2'], bow: ['shoot'] };
  function gear(J) {
    const s = J.state, w = s.weapon, rest = J.p.state === 'flask' || J.p.state === 'spell';
    hero.hold('R', w === 'glaive' ? 'w_glaive' : w === 'bow' ? null : 'w_khopesh');
    hero.hold('L', w === 'bow' ? 'w_bow' : w === 'twin' ? 'w_khopesh' : s.leftHand === 'papyrus' ? 'w_scroll' : 'w_buckler');
    void rest;
  }
  function stepHero(J, dt, view) {
    const p = J.p, h = heroState, a = hero, k = Math.min(1, dt * 20);
    const vx = (p.x - h.x) / Math.max(dt, 1e-3), vz = (p.z - h.z) / Math.max(dt, 1e-3), jump = Math.hypot(p.x - h.x, p.z - h.z) > 2.5;
    const sp = jump ? 0 : Math.hypot(vx, vz); h.sp += (sp - h.sp) * Math.min(1, dt * 14);
    h.x = p.x; h.z = p.z; h.y = jump || Math.abs(p.y - h.y) > 1 ? p.y : h.y + (p.y - h.y) * Math.min(1, dt * 16);
    gear(J);
    const st = p.state, mv = moveOf(p), W = weaponOf(p);
    let yaw = p.yaw;
    if (st === 'dodge') { yaw = Math.atan2(p.dodgeX, p.dodgeZ); a.scrub('roll', 0.02 + 0.6 * Math.min(1, p.t / P.dodge.dur), 0.04); }
    else if (st === 'light') { const c = HERO_CLIP[W === undefined ? 'khopesh' : p.weapon] || HERO_CLIP.khopesh; a.scrub(c[p.combo % c.length], phase(p.t, mv.windup, mv.active, mv.recover * 1.5, 0.62), 0.06); }
    else if (st === 'heavy') a.scrub(mv.shot ? 'shoot' : mv.whirl ? 'whirl' : 'heavy', phase(p.t, mv.windup, mv.active, mv.recover * 1.4, 0.2), 0.09);
    else if (st === 'leap') a.scrub(mv.shot ? 'shoot' : 'leap', phase(p.t, mv.windup, mv.active, mv.recover * 1.3, 0.35), 0.05);
    else if (st === 'riposte') a.scrub('thrust', phase(p.t, P.riposte.windup, P.riposte.active, P.riposte.recover * 1.3, 0.55), 0.04);
    else if (st === 'parry') a.scrub('parry', Math.min(0.5, p.t * 1.1 + 0.05), 0.04);
    else if (st === 'spell') a.scrub('cast', p.t / P.spell.dur * 1.3, 0.08);
    else if (st === 'flask') a.scrub('drink', p.t / P.flask.dur * 1.4, 0.12);
    else if (st === 'hitstun') p.stunDur > 0.6 ? a.scrub('stagger', p.t * 1.3, 0.05) : a.scrub('hit', p.t, 0.03);
    else if (st === 'dead') a.scrub('death', p.t, 0.08);
    else if (J.sitting) a.play('kneel', { loop: false });
    else {
      const mvAng = Math.atan2(vx, vz), off = h.sp > 0.5 ? wrap(mvAng - p.yaw) : 0, back = Math.abs(off) > 1.9;
      /* walk sideways or backwards when the eyes stay on somebody */
      const lean = back ? wrap(off + Math.PI) : off; h.dir += (Math.max(-1.1, Math.min(1.1, (p.lock || st === 'guard') ? lean : 0)) - h.dir) * Math.min(1, dt * 10);
      const s = back ? -1 : 1;
      if (st === 'guard') h.sp > 0.4 ? a.play('guardwalk', { speed: s * Math.max(0.6, h.sp / 1.7), fade: 0.12 }) : a.play('guard', { fade: 0.1 });
      else if (h.sp > 3.1) a.play('run', { speed: s * h.sp / 4.4, fade: 0.14 });
      else if (h.sp > 0.35) a.play('walk', { speed: s * h.sp / 1.7, fade: 0.14 });
      else a.play(p.lock || J.boss || J.enemies.some(e => e.aggro && e.alive && !e.def.passive) ? 'ready' : 'idle', { fade: 0.25 });
      yaw = p.yaw + h.dir;
    }
    h.yaw = turn(h.yaw, yaw, st === 'dodge' ? 1 : k);
    a.root.position.set(p.x, h.y - (p.sink || 0) * 1.1, p.z); a.root.rotation.y = h.yaw;
    a.u.uFlash.value = Math.max(0, a.u.uFlash.value - dt * 6);
    a.root.visible = view !== 'hidden';
    if (a.bones.head) a.bones.head.userData.first = view === 'first';
    light(a, p.x, p.y, p.z);
    a.update(dt);
    if (view === 'first') a.bones.head.scale.setScalar(0.001); else if (a.bones.head.scale.x < 1) a.bones.head.scale.setScalar(1);
  }

  /* --------------------------------------------------------------- enemies */
  function body(e) {
    const d = foeLook(e.def);
    if (!lib.ready(d.model)) return null;
    const a = lib.actor(d.model, { scale: d.scale * (e.def.scale || 1), ghost: d.ghost || 0, tint: e.def.tint || null });
    scene.add(a.root);
    const f = { a, d, x: e.x, z: e.z, sp: 0, seen: true, dis: 0, skip: Math.random() };
    foes.set(e, f);
    return f;
  }
  function clipFor(e, f, atk) { const n = f.d.moves[atk.name] || atk.clip; if (n && f.a.has(n)) return n; const h = f.a.has('heavy'); return atk.kind === 'slam' || atk.kind === 'pulse' ? (h ? 'slam' : 'quake') : atk.kind === 'volley' || atk.kind === 'beam' ? (h ? 'cast' : 'spit') : h ? 'light1' : 'bite'; }
  function stepFoe(J, e, f, dt, cam) {
    const a = f.a, d = f.d, def = e.def;
    const dx = e.x - f.x, dz = e.z - f.z, sp = Math.hypot(dx, dz) / Math.max(dt, 1e-3); f.sp += ((sp > 30 ? 0 : sp) - f.sp) * Math.min(1, dt * 10); f.x = e.x; f.z = e.z;
    const far = Math.hypot(e.x - cam.x, e.z - cam.z), hide = e.submerged || far > 75;
    a.root.visible = !hide;
    if (hide) return;
    const st = e.state, atk = e.attack;
    if (!e.alive && st !== 'yield') { a.scrub('death', e.t, 0.08); if (e.t > 1.7) f.dis = Math.min(1.05, (e.t - 1.7) * 0.6); }
    else if (st === 'windup') { const c = clipFor(e, f, atk), w = atk.windup * (e.phase > 1 ? 0.85 : 1) * J.p.rules.windup + (e.hold || 0); a.scrub(c, 0.12 + 0.74 * Math.min(1, Math.pow(e.t / w, 0.8)) + (e.t / w > 0.88 ? (e.t / w - 0.88) * 0.9 : 0), 0.12); }
    else if (st === 'active') { const c = clipFor(e, f, atk), h = atk.hitAt || 0; if (atk.kind === 'charge') a.play('run', { speed: 2.1, fade: 0.05 }); else a.scrub(c, h && e.t < h ? 0.95 + 0.05 * e.t / h : 1 + 0.4 * Math.min(1, (e.t - h) / Math.max(0.05, atk.active - h)), 0.04); }
    else if (st === 'recover') { if (atk.kind === 'charge') a.play(d.ready, { fade: 0.3 }); else a.scrub(clipFor(e, f, atk), 1.4 + 0.95 * Math.min(1, e.t / atk.recover), 0.05); }
    else if (st === 'feint') a.scrub('hit', e.t * 0.6, 0.06);
    else if (st === 'stagger' || st === 'yield') a.scrub('stagger', Math.min(1.35, e.t * 1.35 / Math.max(0.4, Math.min(1.4, e.staggerDur || 1.4))), 0.05);
    else if (st === 'roar') a.scrub('roar', Math.min(1.45, e.t), 0.1);
    else if (st === 'emerge') a.scrub(a.has('emerge') ? 'emerge' : 'roar', e.t, 0.02);
    else if (st === 'bite') a.play(f.sp > 0.3 ? d.walk : 'bite', { speed: f.sp > 0.3 ? 1 : 1.5 });
    else if (f.sp > 3.4 * d.scale) a.play(d.run, { speed: f.sp / 4.4 / d.scale, fade: 0.16 });
    else if (f.sp > 0.3) { const back = Math.cos(Math.atan2(dx, dz) - e.yaw) < -0.3; a.play(d.walk, { speed: (back ? -1 : 1) * Math.max(0.5, f.sp / 1.7 / d.scale), fade: 0.16 }); }
    else a.play(e.aggro ? d.ready : d.idle, { fade: 0.25 });
    if (f.hurt > 0 && ['chase', 'idle', 'recover'].includes(st) && a.has('hit')) { a.scrub('hit', 0.36 - f.hurt, 0.03); }
    f.hurt = Math.max(0, (f.hurt || 0) - dt);
    const bob = d.fly ? d.fly + Math.sin(J.time * 2 + e.uid) * 0.15 : 0;
    const shake = f.shake > 0 ? Math.sin(f.shake * 90) * 0.05 * f.shake * 5 : 0; f.shake = Math.max(0, (f.shake || 0) - dt);
    a.root.position.set(e.x + shake, e.y + (e.alive ? bob : bob * Math.max(0, 1 - e.t)) - (e.sink || 0) * 1.2, e.z + shake); a.root.rotation.y = e.yaw;
    const u = a.u; u.uFlash.value = Math.max(0, u.uFlash.value - dt * 7);
    u.uDissolve.value = f.dis;
    if (def.umbral) u.uGhost.value += ((e.lit ? 0 : 0.95) - u.uGhost.value) * Math.min(1, dt * 6);
    /* the warning: a warm glow that grows while the blow is held back */
    const w = st === 'windup' ? Math.min(1, e.t / Math.max(0.1, atk.windup)) : 0; u.uGlow.value = w * w * (atk?.unparryable || ['charge', 'pulse', 'beam', 'sweep'].includes(atk?.kind) ? 0.9 : 0.5);
    f.skip += dt; if (far > 34 && f.skip < 0.05) return; const q = f.skip; f.skip = 0;
    light(a, e.x, e.y, e.z); a.update(Math.max(dt, q));
  }
  function update(J, dt, cam, view) {
    if (!hero) return;
    stepHero(J, dt, view);
    const live = new Set(J.enemies);
    for (const e of J.enemies) { if (e.def.object || e.gone) continue; const f = foes.get(e) || body(e); if (f) stepFoe(J, e, f, dt, cam); }
    for (const [e, f] of foes) if (!live.has(e) || e.gone) { f.a.dispose(); foes.delete(e); }
    for (const s of souls) {
      const gone = s.n.gone || (s.n.if && !J.when(s.n.if)); const far = Math.hypot(s.n.x - cam.x, s.n.z - cam.z);
      for (const a of s.actors) { a.root.visible = !gone && far < 70; if (!a.root.visible || (far > 30 && Math.random() < 0.6)) continue; const talking = J.ui?.kind === 'talk' && J.ui.npc === s.n.id && s.d.talk; a.play(talking || a.base, { fade: 0.35 }); a.update(dt); }
      for (const m of s.props) m.visible = far < 90 && !(s.n.if && gone && !s.n.gone);
    }
    for (const s of extras) { const far = Math.hypot(s.n.x - cam.x, s.n.z - cam.z), on = far < 70 && !(s.n.if && !J.when(s.n.if)); for (const a of s.actors) { a.root.visible = on; if (on && (far < 30 || Math.random() < 0.4)) a.update(dt * (far < 30 ? 1 : 2.5)); } }
  }
  return {
    load, clear, update,
    get hero() { return hero; }, foe: e => foes.get(e),
    hitFoe(e, strong) { const f = foes.get(e); if (!f) return; f.a.u.uFlashC.value.set(0xffe2b0); f.a.u.uFlash.value = e.def.boss ? (strong ? 0.5 : 0.3) : strong ? 0.8 : 0.55; f.shake = strong ? 0.22 : 0.14; if (!strong || !e.def.boss) f.hurt = e.def.boss ? 0 : 0.3; },
    height(e) { const f = foes.get(e); if (!f) return 2; const h = f.a.bones.head; return h ? f.a.bonePos('head', v).y - e.y + 0.35 : 2; },
  };
}
void Actor;
