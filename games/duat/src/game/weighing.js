/* The Weighing of the Heart: the camera turns to the Golden Scales, the Feather of Ma'at goes on one
   pan and your heart on the other, and the beam is driven by the physics in sim/scales.js. */
import * as T from '../../vendor/three.js';
import { createScales, place, step } from '../sim/scales.js';
import { mat, PALETTE as C } from '../engine/materials.js';
import { glowSprite } from '../engine/fx.js';

function heartModel() {
  const g = new T.Group();
  const red = mat('glaze', 0xc8323a);
  const a = new T.Mesh(new T.SphereGeometry(0.16, 16, 10), red); a.position.set(-0.09, 0.1, 0);
  const b = new T.Mesh(new T.SphereGeometry(0.16, 16, 10), red); b.position.set(0.09, 0.1, 0);
  const c = new T.Mesh(new T.ConeGeometry(0.22, 0.32, 16), red); c.rotation.z = Math.PI; c.position.y = -0.08;
  const band = new T.Mesh(new T.TorusGeometry(0.17, 0.02, 6, 20), mat('gold', C.gold)); band.position.y = 0.12; band.rotation.x = Math.PI / 2;
  g.add(a, b, c, band);
  const glow = glowSprite(0xff7a6a, 0.9, 0.6); glow.position.y = 0.05; g.add(glow);
  g.position.y = 0.3;
  return g;
}
function featherModel() {
  const g = new T.Group();
  const white = mat('cloth', C.white);
  const shaft = new T.Mesh(new T.CylinderGeometry(0.01, 0.012, 0.7, 6), mat('gold', C.gold));
  shaft.position.y = 0.35;
  const vane = new T.Mesh(new T.SphereGeometry(0.5, 12, 8), white);
  vane.scale.set(0.22, 0.6, 0.03); vane.position.y = 0.42;
  g.add(shaft, vane);
  const glow = glowSprite(0xfff6d8, 1.1, 0.6); glow.position.y = 0.4; g.add(glow);
  g.rotation.z = 0.15;
  return g;
}

export function createWeighing({ scene, camera, audio, view, zone, verdict, fx }) {
  const sc = view.scales;
  const rig = sc.userData.rig;
  sc.rotation.y = Math.PI; /* the heart's pan on the viewer's left */
  const sim = createScales();
  const heart = heartModel(), feather = featherModel();
  const vmRoot = camera.getObjectByName('viewmodel');
  if (vmRoot) vmRoot.visible = false;
  const W = zone.weighing;
  const from = camera.position.clone();
  const target = new T.Vector3(W.scales.x, 4.0, W.scales.z);
  const camTo = new T.Vector3(W.cam.x, W.cam.y, W.cam.z);
  const look = new T.Vector3();
  const spot = new T.PointLight(0xfff0c0, 25, 14, 1.5);
  spot.position.set(W.scales.x, 7, W.scales.z - 2);
  scene.add(spot);
  let t = 0, placedF = false, placedH = false, beats = 0, finished = false, verdictShown = false;

  const api = {
    onDone: null,
    update(dt) {
      t += dt;
      /* camera glide */
      const k = Math.min(1, t / 2);
      const e = k * k * (3 - 2 * k);
      camera.position.lerpVectors(from, camTo, e);
      look.copy(target);
      camera.lookAt(look);
      if (t > 1.2 && !placedF) {
        placedF = true;
        (rig.panR?.getObjectByName('seat') || rig.panR)?.add(feather);
        place(sim, 'right', verdict.feather);
        audio.sistrum(0.8);
      }
      if (t > 2.4 + beats * 0.9 && beats < 3) { beats++; audio.heartbeat(); }
      if (t > 4.6 && !placedH) {
        placedH = true;
        (rig.panL?.getObjectByName('seat') || rig.panL)?.add(heart);
        place(sim, 'left', verdict.heart, 0.4);
        audio.heartbeat();
      }
      if (placedF) {
        step(sim, dt);
        if (rig.beam) rig.beam.rotation.z = sim.angle;
        if (rig.panL) rig.panL.rotation.z = -sim.angle + sim.swingL * 0.3;
        if (rig.panR) rig.panR.rotation.z = -sim.angle + sim.swingR * 0.3;
      }
      if (placedH && t > 9 && !verdictShown) {
        verdictShown = true;
        if (verdict.outcome === 'devoured') {
          audio.roar();
          heart.getWorldPosition(look);
          fx.flash(look.x, look.y, look.z, 0xff5a3a, 4, 0.8);
          heart.visible = false;
        } else {
          audio.fanfare();
          feather.getWorldPosition(look);
          fx.flash(look.x, look.y, look.z, 0xfff6d8, 5, 1.0);
        }
      }
      if (t > 11 && !finished) { finished = true; api.onDone?.(); }
    },
    get angle() { return sim.angle; },
    dispose() {
      heart.removeFromParent(); feather.removeFromParent(); spot.removeFromParent();
      if (vmRoot) vmRoot.visible = true;
    },
  };
  return api;
}
