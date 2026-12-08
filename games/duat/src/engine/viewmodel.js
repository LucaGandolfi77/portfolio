/* First-person hands: the Golden Khopesh in the right, the Ankh Mirror-Buckler or the Book of the
   Dead papyrus in the left, and a canopic flask when drinking. Posed from the player's state. */
import * as T from '../../vendor/three.js';
import { P } from '../sim/combat.js';

const ease = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

export function createViewmodel(camera, assets) {
  const root = new T.Group();
  root.name = 'viewmodel';
  camera.add(root);
  const right = new T.Group(), left = new T.Group(), flaskHand = new T.Group();
  root.add(right, left, flaskHand);
  right.scale.setScalar(0.62); left.scale.setScalar(0.55); flaskHand.scale.setScalar(0.7);

  let khopesh = null, shield = null, book = null, jar = null, side = 'buckler';
  function build() {
    for (const h of [khopesh, shield, book, jar]) if (h) assets.release(h);
    khopesh = assets.instance('khopesh_gold');
    shield = assets.instance('ankh_buckler');
    book = assets.instance('papyrus_book');
    jar = assets.instance('canopic_jar');
    for (const h of [khopesh, shield, book, jar]) h.userData.persist = true;
    khopesh.scale.setScalar(1.15);
    jar.scale.setScalar(0.55);
    right.add(khopesh); left.add(shield, book); flaskHand.add(jar);
    for (const h of [khopesh, shield, book, jar]) h.traverse(o => { if (o.isMesh) { o.castShadow = false; o.renderOrder = 10; } });
    setLeft(side);
  }
  function setLeft(s) {
    side = s;
    if (shield) shield.visible = s !== 'papyrus';
    if (book) book.visible = s === 'papyrus';
  }
  build();
  assets.onSwap(id => { if (['khopesh_gold', 'ankh_buckler', 'papyrus_book', 'canopic_jar'].includes(id)) build(); });

  let bob = 0;
  return {
    root,
    setLeft,
    update(p, dt, moving) {
      bob += dt * (moving ? 9 : 2);
      const by = Math.sin(bob) * (moving ? 0.018 : 0.006), bx = Math.cos(bob * 0.5) * (moving ? 0.012 : 0.003);
      /* rest poses */
      let rx = 0.36, ry = -0.36, rz = -0.62, rrx = -0.25, rry = 0.15, rrz = -0.35;
      let lx = -0.34, ly = -0.34, lz = -0.58, lrx = 0.05, lry = 0.35, lrz = 0;
      let fy = -1.2;
      const s = p.state, t = p.t;
      if (s === 'light' || s === 'heavy' || s === 'riposte') {
        const a = P[s];
        const dir = s === 'light' ? (p.combo % 2 ? -1 : 1) : 0;
        if (t < a.windup) {
          const k = ease(t / a.windup);
          if (s === 'heavy') { ry = lerp(ry, -0.05, k); rz = lerp(rz, -0.45, k); rrx = lerp(rrx, -1.3, k); rrz = lerp(rrz, 0, k); }
          else { rx = lerp(rx, 0.45 * dir, k); ry = lerp(ry, -0.15, k); rrz = lerp(rrz, -1.2 * dir, k); rrx = lerp(rrx, -0.6, k); }
        } else if (t < a.windup + a.active + 0.06) {
          const k = ease(Math.min(1, (t - a.windup) / (a.active + 0.06)));
          if (s === 'heavy') { ry = lerp(-0.05, -0.55, k); rz = lerp(-0.45, -0.8, k); rrx = lerp(-1.3, 1.2, k); rrz = 0; }
          else { rx = lerp(0.45 * dir, -0.35 * dir, k); ry = lerp(-0.15, -0.42, k); rz = -0.8; rrz = lerp(-1.2 * dir, 1.1 * dir, k); rrx = lerp(-0.6, 0.7, k); }
        } else {
          const k = ease(Math.min(1, (t - a.windup - a.active - 0.06) / a.recover));
          const ex = s === 'heavy' ? 0.0 : -0.35 * dir, ey = s === 'heavy' ? -0.55 : -0.42;
          rx = lerp(ex, rx, k); ry = lerp(ey, ry, k); rrz = lerp(s === 'heavy' ? 0 : 1.1 * dir, rrz, k); rrx = lerp(s === 'heavy' ? 1.2 : 0.7, rrx, k);
        }
      } else if (s === 'parry' || s === 'guard') {
        const k = s === 'parry' ? ease(Math.min(1, t / 0.07)) : 1;
        lx = lerp(lx, -0.05, k); ly = lerp(ly, -0.12, k); lz = lerp(lz, -0.42, k); lry = lerp(lry, 0, k);
        if (s === 'parry' && t < p.d.parryWindow) lrz = Math.sin(t * 60) * 0.03;
      } else if (s === 'dodge') {
        ry -= 0.08; ly -= 0.08;
      } else if (s === 'flask') {
        const k = Math.sin(Math.min(1, t / P.flask.dur) * Math.PI);
        fy = lerp(-1.2, -0.12, k);
        ly -= 0.25 * k;
      } else if (s === 'spell') {
        const k = Math.sin(Math.min(1, t / P.spell.dur) * Math.PI);
        lx = lerp(lx, -0.08, k); ly = lerp(ly, -0.05, k); lz = lerp(lz, -0.5, k); lrx = lerp(lrx, -0.8, k);
      } else if (s === 'hitstun') {
        ry -= 0.1; ly -= 0.12; rrx -= 0.3;
      } else if (s === 'dead') {
        ry = -1.2; ly = -1.2;
      }
      /* narrow (portrait) screens: pull the hands toward the centre so both stay in view */
      const sx = Math.min(1, Math.max(0.42, camera.aspect));
      right.position.set(rx * sx + bx, ry + by, rz);
      right.rotation.set(rrx, rry, rrz);
      left.position.set(lx * sx + bx, ly + by, lz);
      left.rotation.set(lrx, lry, lrz);
      flaskHand.position.set(-0.05, fy, -0.45);
      flaskHand.rotation.set(-0.4, 0, 0);
      flaskHand.visible = s === 'flask';
    },
  };
}
