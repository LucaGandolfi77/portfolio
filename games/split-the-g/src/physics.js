/*
 * SPLIT THE G · 3D Pint Geometry, Tilt-to-Drink Physics & Scoring
 * ---------------------------------------------------------------
 * Units: 1.0 world unit = 100 mm (so 0.01 = 1 mm).
 * Glass height: 1.82 units (182 mm authentic Guinness Imperial Pint).
 * Base inner bottom at y = 0.14; rim at y = 1.82.
 * The horizontal crossbar of the "G" in GUINNESS sits at TARGET_G_Y = 1.15.
 */

export const PINT = {
  height: 1.82,
  innerBottom: 0.14,
  rimY: 1.80,
  targetGY: 1.15,        // Exact height of the horizontal crossbar of the "G"
  initialVolume: 0.96,   // Freshly poured pint (liquid + head fills near rim)
  defaultFoam: 0.21,     // 21 mm creamy nitrogen head
  maxTiltRad: 1.38       // ~79 degrees max tilt toward mouth
};

/**
 * Authentic Guinness tulip pint radius profile at height y in [0, 1.82].
 */
export function pintRadiusAt(y) {
  const t = Math.max(0, Math.min(1, y / PINT.height));
  // Narrow sturdy base -> gentle waist -> iconic upper tulip swell -> slight inward taper at lip
  if (t < 0.15) {
    return 0.305 + (t / 0.15) * 0.025;
  }
  if (t < 0.55) {
    const u = (t - 0.15) / 0.40;
    return 0.33 + Math.sin(u * Math.PI * 0.5) * 0.055;
  }
  const u = (t - 0.55) / 0.45;
  // Swell peaks around t = 0.78 (r = 0.445) then tapers slightly to rim (r = 0.415)
  const swell = Math.sin(u * Math.PI * 0.85) * 0.062;
  const base = 0.385 + u * 0.03;
  return base + swell;
}

/**
 * Convert normalized liquid fill (0..1) into upright stout-foam interface height Y.
 * Accounts for the wider upper tulip volume so the level drops faster near the narrow base
 * and more steadily across the G!
 */
export function fillToStoutY(fill, foamThickness = PINT.defaultFoam) {
  const f = Math.max(0, Math.min(1, fill));
  const maxStoutTop = PINT.rimY - foamThickness - 0.015;
  const span = maxStoutTop - PINT.innerBottom;
  // Mild nonlinear curve matching wider upper cross-section of a tulip glass
  const shaped = Math.pow(f, 0.82);
  return PINT.innerBottom + shaped * span;
}

/**
 * Minimum tilt angle (radians) at which the liquid+foam reaches the drinking lip.
 * As the pint empties, you must tilt steeper to keep drinking!
 */
export function rimContactAngle(fill, foamThickness = PINT.defaultFoam) {
  const topY = Math.min(PINT.rimY - 0.01, fillToStoutY(fill, foamThickness) + foamThickness);
  const gapToRim = Math.max(0.02, PINT.rimY - topY);
  const rRim = pintRadiusAt(PINT.rimY);
  // tan(theta) ~= gapToRim / rRim
  return Math.atan2(gapToRim, rRim * 0.92);
}

/**
 * Create a fresh pint state.
 */
export function createPintState(opts = {}) {
  const foamThickness = opts.foamThickness ?? PINT.defaultFoam;
  const swayAmp = opts.swayAmp ?? 0.0;
  return {
    fill: PINT.initialVolume,
    foamThickness,
    swayAmp,
    tiltAngle: 0,       // radians: 0 = upright on bar, >0 = tilted toward mouth
    tiltVel: 0,
    sloshAngle: 0,      // relative liquid slosh oscillation (radians)
    sloshVel: 0,
    lift: 0,            // 0 = resting on bar, 1 = raised to mouth
    isFlowing: false,
    hasDrunk: false,
    drinkDuration: 0,
    settledTimer: 0
  };
}

/**
 * Advance pint tilt, slosh spring-damper, and liquid consumption by dt seconds.
 * @param {object} pint
 * @param {number} dt
 * @param {number} targetTilt01 - 0 (upright) to 1 (full tilt toward mouth)
 * @param {boolean} allowDrink - whether liquid can flow out
 */
export function stepPintPhysics(pint, dt, targetTilt01, allowDrink = true) {
  const clampedTarget = Math.max(0, Math.min(1, targetTilt01));
  const desiredTilt = clampedTarget * PINT.maxTiltRad;
  const desiredLift = clampedTarget > 0.04 ? Math.min(1, 0.35 + clampedTarget * 0.65) : 0;

  // Smooth spring response for raising & tilting the heavy pint glass
  const prevTilt = pint.tiltAngle;
  const tiltStiffness = clampedTarget > 0.05 ? 7.2 : 8.8;
  pint.tiltAngle += (desiredTilt - pint.tiltAngle) * Math.min(1, dt * tiltStiffness);
  pint.tiltVel = (pint.tiltAngle - prevTilt) / Math.max(0.001, dt);
  pint.lift += (desiredLift - pint.lift) * Math.min(1, dt * 7.5);

  // Slosh spring-damper driven by angular acceleration of the glass
  const sloshForce = -pint.tiltVel * 0.42;
  const k = 28.0;
  const damp = 4.6;
  const sloshAcc = sloshForce - k * pint.sloshAngle - damp * pint.sloshVel;
  pint.sloshVel += sloshAcc * dt;
  pint.sloshAngle = Math.max(-0.32, Math.min(0.32, pint.sloshAngle + pint.sloshVel * dt));

  // Liquid drinking flow when tilted past rim contact angle
  const contactAng = rimContactAngle(pint.fill, pint.foamThickness);
  const excess = pint.tiltAngle - contactAng;

  if (allowDrink && excess > 0.02 && pint.fill > 0.02) {
    pint.isFlowing = true;
    pint.hasDrunk = true;
    pint.drinkDuration += dt;
    // Flow rate scales smoothly with how steeply you tip the pint (comfortable ~2.4s to reach the G)
    const flowRate = 0.095 + Math.min(0.30, excess * 0.28);
    pint.fill = Math.max(0.02, pint.fill - flowRate * dt);
    // Foam compresses very slightly as you drink through it, keeping a rich creamy head
    pint.foamThickness = Math.max(0.145, pint.foamThickness - dt * 0.006);
  } else {
    pint.isFlowing = false;
  }

  // Track settling once upright after drinking
  if (!allowDrink || (pint.hasDrunk && clampedTarget < 0.02)) {
    const isCalm = Math.abs(pint.tiltAngle) < 0.025 && Math.abs(pint.sloshAngle) < 0.025 && Math.abs(pint.sloshVel) < 0.06;
    if (isCalm) pint.settledTimer += dt;
    else pint.settledTimer = 0;
  } else {
    pint.settledTimer = 0;
  }

  return {
    stoutY: fillToStoutY(pint.fill, pint.foamThickness),
    contactAngle: contactAng,
    isFlowing: pint.isFlowing
  };
}

/**
 * Evaluate how closely the stout-foam boundary line split the horizontal bar of the "G".
 */
export function evaluateSplit(stoutY, targetGY = PINT.targetGY) {
  const diffUnits = stoutY - targetGY;
  const diffMm = Number((diffUnits * 100).toFixed(1)); // + = too high (drank too little), - = too low (drank too much)
  const absMm = Math.abs(diffMm);

  // Smooth accuracy curve: 0mm = 100%, 1mm = 97%, 3mm = 90%, 10mm = 62%, 25mm+ = 0%
  const score = Math.max(0, Math.min(100, Math.round(100 * Math.exp(-Math.pow(absMm / 14.5, 1.35)))));

  let tier, title, subtitle;
  if (absMm <= 1.2) {
    tier = "legendary";
    title = "LEGENDARY SPLIT! 🍀";
    subtitle = "Chirurgico! Hai spaccato la G al millimetro — pinta offerta dal pub!";
  } else if (absMm <= 3.2) {
    tier = "proper";
    title = "PROPER SPLIT! 🍺";
    subtitle = "Perfetto! La linea della Guinness taglia la G in pieno!";
  } else if (absMm <= 7.0) {
    tier = "close";
    title = diffMm > 0 ? "UN PELO ALTO!" : "UN PELO BASSO!";
    subtitle = diffMm > 0
      ? "Quasi! Serviva mezzo sorso in più per centrare la G."
      : "Ci eri quasi! Hai bevuto appena un filo troppo.";
  } else {
    tier = "miss";
    title = diffMm > 0 ? "TROPPO TIMIDO! 😅" : "TROPPA SETE! 🍻";
    subtitle = diffMm > 0
      ? "Devi fare un bel sorso deciso per scendere fino alla G!"
      : "Sei sceso ben oltre la G — almeno era buona!";
  }

  return {
    diffMm,
    absMm,
    score,
    tier,
    title,
    subtitle,
    isSplit: absMm <= 3.2
  };
}
