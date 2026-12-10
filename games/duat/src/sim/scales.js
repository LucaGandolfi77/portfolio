/* The Golden Scales: a rigid beam on a pivot with a pan hanging from each end. Each pan swings as a
   damped pendulum and the beam feels the masses through its arms. Static friction at the pivot
   keeps a near-balance level, so a heart within the tolerance really does stay even.
   Pure logic; step() never allocates. */

export function createScales({ arm = 1.6, inertia = 2.2, damping = 1.6, maxTilt = 0.42, friction = 0.03 } = {}) {
  return {
    arm, inertia, damping, maxTilt, friction,
    angle: 0, omega: 0,          // beam: positive angle = left pan (the heart) goes down
    left: 0, right: 0,           // masses
    swingL: 0, swingLv: 0, swingR: 0, swingRv: 0, // pan pendulums (radians)
    settled: false, time: 0,
  };
}

export function place(s, side, mass, kick = 0.25) {
  if (side === 'left') { s.left = mass; s.swingLv += kick; } else { s.right = mass; s.swingRv -= kick; }
  s.settled = false;
}

const G = 9.81;
export function step(s, dt) {
  s.time += dt;
  const diff = s.left - s.right;
  /* torque from the masses on the arms, with the pans' swing feeding a little back in */
  let torque = G * s.arm * Math.cos(s.angle) * diff + 0.4 * (s.left * s.swingLv - s.right * s.swingRv) * 0.1;
  const restoring = -0.6 * s.angle; // a low pivot gives the beam a slight wish to level
  torque += restoring;
  /* static friction: a small enough imbalance cannot start the beam moving */
  if (Math.abs(s.omega) < 1e-3 && Math.abs(diff) <= s.friction && Math.abs(s.angle) < 0.01) {
    s.omega = 0;
    torque = -s.angle * 20;
  }
  const alpha = torque / (s.inertia + s.left + s.right) - s.damping * s.omega;
  s.omega += alpha * dt;
  s.angle += s.omega * dt;
  if (s.angle > s.maxTilt) { s.angle = s.maxTilt; s.omega = -s.omega * 0.25; }
  if (s.angle < -s.maxTilt) { s.angle = -s.maxTilt; s.omega = -s.omega * 0.25; }
  /* pans: pendulums driven by the beam's angular acceleration */
  s.swingLv += (-G / 0.9 * Math.sin(s.swingL) - alpha * 0.5 - 1.2 * s.swingLv) * dt;
  s.swingL += s.swingLv * dt;
  s.swingRv += (-G / 0.9 * Math.sin(s.swingR) + alpha * 0.5 - 1.2 * s.swingRv) * dt;
  s.swingR += s.swingRv * dt;
  s.settled = Math.abs(s.omega) < 0.01 && Math.abs(s.swingLv) < 0.02 && Math.abs(s.swingRv) < 0.02 && s.time > 1;
  return s.angle;
}

/* Runs the scales until they settle (or `max` seconds), for tests and for skipping the scene. */
export function settle(s, max = 30, dt = 1 / 60) {
  for (let t = 0; t < max && !s.settled; t += dt) step(s, dt);
  return s.angle;
}
