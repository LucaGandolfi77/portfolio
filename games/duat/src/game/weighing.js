/* The Weighing of the Heart: the camera turns to the scales, the feather goes on one pan and your
   heart on the other; the beam moves by the physics in sim/scales.js, not by a script. */
import * as T from '../../vendor/three.js';
import { createScales, place, step } from '../sim/scales.js';
import { glowSprite } from '../engine/fx.js';

export function createWeighing({ scene, cam, audio, stage, zone, verdict, fx, onDone }) {
  const Z = zone.weighing, sim = createScales(), g = new T.Group(), P = stage.s.prop, lib = [];
  const add = (n, x, y, z, parent = g) => { const m = P(n); parent.add(m); m.position.set(x, y, z); lib.push(m); return m; };
  g.position.set(Z.x, Z.y || 0, Z.z); g.rotation.y = Math.PI; g.scale.setScalar(Z.s || 1.5); scene.add(g);
  const beam = new T.Group(); beam.position.y = 3.05; g.add(beam); add('scales_beam', 0, 0, 0, beam);
  const pans = [1, -1].map(s => { const q = new T.Group(); q.position.set(-1.7 * s, -0.06, 0); beam.add(q); add('scales_pan', 0, 0, 0, q); return q; }); // [0] left = heart, [1] right = feather, seen from the hall
  const feather = add('feather', 0, 5, 0, pans[1]), heart = add('heart', 0, 5, 0, pans[0]), gf = glowSprite(0xfff6d8, 1.4, 0.55), gh = glowSprite(0xff7050, 1.2, 0.5); feather.add(gf); heart.add(gh); gh.position.y = 0.25; heart.scale.setScalar(1.25);
  feather.visible = heart.visible = false; if (stage.s.scales) stage.s.scales.visible = false;
  const from = cam.position.clone(), look0 = cam.getWorldDirection(new T.Vector3()).multiplyScalar(6).add(from), to = new T.Vector3(), aim = new T.Vector3(), v = new T.Vector3(); let t = 0, f = false, h = false, beats = 0, shown = false, done = false;
  return {
    update(dt) {
      t += dt; const k = Math.min(1, t / 2.6), e = k * k * (3 - 2 * k), portrait = cam.aspect < 1;
      to.set(Z.x + Math.sin(t * 0.12) * 0.7, (Z.y || 0) + 3.1 * (Z.s || 1.5) * 0.72, Z.z - (portrait ? 11.5 : 7.4) + Math.min(1.2, t * 0.1));
      cam.position.lerpVectors(from, to, e); aim.set(Z.x, (Z.y || 0) + 2.1 * (Z.s || 1.5), Z.z).lerp(look0, 1 - e); cam.lookAt(aim);
      if (t > 1.4 && !f) { f = true; feather.visible = true; audio.sfx.sistrum(0.3); place(sim, 'right', verdict.feather); }
      if (t > 2.6 + beats * 0.85 && beats < 4) { beats++; audio.sfx.hull(null); }
      if (t > 4.4 && !h) { h = true; heart.visible = true; place(sim, 'left', verdict.outcome === 'devoured' ? verdict.heart : verdict.feather, 0.4); audio.sfx.hull(null); }
      feather.position.y = -1.42 + 0.45 + Math.max(0, 1.6 - (t - 1.4)) ** 2 * (t > 1.4 ? 0.8 : 0); feather.rotation.z = Math.sin(t * 1.4) * 0.12; heart.position.y = -1.44 + Math.max(0, 0.9 - (t - 4.4)) ** 2 * (t > 4.4 ? 2 : 0); gh.material.opacity = 0.35 + 0.3 * Math.max(0, Math.sin(t * 7.2)) ** 4;
      if (f) { step(sim, dt); if (h && verdict.outcome !== 'devoured') { const q = Math.exp(-dt * 1.3); sim.angle *= q; sim.omega *= q; } beam.rotation.z = sim.angle; pans[0].rotation.z = -sim.angle + sim.swingL * 0.3; pans[1].rotation.z = -sim.angle + sim.swingR * 0.3; }
      if (t > 8.2 && !shown) { shown = true; heart.getWorldPosition(v); if (verdict.outcome === 'devoured') { audio.sfx.roar(null, 0.8); fx.flash(v.x, v.y, v.z, 0xff5a3a, 4, 0.8); } else { audio.sfx.fanfare(); feather.getWorldPosition(v); fx.flash(v.x, v.y, v.z, 0xfff6d8, 6, 1.2); } }
      if (t > 9.8 && !done) { done = true; onDone(); }
    },
    skip() { if (t < 8) { t = Math.max(t, 4.5); while (t < 8 && f && h) { t += 1 / 30; step(sim, 1 / 30); } } },
    dispose() { if (stage.s.scales) stage.s.scales.visible = true; g.removeFromParent(); gf.material.dispose(); gh.material.dispose(); },
  };
}
