/* Autopilot used by the tests to prove every mission can be finished with the real controls. */
import { route, RUNWAYS } from './city.js';
import { angleDiff, TAKEOFF_SPEED } from './world.js';

export function createBot(w) {
  let key = '', pts = [], stuck = 0, back = 0, phase = 0, until = 0, goal = null;
  const steerTo = (h, tx, tz) => {
    const x = w.car.x, z = w.car.z;
    return -Math.max(-1, Math.min(1, angleDiff(Math.atan2(tx - x, tz - z), h) * 2.2));
  };

  return function input(dt) {
    const out = { steer: 0, pitch: 0, gas: false, brake: false, move: { x: 0, z: 0 } };
    const mark = w.marker();
    const c = w.car, p = w.player;
    const s = w.mission?.def.steps[w.mission.step];

    if (c.kind === 'plane') {
      if (s?.type === 'takeoff' || (!c.air && (!s || s.type === 'rings'))) {
        out.gas = true;
        out.steer = steerTo(c.h, RUNWAYS.home.x, c.z - 60);
        if (c.v > TAKEOFF_SPEED + 2) out.pitch = 0.8;
        if (s?.type === 'takeoff') return out;
      }
      if (s?.type === 'land') {
        const r = RUNWAYS[s.runway];
        if (!c.air) { out.brake = true; out.steer = steerTo(c.h, r.x, c.z - 40 * Math.sign(-Math.cos(c.h) || 1)); return out; }
        const south = r.z + r.len / 2;
        if (phase === 0) { // fly to the approach gate south of the strip
          const gz = south + 190;
          out.steer = steerTo(c.h, r.x, gz);
          out.pitch = Math.max(-1, Math.min(1, (30 - c.y) / 10));
          out.gas = c.v < 32; out.brake = c.v > 36;
          if (Math.hypot(c.x - r.x, c.z - gz) < 30) phase = 1;
        } else {
          out.steer = steerTo(c.h, r.x, c.z - 70);
          const target = Math.max(0, Math.min(30, (c.z - (south - 60)) * 0.12));
          out.pitch = Math.max(-0.45, Math.min(0.5, (target - c.y - 0.6) / 8));
          out.brake = c.v > 27; out.gas = c.v < 24;
          if (c.z < r.z - r.len / 2 + 20) phase = 0;
        }
        return out;
      }
      phase = 0;
      if (mark?.ring) {
        out.steer = steerTo(c.h, mark.x, mark.z);
        out.pitch = Math.max(-1, Math.min(1, (mark.y - c.y) / 7));
        out.gas = c.v < 30; out.brake = c.v > 33;
        if (!c.air) { out.gas = true; if (c.v > TAKEOFF_SPEED + 2) out.pitch = 0.8; }
      }
      return out;
    }

    if (s?.type === 'lose') {
      const far = [{ x: 0, z: 0 }, { x: 360, z: 360 }, { x: 0, z: 360 }, { x: 360, z: 0 }];
      if (w.time > until) {
        until = w.time + 12;
        const room = (q) => Math.min(...w.wardens.map((a) => Math.hypot(a.x - q.x, a.z - q.z)), 999) + 0.3 * Math.hypot(c.x - q.x, c.z - q.z);
        goal = far.sort((a, b) => room(b) - room(a))[0];
      }
      return drive(goal, dt, out, `lose${goal.x},${goal.z}`);
    }
    if (!mark) return out;
    const wantFoot = (s?.type === 'go' && s.foot) || (s?.type === 'items');
    if (p.mode === 'foot') {
      if (!wantFoot || Math.hypot(mark.x - p.x, mark.z - p.z) > 30) {
        if (w.action() === 'enter') { w.doAction(); return out; }
        const d = Math.hypot(c.x - p.x, c.z - p.z) || 1;
        out.move = { x: (c.x - p.x) / d, z: (c.z - p.z) / d };
        return out;
      }
      const d = Math.hypot(mark.x - p.x, mark.z - p.z) || 1;
      out.move = { x: (mark.x - p.x) / d, z: (mark.z - p.z) / d };
      return out;
    }
    const gap = Math.hypot(mark.x - c.x, mark.z - c.z);
    if (wantFoot && gap < 20) {
      out.brake = c.v > 0.5;
      if (w.action() === 'exit') w.doAction();
      return out;
    }
    return drive(mark, dt, out, `${w.save.progress}:${w.mission?.step}:${w.mission?.index}:${mark.x},${mark.z}`);

    function drive(target, step, o, id) {
      if (id !== key) { key = id; pts = route(c.x, c.z, target.x, target.z); }
      while (pts.length > 1 && Math.hypot(pts[0].x - c.x, pts[0].z - c.z) < 7) pts.shift();
      const t = pts[0] || target;
      const turn = Math.abs(angleDiff(Math.atan2(t.x - c.x, t.z - c.z), c.h));
      o.steer = steerTo(c.h, t.x, t.z);
      const d = Math.hypot(t.x - c.x, t.z - c.z);
      const fragile = w.mission?.def.fragile, calm = fragile || w.mission?.def.noWhistle;
      const want = turn > 0.5 ? 5 : d < 18 ? 8 : calm ? 12 : 16;
      o.gas = c.v < want; o.brake = c.v > want + (fragile ? 1.5 : 3);
      if (back > 0) { back -= step; return { ...o, gas: false, brake: true, steer: -o.steer }; }
      stuck = Math.abs(c.v) < 0.7 ? stuck + step : 0;
      if (stuck > 2) { stuck = 0; back = 1.2; key = ''; }
      return o;
    }
  };
}
