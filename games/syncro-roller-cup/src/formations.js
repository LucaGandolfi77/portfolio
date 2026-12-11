/**
 * Syncro Roller Cup — Parametric 16-Skater Synchronized Choreography Engine
 * Computes normalized rink positions (x in [-0.88..0.88], y in [-0.88..0.88])
 * and travel heading angle for each of the 16 girls at time t.
 */

const TAU = Math.PI * 2;

/**
 * Returns ideal formation slot { x, y, tangentAngle, outerWeight }
 * for skater index 0..15 at elapsed seconds `t`.
 */
export function getFormationSlot(figureId, index, t, opts = {}) {
  const speed = opts.speedMult ?? 1.0;
  const reverse = opts.reverseAxis && t > (opts.duration ?? 24) * 0.48;
  const dir = reverse ? -1 : 1;
  // Smooth continuous phase even across axis reversal
  const pivotT = (opts.duration ?? 24) * 0.48;
  const phaseT = opts.reverseAxis && t > pivotT
    ? pivotT - (t - pivotT)
    : t;
  const p = phaseT * speed;

  let x = 0;
  let y = 0;
  let outerWeight = 0.5;

  switch (figureId) {
    case 'circle': {
      // Sweeping 16-skater rotating ring drifting in a graceful vertical Lissajous
      const angle = (index / 16) * TAU + p * 0.62;
      const pulse = 0.54 + 0.06 * Math.sin(p * 1.15);
      const driftX = 0.14 * Math.sin(p * 0.45);
      const driftY = 0.20 * Math.cos(p * 0.38);
      x = driftX + Math.cos(angle) * pulse;
      y = driftY + Math.sin(angle) * (pulse * 1.06);
      outerWeight = 0.55;
      break;
    }

    case 'pinwheel': {
      // 4 spokes of 4 skaters rotating around center pivots (indices 0..3 near center, 12..15 outer wings!)
      const spoke = index % 4;
      const tier = Math.floor(index / 4); // 0 = pivot, 1 = mid-in, 2 = mid-out, 3 = outer wing
      const baseAngle = spoke * (TAU / 4) + p * 0.68;
      // Slight elegant curve on the spokes
      const bend = tier * 0.055 * dir;
      const r = 0.17 + tier * 0.195;
      const driftY = 0.12 * Math.sin(p * 0.42);
      x = Math.cos(baseAngle - bend) * r;
      y = driftY + Math.sin(baseAngle - bend) * r * 1.06;
      outerWeight = tier / 3;
      break;
    }

    case 'block': {
      // Crisp 4x4 phalanx block carving vertical sweeps + synchronized horizontal weave
      const col = index % 4; // 0..3
      const row = Math.floor(index / 4); // 0..3
      const spacingX = 0.22;
      const spacingY = 0.21;
      const cx = (col - 1.5) * spacingX;
      const cy = (row - 1.5) * spacingY;
      // Subtle diamond-shear wave & sweeping rink travel
      const shear = 0.09 * Math.sin(p * 1.25 + row * 0.45);
      const travelX = 0.19 * Math.sin(p * 0.55);
      const travelY = 0.34 * Math.sin(p * 0.44);
      const tilt = 0.16 * Math.sin(p * 0.55);
      const rx = (cx + shear) * Math.cos(tilt) - cy * Math.sin(tilt);
      const ry = (cx + shear) * Math.sin(tilt) + cy * Math.cos(tilt);
      x = travelX + rx;
      y = travelY + ry;
      outerWeight = (col === 0 || col === 3 || row === 0 || row === 3) ? 0.75 : 0.3;
      break;
    }

    case 'starburst': {
      // Inner 8 and outer 8 counter-rotating and blooming in & out!
      const isOuter = index >= 8;
      const k = index % 8;
      const bloom = 0.5 + 0.5 * Math.sin(p * 0.95);
      const r = isOuter
        ? 0.46 + 0.28 * bloom
        : 0.22 + 0.16 * (1 - bloom);
      const ang = (k / 8) * TAU + (isOuter ? p * 0.55 : -p * 0.72) + (isOuter ? 0 : Math.PI / 8);
      x = Math.cos(ang) * r;
      y = Math.sin(ang) * r * 1.08;
      outerWeight = isOuter ? 0.85 : 0.35;
      break;
    }

    case 'intersection': {
      // Two 8-girl lines charging from opposite sides and cleanly interlocking at center!
      const group = index < 8 ? 0 : 1; // 0 = left-to-right line, 1 = right-to-left line
      const slot = index % 8; // 0..7 along the line
      // Staggered vertical slots so they slice right between each other without colliding!
      const laneSpacing = 0.19;
      const baseLineY = (slot - 3.5) * laneSpacing + (group === 0 ? -0.045 : 0.045);
      // Oscillate across X with smooth pause at ends and high velocity through center
      const wave = Math.sin(p * 0.78);
      const spanX = 0.68;
      const sign = group === 0 ? 1 : -1;
      x = sign * wave * spanX;
      // Subtle graceful bow in the line as they pass
      const bow = 0.07 * Math.cos(p * 0.78) * Math.sin((slot / 7) * Math.PI);
      y = baseLineY + bow * sign;
      outerWeight = Math.abs(wave) < 0.35 ? 0.95 : 0.5;
      break;
    }

    case 'ribbon':
    default: {
      // Flowing 16-skater serpentine S-curve ribbon gliding endlessly through figure-8 loops
      const delay = index * 0.21;
      const u = p * 0.88 - delay;
      x = 0.66 * Math.sin(u);
      y = 0.74 * Math.sin(u * 0.5) * Math.cos(u * 0.25) + 0.24 * Math.cos(u * 1.0);
      // Clamp gracefully inside rink
      y = Math.max(-0.80, Math.min(0.80, y));
      outerWeight = index / 15;
      break;
    }
  }

  return { x, y, outerWeight };
}

/**
 * Compute full skater kinematic slot including instantaneous velocity angle
 * (by central finite difference).
 */
export function getFormationKinematics(figureId, index, t, opts = {}) {
  const dt = 0.04;
  const cur = getFormationSlot(figureId, index, t, opts);
  const nxt = getFormationSlot(figureId, index, t + dt, opts);
  const vx = (nxt.x - cur.x) / dt;
  const vy = (nxt.y - cur.y) / dt;
  const angle = Math.atan2(vy, vx);
  const speed = Math.hypot(vx, vy);
  return { ...cur, vx, vy, angle, speed };
}

/**
 * Sample guide lines for visual rendering on the parquet floor
 * (connects spokes, circles, intersection lines, or ribbon curve).
 */
export function getFormationGuides(figureId, skaters) {
  if (!skaters || skaters.length < 16) return [];
  const lines = [];
  if (figureId === 'circle') {
    const ring = skaters.map((s) => ({ x: s.targetX, y: s.targetY }));
    ring.push(ring[0]);
    lines.push(ring);
  } else if (figureId === 'pinwheel') {
    for (let spoke = 0; spoke < 4; spoke++) {
      const pts = [];
      for (let tier = 0; tier < 4; tier++) {
        const s = skaters[tier * 4 + spoke];
        pts.push({ x: s.targetX, y: s.targetY });
      }
      lines.push(pts);
    }
  } else if (figureId === 'block') {
    for (let r = 0; r < 4; r++) {
      lines.push([0, 1, 2, 3].map((c) => ({ x: skaters[r * 4 + c].targetX, y: skaters[r * 4 + c].targetY })));
    }
    for (let c = 0; c < 4; c++) {
      lines.push([0, 1, 2, 3].map((r) => ({ x: skaters[r * 4 + c].targetX, y: skaters[r * 4 + c].targetY })));
    }
  } else if (figureId === 'starburst') {
    const inner = skaters.slice(0, 8).map((s) => ({ x: s.targetX, y: s.targetY }));
    inner.push(inner[0]);
    const outer = skaters.slice(8, 16).map((s) => ({ x: s.targetX, y: s.targetY }));
    outer.push(outer[0]);
    lines.push(inner, outer);
  } else if (figureId === 'intersection') {
    lines.push(skaters.slice(0, 8).map((s) => ({ x: s.targetX, y: s.targetY })));
    lines.push(skaters.slice(8, 16).map((s) => ({ x: s.targetX, y: s.targetY })));
  } else if (figureId === 'ribbon') {
    lines.push(skaters.map((s) => ({ x: s.targetX, y: s.targetY })));
  }
  return lines;
}
