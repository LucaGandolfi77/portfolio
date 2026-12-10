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

    if (entity.y < -1750 && o.furnaceArena) {
      var fa = o.furnaceArena;
      var nearFurnaceExit = entity.y > fa.y + fa.radius - 110 && Math.abs(entity.x - fa.x) < 95;
      if (!(o.witchDefeated && nearFurnaceExit)) clampToCircle(entity, fa.x, fa.y, fa.radius);
    } else if (entity.y < -1000 && o.bossDefeated) {
      var fHalf = 175;
      entity.x = clamp(entity.x, -fHalf + r, fHalf - r);
      if (o.blockFurnaceGate && !o.witchDefeated && !o.witchFightActive && entity === o.player) {
        entity.y = Math.max(entity.y, -1750 + r + 4);
      }
    } else if (entity.y < gateY) {
      /* the arena: after the boss is dead a gap at the south edge lets you out, and north into the Furnace */
      var nearExit = entity.y > arena.y + arena.radius - 110 && Math.abs(entity.x - arena.x) < 95;
      var nearNorthExit = entity.y < arena.y - arena.radius + 110 && Math.abs(entity.x - arena.x) < 95;
      var canLeave = o.bossDefeated && (nearExit || (o.furnaceArena && nearNorthExit));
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

  /* ── weapons & relics ── */
  var WEAPONS = {
    axe: { id: 'axe', name: 'Accetta di Cenere', cost: 0, dmgMult: 1.0, range: 64, arc: 1.35, staminaMult: 1.0, riposteMult: 2.5, desc: 'Bilanciata e affilata nella cenere.' },
    shears: { id: 'shears', name: 'Forbici della Sarta', cost: 80, dmgMult: 0.88, range: 58, arc: 1.15, staminaMult: 0.78, riposteMult: 3.1, desc: 'Rapide, consuma meno vigore, letale in Riposte.' },
    bell: { id: 'bell', name: 'Campana di Ferro', cost: 140, dmgMult: 1.25, range: 76, arc: 1.65, staminaMult: 1.28, riposteMult: 2.6, desc: 'Pesante e ampia, scuote i nemici con rintocchi.' }
  };

  var RELICS = {
    none: { id: 'none', name: 'Nessuna Reliquia', cost: 0, desc: 'Nessun effetto attivo.' },
    wolf_tooth: { id: 'wolf_tooth', name: 'Dente di Lupo', cost: 70, desc: 'Ripristina 28 Vigore ad ogni parata perfetta.' },
    gold_crumb: { id: 'gold_crumb', name: "Briciola d'Oro", cost: 95, desc: '+30% Briciole raccolte dai nemici.' },
    mirror_shard: { id: 'mirror_shard', name: 'Scheggia di Specchio', cost: 110, desc: 'Cura 10 HP dopo un Colpo Critico o uccisione.' }
  };

  var BESTIARY = {
    hound: { id: 'hound', name: 'Segugio d\'Ombra', zone: 'Foresta Nera', desc: 'Mastino nato dalle paure del sentiero. Balza rapido dopo un ringhio.' },
    puppet: { id: 'puppet', name: 'Marionetta di Legno', zone: 'Sentiero dei Rovi', desc: 'Burattino spezzato guidato da fili invisibili. Colpisce con lentezza letale.' },
    crow: { id: 'crow', name: 'Corvo delle Spine', zone: 'Foresta Nera', desc: 'Divora le briciole dei viandanti e scaglia aculei d\'ombra a distanza.' },
    cinder: { id: 'cinder', name: 'Spirito della Brace', zone: 'Fornace della Strega', desc: 'Frammento di carbone vivo che custodisce le cantine ardenti.' },
    wolf: { id: 'wolf', name: 'Il Grande Lupo Nero', zone: 'Capanna di Marzapane', desc: 'Guardiano della radura nord. In Furia Nera scatena onde d\'ombra.' },
    witch: { id: 'witch', name: 'La Strega del Forno', zone: 'Fornace della Strega', desc: 'Signora dello zucchero bruciato. Evoca braci e anelli di fiamma.' }
  };

  var ACHIEVEMENTS = {
    first_parry: { id: 'first_parry', it: "Lama d'Argento", en: 'Silver Blade', descIt: 'Esegui un Colpo Critico (Riposte).', descEn: 'Land a Riposte critical.' },
    wolf_slayer: { id: 'wolf_slayer', it: 'Cacciatore del Lupo', en: 'Wolf Slayer', descIt: 'Sconfiggi il Grande Lupo Nero.', descEn: 'Defeat the Great Black Wolf.' },
    witch_slayer: { id: 'witch_slayer', it: 'Spegni-Braci', en: 'Ember Quencher', descIt: 'Sconfiggi la Strega del Forno.', descEn: 'Defeat the Oven Witch.' },
    no_hit_boss: { id: 'no_hit_boss', it: 'Ombra Intoccabile', en: 'Untouchable Shadow', descIt: 'Sconfiggi un Boss senza subire danni.', descEn: 'Defeat a Boss without taking damage.' },
    full_bestiary: { id: 'full_bestiary', it: 'Cronista dei Grimm', en: 'Grimm Chronicler', descIt: 'Completa tutte le voci del Bestiario.', descEn: 'Unlock all Bestiary entries.' },
    ng_plus: { id: 'ng_plus', it: 'Favola Eterna', en: 'Eternal Tale', descIt: 'Inizia una Favola Oscura II (NG+).', descEn: 'Start a New Game+ run.' }
  };

  /* ── progression ── */
  function levelCost(level) { return Math.round(50 * Math.pow(1.42, level - 1)); }
  function maxHp(vit) { return 80 + vit * 20; }
  function maxStamina(end) { return 82 + end * 18; }
  function attackDamage(str, heavy, weaponId, comboStep) {
    var w = WEAPONS[weaponId] || WEAPONS.axe;
    var base = (18 + str * 6) * w.dmgMult;
    if (heavy) return Math.round(base * 1.85);
    var comboMult = comboStep === 2 ? 1.32 : (comboStep === 1 ? 1.1 : 1.0);
    return Math.round(base * comboMult);
  }

  /* ── save ── */
  function normalizeSave(raw) {
    var base = {
      level: 1, vit: 1, end: 1, str: 1, crumbs: 0, bossDefeated: false, witchDefeated: false,
      ngPlus: 0, woodcutterQuest: 0, emberDust: 1, baitStone: 1, bestiary: {}, dropped: null,
      weapon: 'axe', unlockedWeapons: ['axe'], relic: 'none', unlockedRelics: ['none'],
      honeyShards: [], shortcutOpen: false, achievements: []
    };
    if (!raw || typeof raw !== "object") return base;
    function n(v, d, lo, hi) {
      var x = Number(v);
      if (!isFinite(x)) return d;
      return clamp(Math.floor(x), lo, hi);
    }
    var uw = Array.isArray(raw.unlockedWeapons) ? raw.unlockedWeapons.filter(function (id) { return !!WEAPONS[id]; }) : ['axe'];
    if (uw.indexOf('axe') < 0) uw.unshift('axe');
    var ur = Array.isArray(raw.unlockedRelics) ? raw.unlockedRelics.filter(function (id) { return !!RELICS[id]; }) : ['none'];
    if (ur.indexOf('none') < 0) ur.unshift('none');
    var hs = Array.isArray(raw.honeyShards) ? raw.honeyShards.filter(function (id) { return typeof id === 'string'; }) : [];
    var ach = Array.isArray(raw.achievements) ? raw.achievements.filter(function (id) { return !!ACHIEVEMENTS[id]; }) : [];
    var best = {};
    if (raw.bestiary && typeof raw.bestiary === 'object') {
      Object.keys(BESTIARY).forEach(function (k) {
        if (raw.bestiary[k]) best[k] = n(raw.bestiary[k], 0, 0, 9999);
      });
    }
    var out = {
      vit: n(raw.vit, 1, 1, 50),
      end: n(raw.end, 1, 1, 50),
      str: n(raw.str, 1, 1, 50),
      crumbs: n(raw.crumbs, 0, 0, 999999),
      bossDefeated: raw.bossDefeated === true,
      witchDefeated: raw.witchDefeated === true,
      ngPlus: n(raw.ngPlus, 0, 0, 10),
      woodcutterQuest: n(raw.woodcutterQuest, 0, 0, 2),
      emberDust: n(raw.emberDust, 1, 0, 99),
      baitStone: n(raw.baitStone, 1, 0, 99),
      bestiary: best,
      dropped: null,
      weapon: WEAPONS[raw.weapon] && uw.indexOf(raw.weapon) >= 0 ? raw.weapon : 'axe',
      unlockedWeapons: uw,
      relic: RELICS[raw.relic] && ur.indexOf(raw.relic) >= 0 ? raw.relic : 'none',
      unlockedRelics: ur,
      honeyShards: hs,
      shortcutOpen: raw.shortcutOpen === true,
      achievements: ach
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
    WEAPONS: WEAPONS,
    RELICS: RELICS,
    BESTIARY: BESTIARY,
    ACHIEVEMENTS: ACHIEVEMENTS,
    normalizeSave: normalizeSave
  };
});
