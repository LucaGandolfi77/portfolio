/* First-person hands: the weapon of the right hand (khopesh, glaive, twin khopesh, bow), the Ankh
   Mirror-Buckler or the Book of the Dead papyrus in the left, and a canopic flask when drinking.
   Posed from the player's state. */
import * as T from '../../vendor/three.js';
import { P, moveOf } from '../sim/combat.js';

const ease = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

export function createViewmodel(camera, assets) {
  const root = new T.Group();
  root.name = 'viewmodel';
  camera.add(root);
  const right = new T.Group(), left = new T.Group(), flaskHand = new T.Group();
  root.add(right, left, flaskHand);
  right.scale.setScalar(0.62); left.scale.setScalar(0.55); flaskHand.scale.setScalar(0.7);

  const H = {};
  let side = 'buckler', weapon = 'khopesh';
  const IDS = ['khopesh_gold', 'glaive_waset', 'bow_sekhmet', 'ankh_buckler', 'papyrus_book', 'canopic_jar'];
  function build() {
    for (const h of Object.values(H)) if (h) { h.removeFromParent(); assets.release(h); }
    H.khopesh = assets.instance('khopesh_gold');
    H.khopeshL = assets.instance('khopesh_gold');
    H.glaive = assets.instance('glaive_waset');
    H.bow = assets.instance('bow_sekhmet');
    H.shield = assets.instance('ankh_buckler');
    H.book = assets.instance('papyrus_book');
    H.jar = assets.instance('canopic_jar');
    for (const h of Object.values(H)) h.userData.persist = true;
    H.khopesh.scale.setScalar(1.15);
    H.khopeshL.scale.set(-1.25, 1.25, 1.25);
    H.glaive.scale.setScalar(1.05);
    H.glaive.position.set(0, -0.25, 0);
    H.bow.scale.setScalar(0.72);
    H.bow.rotation.set(0, Math.PI / 2, 0);
    H.jar.scale.setScalar(0.55);
    right.add(H.khopesh, H.glaive); left.add(H.shield, H.book, H.khopeshL, H.bow); flaskHand.add(H.jar);
    for (const h of Object.values(H)) h.traverse(o => { if (o.isMesh) { o.castShadow = false; o.renderOrder = 10; } });
    show();
  }
  function show() {
    if (!H.khopesh) return;
    H.khopesh.visible = weapon === 'khopesh' || weapon === 'twin';
    H.glaive.visible = weapon === 'glaive';
    H.khopeshL.visible = weapon === 'twin';
    H.bow.visible = weapon === 'bow';
    H.shield.visible = side !== 'papyrus' && weapon !== 'twin' && weapon !== 'bow';
    H.book.visible = side === 'papyrus' && weapon !== 'twin' && weapon !== 'bow';
  }
  function setLeft(s) { side = s; show(); }
  function setWeapon(w) { weapon = w || 'khopesh'; show(); }
  build();
  assets.onSwap(id => { if (IDS.includes(id)) build(); });

  /* a diagonal slash: offsets for position (x, y, z) and rotation (rx, rz) at time t of move a */
  function slash(t, a, dir, o) {
    if (t < a.windup) {
      const k = ease(t / a.windup);
      o.x = lerp(o.x, 0.45 * dir, k); o.y = lerp(o.y, -0.15, k); o.rz = lerp(o.rz, -1.2 * dir, k); o.rx = lerp(o.rx, -0.6, k);
    } else if (t < a.windup + a.active + 0.06) {
      const k = ease(Math.min(1, (t - a.windup) / (a.active + 0.06)));
      o.x = lerp(0.45 * dir, -0.35 * dir, k); o.y = lerp(-0.15, -0.42, k); o.z = -0.8; o.rz = lerp(-1.2 * dir, 1.1 * dir, k); o.rx = lerp(-0.6, 0.7, k);
    } else {
      const k = ease(Math.min(1, (t - a.windup - a.active - 0.06) / a.recover));
      o.x = lerp(-0.35 * dir, o.x, k); o.y = lerp(-0.42, o.y, k); o.rz = lerp(1.1 * dir, o.rz, k); o.rx = lerp(0.7, o.rx, k);
    }
  }
  function chop(t, a, o) {
    if (t < a.windup) {
      const k = ease(t / a.windup);
      o.y = lerp(o.y, -0.05, k); o.z = lerp(o.z, -0.45, k); o.rx = lerp(o.rx, -1.3, k); o.rz = lerp(o.rz, 0, k);
    } else if (t < a.windup + a.active + 0.06) {
      const k = ease(Math.min(1, (t - a.windup) / (a.active + 0.06)));
      o.y = lerp(-0.05, -0.55, k); o.z = lerp(-0.45, -0.8, k); o.rx = lerp(-1.3, 1.2, k); o.rz = 0;
    } else {
      const k = ease(Math.min(1, (t - a.windup - a.active - 0.06) / a.recover));
      o.x = lerp(0, o.x, k); o.y = lerp(-0.55, o.y, k); o.rz = lerp(0, o.rz, k); o.rx = lerp(1.2, o.rx, k);
    }
  }
  function thrust(t, a, o) {
    const k = t < a.windup ? -ease(t / a.windup) * 0.3
      : t < a.windup + a.active + 0.05 ? lerp(-0.3, 1, ease(Math.min(1, (t - a.windup) / (a.active + 0.05))))
        : 1 - ease(Math.min(1, (t - a.windup - a.active - 0.05) / a.recover));
    o.x = lerp(o.x, 0.12, Math.abs(k)); o.y = lerp(o.y, -0.24, Math.abs(k)); o.z += -0.5 * k; o.rx = lerp(o.rx, -1.45, Math.abs(k)); o.rz = lerp(o.rz, -0.1, Math.abs(k));
  }

  let bob = 0;
  const R = {}, L = {};
  return {
    root,
    setLeft, setWeapon,
    update(p, dt, moving) {
      bob += dt * (moving ? 9 : 2);
      const by = Math.sin(bob) * (moving ? 0.018 : 0.006), bx = Math.cos(bob * 0.5) * (moving ? 0.012 : 0.003);
      /* rest poses */
      Object.assign(R, { x: 0.36, y: -0.36, z: -0.62, rx: -0.25, ry: 0.15, rz: -0.35 });
      Object.assign(L, { x: -0.34, y: -0.34, z: -0.58, rx: 0.05, ry: 0.35, rz: 0 });
      if (weapon === 'glaive') Object.assign(R, { x: 0.34, y: -0.5, z: -0.66, rx: -0.75, rz: -0.25 });
      if (weapon === 'twin') Object.assign(L, { x: -0.36, y: -0.36, z: -0.62, rx: -0.25, ry: -0.15, rz: 0.35 });
      if (weapon === 'bow') Object.assign(L, { x: -0.36, y: -0.26, z: -0.66, rx: 0, ry: 0, rz: 0.35 });
      let fy = -1.2;
      const s = p.state, t = p.t;
      if (s === 'light' || s === 'heavy' || s === 'riposte' || s === 'leap') {
        const a = moveOf(p);
        const dir = s === 'light' ? (p.combo % 2 ? -1 : 1) : 0;
        if (weapon === 'bow') {
          /* raise and draw, loose, settle */
          const k = t < a.windup ? ease(t / a.windup) : 1 - ease(Math.min(1, (t - a.windup) / (a.active + a.recover)));
          L.x = lerp(L.x, -0.16, k); L.y = lerp(L.y, -0.12, k); L.rz = lerp(L.rz, 0.15, k);
          if (t >= a.windup && t < a.windup + 0.08) L.z += 0.04;
        } else if (weapon === 'twin' && (s === 'light' || s === 'riposte')) {
          /* the blades take turns */
          if (dir < 0) { slash(t, a, 1, L); L.x = -L.x; L.rz = -L.rz; } else slash(t, a, 1, R);
        } else if (weapon === 'twin' && s === 'heavy' && a.whirl) {
          const k = Math.min(1, Math.max(0, (t - a.windup) / a.active));
          const sp = Math.sin(k * Math.PI * 2);
          R.x = 0.4 - 0.8 * k; R.rz = -1.2 + 2.4 * k; R.y = -0.3; L.x = -0.4 + 0.8 * k; L.rz = 1.2 - 2.4 * k; L.y = -0.3 + sp * 0.05;
        } else if (a.thrust) thrust(t, a, R);
        else if (s === 'heavy' || s === 'leap') chop(t, a, R);
        else slash(t, a, dir || 1, R);
      } else if (s === 'parry' || s === 'guard') {
        const k = s === 'parry' ? ease(Math.min(1, t / 0.07)) : 1;
        L.x = lerp(L.x, -0.05, k); L.y = lerp(L.y, -0.12, k); L.z = lerp(L.z, -0.42, k); L.ry = lerp(L.ry, 0, k);
        if (weapon === 'twin') { R.x = lerp(R.x, 0.05, k); R.y = lerp(R.y, -0.14, k); R.rz = lerp(R.rz, 0.9, k); L.rz = lerp(L.rz, -0.9, k); }
        if (s === 'parry' && t < p.d.parryWindow) L.rz += Math.sin(t * 60) * 0.03;
      } else if (s === 'dodge') {
        R.y -= 0.08; L.y -= 0.08;
      } else if (s === 'flask') {
        const k = Math.sin(Math.min(1, t / P.flask.dur) * Math.PI);
        fy = lerp(-1.2, -0.12, k);
        L.y -= 0.25 * k;
      } else if (s === 'spell') {
        const k = Math.sin(Math.min(1, t / P.spell.dur) * Math.PI);
        L.x = lerp(L.x, -0.08, k); L.y = lerp(L.y, -0.05, k); L.z = lerp(L.z, -0.5, k); L.rx = lerp(L.rx, -0.8, k);
      } else if (s === 'hitstun') {
        R.y -= 0.1; L.y -= 0.12; R.rx -= 0.3;
      } else if (s === 'dead') {
        R.y = -1.2; L.y = -1.2;
      }
      /* narrow (portrait) screens: pull the hands toward the centre so both stay in view */
      const sx = Math.min(1, Math.max(0.42, camera.aspect));
      right.position.set(R.x * sx + bx, R.y + by, R.z);
      right.rotation.set(R.rx, R.ry, R.rz);
      left.position.set(L.x * sx + bx, L.y + by, L.z);
      left.rotation.set(L.rx, L.ry, L.rz);
      flaskHand.position.set(-0.05, fy, -0.45);
      flaskHand.rotation.set(-0.4, 0, 0);
      flaskHand.visible = s === 'flask';
    },
  };
}
