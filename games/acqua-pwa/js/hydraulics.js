/*
 * ACQUA · hydraulics
 * ------------------
 * Pure, testable core shared by the game (as window.AcquaPhysics) and the
 * Node test suite (as a CommonJS module).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.AcquaPhysics = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var IDEAL_MIN = 0.09, IDEAL_MAX = 0.35;
  var SLOW_MIN = 0.04, FAST_MAX = 0.55;
  var SOURCE_FLOW = 12;

  /* How much of the source a single segment lets through (0..1). */
  function capFactor(seg) {
    if (!seg) return 0;
    var s = seg.slope, f;
    if (s < SLOW_MIN) f = 0.12;
    else if (s < IDEAL_MIN) f = 0.55;
    else if (s <= IDEAL_MAX) f = 1;
    else if (s <= FAST_MAX) f = 0.85;
    else f = Math.max(0.3, 0.75 - (s - FAST_MAX) * 0.6);
    if (seg.type === "ground" && seg.localHi !== undefined) {
      if (seg.localHi > FAST_MAX) f *= 0.85;
      if (seg.localLo < SLOW_MIN) f *= 0.8;
    }
    return f * (seg.health == null ? 1 : seg.health) *
      (seg.broken ? 0.1 : 1) *
      (1 - (seg.stagn || 0) * 0.5) *
      (1 - (seg.eros || 0) * 0.5);
  }

  /* Spring melt feeds the aqueduct, summer dries it. */
  function seasonFactor(season) {
    return [1.15, 0.8, 1.0, 0.9][((season % 4) + 4) % 4];
  }

  /* Flow is the weakest segment, never the average. No channel = no water. */
  function computeFlow(segs, opts) {
    opts = opts || {};
    if (!segs || !segs.length) return 0;
    var source = (opts.sourceFlow || SOURCE_FLOW) *
      (opts.drought ? 0.5 : 1) *
      seasonFactor(opts.season || 0);
    var flow = source;
    for (var i = 0; i < segs.length; i++) {
      flow = Math.min(flow, source * capFactor(segs[i]));
    }
    return flow;
  }

  /* Stagnation and erosion build per second, not per frame. */
  function tickStrain(seg, dt) {
    if (!seg) return seg;
    if (seg.slope < SLOW_MIN) seg.stagn = Math.min(1, (seg.stagn || 0) + 0.12 * dt);
    else seg.stagn = Math.max(0, (seg.stagn || 0) - 0.3 * dt);
    if (seg.slope > FAST_MAX) seg.eros = Math.min(1, (seg.eros || 0) + 0.09 * dt);
    else seg.eros = Math.max(0, (seg.eros || 0) - 0.24 * dt);
    return seg;
  }

  /* Health decay per second: worse outside the safe slope band. */
  function healthRate(seg) {
    var rate = 0.0022;
    if (seg.slope > FAST_MAX) rate += 0.006;
    if (seg.slope < SLOW_MIN) rate += 0.004;
    return rate;
  }

  function repairCost(len) { return Math.round(40 + len * 0.1); }
  function score(totalWater, buildings) { return Math.floor(totalWater / 10 + buildings * 20); }

  return {
    IDEAL_MIN: IDEAL_MIN,
    IDEAL_MAX: IDEAL_MAX,
    SLOW_MIN: SLOW_MIN,
    FAST_MAX: FAST_MAX,
    SOURCE_FLOW: SOURCE_FLOW,
    capFactor: capFactor,
    seasonFactor: seasonFactor,
    computeFlow: computeFlow,
    tickStrain: tickStrain,
    healthRate: healthRate,
    repairCost: repairCost,
    score: score
  };
});
