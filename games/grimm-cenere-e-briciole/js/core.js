/*
 * GRIMM: Cenere e Briciole · core
 * -------------------------------
 * Pure helpers shared by the game (window.GrimmCore) and the Node tests.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.GrimmCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var CORRIDOR_Y_MIN = -250;
  var CORRIDOR_Y_MAX = 1130;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, f) { return a + (b - a) * f; }

  /* Deterministic PRNG for the forest layout. */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* The walkable path: wide clearing at the lantern, a sinuous corridor north. */
  function corridorHalfWidth(y) {
    return y > 680 ? 300 : 205 + Math.sin(y * 0.01) * 40;
  }

  function clampToCorridor(entity, yMin, yMax) {
    var r = entity.radius || 0;
    var lo = yMin === undefined ? CORRIDOR_Y_MIN : yMin;
    var hi = yMax === undefined ? CORRIDOR_Y_MAX : yMax;
    entity.y = clamp(entity.y, lo + r, hi - r);
    var half = corridorHalfWidth(entity.y);
    entity.x = clamp(entity.x, -half + r, half - r);
    return entity;
  }

  function clampToCircle(entity, cx, cy, radius) {
    var r = entity.radius || 0;
    var dx = entity.x - cx, dy = entity.y - cy;
    var d = Math.hypot(dx, dy);
    var max = radius - r;
    if (d > max && d > 0.001) {
      entity.x = cx + (dx / d) * max;
      entity.y = cy + (dy / d) * max;
    }
    return entity;
  }

  /* Keep an entity inside the world: corridor, boss arena, fog gate, trees. */
  function resolveSpace(entity, opts) {
    var o = opts || {};
    var arena = o.arena || { x: 0, y: -640, radius: 370 };
    var gateY = o.gateY === undefined ? CORRIDOR_Y_MIN : o.gateY;
    var r = entity.radius || 0;

    entity.y = Math.min(entity.y, (o.yMax === undefined ? CORRIDOR_Y_MAX : o.yMax) - r);

    if (entity.y < gateY) {
      /* the arena: after the boss is dead a gap at the south edge lets you out */
      var nearExit = entity.y > arena.y + arena.radius - 110 && Math.abs(entity.x - arena.x) < 95;
      var canLeave = o.bossDefeated && nearExit;
      if (!canLeave) clampToCircle(entity, arena.x, arena.y, arena.radius);
    } else {
      var half = corridorHalfWidth(entity.y);
      entity.x = clamp(entity.x, -half + r, half - r);
      if (o.blockGate && !o.bossDefeated && !o.bossFightActive && entity === o.player) {
        entity.y = Math.max(entity.y, gateY + r + 4);
      }
    }

    if (o.trees) resolveTrees(entity, o.trees);
    return entity;
  }

  /* Push an entity out of tree trunks. */
  function resolveTrees(entity, trees) {
    var r = entity.radius || 0;
    for (var i = 0; i < trees.length; i++) {
      var t = trees[i];
      var dx = entity.x - t.x, dy = entity.y - t.y;
      var d = Math.hypot(dx, dy);
      var min = r + t.r * 0.65;
      if (d < min && d > 0.001) {
        entity.x += (dx / d) * (min - d);
        entity.y += (dy / d) * (min - d);
      }
    }
    return entity;
  }

  /* ── progression ── */
  function levelCost(level) { return Math.round(50 * Math.pow(1.42, level - 1)); }
  function maxHp(vit) { return 80 + vit * 20; }
  function maxStamina(end) { return 82 + end * 18; }
  function attackDamage(str, heavy) {
    var base = 18 + str * 6;
    return heavy ? Math.round(base * 1.85) : base;
  }

  /* ── save ── */
  function normalizeSave(raw) {
    var base = { level: 1, vit: 1, end: 1, str: 1, crumbs: 0, bossDefeated: false, dropped: null };
    if (!raw || typeof raw !== "object") return base;
    function n(v, d, lo, hi) {
      var x = Number(v);
      if (!isFinite(x)) return d;
      return clamp(Math.floor(x), lo, hi);
    }
    var out = {
      vit: n(raw.vit, 1, 1, 50),
      end: n(raw.end, 1, 1, 50),
      str: n(raw.str, 1, 1, 50),
      crumbs: n(raw.crumbs, 0, 0, 999999),
      bossDefeated: raw.bossDefeated === true,
      dropped: null
    };
    out.level = out.vit + out.end + out.str - 2;
    if (raw.dropped && isFinite(raw.dropped.x) && isFinite(raw.dropped.y)) {
      out.dropped = {
        x: Number(raw.dropped.x),
        y: Number(raw.dropped.y),
        amount: n(raw.dropped.amount, 0, 0, 999999)
      };
    }
    return out;
  }

  return {
    CORRIDOR_Y_MIN: CORRIDOR_Y_MIN,
    CORRIDOR_Y_MAX: CORRIDOR_Y_MAX,
    clamp: clamp,
    lerp: lerp,
    mulberry32: mulberry32,
    corridorHalfWidth: corridorHalfWidth,
    clampToCorridor: clampToCorridor,
    clampToCircle: clampToCircle,
    resolveSpace: resolveSpace,
    resolveTrees: resolveTrees,
    levelCost: levelCost,
    maxHp: maxHp,
    maxStamina: maxStamina,
    attackDamage: attackDamage,
    normalizeSave: normalizeSave
  };
});
