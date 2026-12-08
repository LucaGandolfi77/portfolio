/* The player's body for the third-person view: the Ba model with the khopesh, buckler or papyrus
   hung on its hands, posed every frame from the combat state (no skinning, just named nodes). */
import * as T from '../../vendor/three.js';
import { P } from '../sim/combat.js';

const ease = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const PIVOT = 0.6;   // the roll turns around the waist

export function createAvatar(scene, assets) {
  const root = new T.Group();
  root.name = 'avatar';
  const pivot = new T.Group();
  pivot.position.y = PIVOT;
  root.add(pivot);
  scene.add(root);

  let body = null, khopesh = null, shield = null, book = null, side = 'buckler';
  function build() {
    for (const h of [body, khopesh, shield, book]) if (h) { h.removeFromParent(); assets.release(h); }
    body = assets.instance('ba_player');
    body.position.y = -PIVOT;
    pivot.add(body);
    const rig = body.userData.rig;
    khopesh = assets.instance('khopesh_gold');
    khopesh.rotation.set(Math.PI / 2, 0, 0);      // grip in the fist, blade forward
    khopesh.position.set(0, -0.02, 0);
    shield = assets.instance('ankh_buckler');
    shield.rotation.set(0, Math.PI / 2, 0);       // strapped to the left forearm, face outward
    shield.position.set(0.05, 0.12, -0.02);
    book = assets.instance('papyrus_book');
    book.rotation.set(-0.5, 0.4, 0);
    book.position.set(0, 0.02, 0.08);
    book.scale.setScalar(0.8);
    for (const h of [body, khopesh, shield, book]) h.userData.persist = true;
    (rig.hand || body).add(khopesh);
    (rig.handL || body).add(shield, book);
    root.traverse(o => { if (o.isMesh) o.castShadow = true; });
    setLeft(side);
  }
  function setLeft(s) {
    side = s;
    if (shield) shield.visible = s !== 'papyrus';
    if (book) book.visible = s === 'papyrus';
  }
  build();
  assets.onSwap(id => { if (['ba_player', 'khopesh_gold', 'ankh_buckler', 'papyrus_book'].includes(id)) build(); });

  const axis = new T.Vector3();
  let phase = 0, lastX = 0, lastZ = 0, speed = 0;

  /* rest rotation of a node plus an offset */
  function pose(n, x = 0, y = 0, z = 0) {
    if (!n) return;
    const r = n.userData.rest?.rot;
    n.rotation.set((r?.x ?? 0) + x, (r?.y ?? 0) + y, (r?.z ?? 0) + z);
  }

  return {
    root,
    setLeft,
    set visible(v) { root.visible = v; },
    get visible() { return root.visible; },
    update(p, dt) {
      const rig = body.userData.rig;
      root.position.set(p.x, p.y, p.z);
      root.rotation.y = p.yaw;

      /* walking speed from the distance moved */
      const moved = Math.hypot(p.x - lastX, p.z - lastZ);
      lastX = p.x; lastZ = p.z;
      if (dt > 0) speed = lerp(speed, moved > 1 ? 0 : moved / dt, Math.min(1, dt * 12));
      const walk = Math.min(1, speed / P.walk);
      phase += dt * (3 + speed * 1.9);
      const sw = Math.sin(phase) * walk;

      let bx = 0, by = 0, bz = 0, hx = 0;
      let rx = 0.1 + sw * 0.35, ry = 0, rz = 0;
      let lx = -sw * 0.35, ly = 0, lz = 0;
      let legR = sw * 0.6, legL = -sw * 0.6;
      let drop = Math.abs(Math.cos(phase)) * 0.04 * walk;
      pivot.quaternion.identity();

      const s = p.state, t = p.t;
      if (s === 'light' || s === 'heavy' || s === 'riposte') {
        const a = P[s];
        const dir = s === 'light' ? (p.combo % 2 ? -1 : 1) : 0;
        const tw = t < a.windup ? -ease(t / a.windup)
          : t < a.windup + a.active + 0.06 ? lerp(-1, 1, ease((t - a.windup) / (a.active + 0.06)))
            : lerp(1, 0, ease(Math.min(1, (t - a.windup - a.active - 0.06) / a.recover)));
        if (s === 'heavy') {
          /* both hands over the head, then down */
          rx = tw < 0 ? lerp(0.1, -2.9, -tw) : lerp(-2.9, -0.9, Math.min(1, tw * 1.4));
          if (t > a.windup + a.active + 0.06) rx = lerp(-0.9, 0.1, 1 - tw);
          lx = rx * 0.6; lz = -0.3;
          bx = tw < 0 ? -0.15 * -tw : 0.3 * Math.max(0, tw);
        } else {
          /* a slash across the body, alternating sides */
          rx = tw < 0 ? lerp(0.1, -1.2, -tw) : lerp(-1.2, -1.5, Math.abs(tw));
          if (t > a.windup + a.active + 0.06) rx = lerp(-1.5, 0.1, 1 - tw);
          rz = tw * 0.9 * (dir || 1);
          by = -tw * 0.45 * (dir || 1);
          bx = 0.08;
        }
        legR = 0.3; legL = -0.25;
      } else if (s === 'parry' || s === 'guard') {
        const k = s === 'parry' ? ease(Math.min(1, t / 0.07)) : 1;
        lx = lerp(lx, -1.35, k); lz = lerp(0, -0.55, k); ly = lerp(0, -0.3, k);
        bx = 0.08 * k;
      } else if (s === 'dodge') {
        const k = Math.min(1, t / P.dodge.dur);
        /* tuck and roll along the dodge direction, in world space */
        axis.set(p.dodgeZ, 0, -p.dodgeX).normalize();
        pivot.quaternion.setFromAxisAngle(axis.applyAxisAngle(T.Object3D.DEFAULT_UP, -p.yaw), ease(k) * Math.PI * 2);
        drop = Math.sin(k * Math.PI) * 0.35;
        rx = lx = -1.2; legR = legL = -1.4; bx = 0.4;
      } else if (s === 'flask') {
        const k = Math.sin(Math.min(1, t / P.flask.dur) * Math.PI);
        lx = -2.3 * k; lz = -0.5 * k; hx = -0.35 * k;
      } else if (s === 'spell') {
        const k = Math.sin(Math.min(1, t / P.spell.dur) * Math.PI);
        lx = -1.5 * k; lz = -0.2 * k; bx = -0.1 * k;
      } else if (s === 'hitstun') {
        bx = -0.3; hx = -0.2; rx = 0.5; lx = 0.4;
      } else if (s === 'dead') {
        const k = ease(Math.min(1, t / 0.9));
        axis.set(1, 0, 0);
        pivot.quaternion.setFromAxisAngle(axis, -k * Math.PI / 2);
        drop = k * (PIVOT - 0.15);
        rx = lx = -2.6 * k;
      }

      pivot.position.y = PIVOT - drop;
      pose(rig.body, bx, by, bz);
      pose(rig.head, hx, -by * 0.6, 0);
      pose(rig.armR, rx, ry, rz);
      pose(rig.armL, lx, ly, lz);
      pose(rig.legR, legR, 0, 0);
      pose(rig.legL, legL, 0, 0);
    },
  };
}
