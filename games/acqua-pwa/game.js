/*
 * ACQUA — l'ingegnere degli acquedotti · la pendenza è la meccanica
 * Tracci canali sul terreno, archi sui valli, cunicoli sotto le colline.
 * Sim idraulica onesta: portata = min delle capacità di segmento;
 * pendenza troppo piana = ristagno, troppo ripida = erosione.
 * Canvas 2D, profilo altimetrico 1D, zero asset.
 */
(function () {
  "use strict";

  /* ===== Config ===== */
  var P = window.AcquaPhysics;
  var W = 1720, H_ELEV = 640;          // larghezza mondo, range quote
  var DAY = 180;                        // secondi per stagione
  var SOURCE_FLOW = P.SOURCE_FLOW;
  var IDEAL_MIN = P.IDEAL_MIN, IDEAL_MAX = P.IDEAL_MAX;
  var SLOW_MIN = P.SLOW_MIN, FAST_MAX = P.FAST_MAX;
  var ARCH_MAX_PILLAR = 130, TUNNEL_DEPTH = 90;
  var COST_GROUND = 1.2, COST_ARCH = 2.0, COST_TUNNEL = 3.0, PILLAR_COST = 0.5;
  var START_MONEY = 3500;
  var SAVE_KEY = "acqua-save-v1", SAVE_VERSION = 1;
  var SEASONS = ["Primavera", "Estate", "Autunno", "Inverno"];

  function defaultState() {
    return {
      money: START_MONEY, nodes: [], segs: [], buildings: [],
      year: 1, yearT: 0, season: 0,
      flow: 0, demand: 0, satisfaction: 1,
      drought: 0, droughtNext: 60,
      ghost: null,
      selSeg: -1, over: false, shake: 0,
      time: 0, totalWater: 0, discontent: 0,
      seed: 0, growT: 0
    };
  }

  var state = defaultState();
  var terrainPts = [];
  var canvas, ctx;
  var view = { w: 0, h: 0, dpr: 1, scale: 1, ox: 0, oy: 0 };
  var Sound, Particles;
  var ART = {}, ART_META = {};
  var ART_FILES = {
    fontana: "assets/bld-fontana.webp",
    insula: "assets/bld-insula.webp",
    taverna: "assets/bld-taverna.webp",
    terme: "assets/bld-terme.webp",
    castellum: "assets/castellum.webp",
    source: "assets/source.webp"
  };
  var toastT = null;
  var press = null;
  var bootSave = null;

  /* ===== Utils ===== */
  function $(id) { return document.getElementById(id); }
  function toast(msg) {
    var el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastT);
    toastT = setTimeout(function () { el.classList.add("hidden"); }, 3000);
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, f) { return a + (b - a) * f; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function dist2(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
  function fmtE(n) { var neg = n < 0; n = Math.round(Math.abs(n)); return (neg ? "−€ " : "€ ") + n; }
  function fmtNum(n) { return Math.round(n).toLocaleString("it-IT"); }
  function terrainAt(x) {
    x = clamp(x, 0, W);
    for (var i = 1; i < terrainPts.length; i++) {
      if (x <= terrainPts[i].x) {
        var a = terrainPts[i - 1], b = terrainPts[i];
        return lerp(a.e, b.e, (x - a.x) / (b.x - a.x || 1));
      }
    }
    return terrainPts[terrainPts.length - 1].e;
  }
  function yOf(e) { return H_ELEV - e; }

  /* ===== Art (Blender sprites, with the canvas shapes as fallback) ===== */
  function measureAlpha(img) {
    var c = document.createElement("canvas");
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    var x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    var d = x.getImageData(0, 0, c.width, c.height).data;
    var minX = c.width, minY = c.height, maxX = -1, maxY = -1;
    for (var y = 0; y < c.height; y++) {
      for (var xx = 0; xx < c.width; xx++) {
        if (d[(y * c.width + xx) * 4 + 3] > 8) {
          if (xx < minX) minX = xx;
          if (xx > maxX) maxX = xx;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return { x: 0, y: 0, w: c.width, h: c.height };
    return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  }

  function loadArt() {
    Object.keys(ART_FILES).forEach(function (key) {
      var img = new Image();
      img.onload = function () { ART[key] = img; ART_META[key] = measureAlpha(img); };
      img.src = ART_FILES[key];
    });
  }

  function drawArt(key, x, y, targetH) {
    var img = ART[key], mt = ART_META[key];
    if (!img || !mt) return false;
    var s = targetH / mt.h;
    ctx.drawImage(img, mt.x, mt.y, mt.w, mt.h, x - mt.w * s / 2, y - mt.h * s, mt.w * s, mt.h * s);
    return true;
  }

  /* ===== Sound ===== */
  function initSound() {
    Sound = R2.makeSound({
      place:  [330, 0.1, "triangle"],
      build:  [200, 0.12, "square"],
      coin:   [740, 0.09, "sine"],
      error:  [110, 0.15, "sawtooth"],
      crack:  [1400, 0.12, "sawtooth"],
      fix:    [520, 0.1, "sine"],
      die:    [80, 0.6, "sine"],
      season: [440, 0.15, "sine"],
    });
    Particles = R2.makeParticles();
  }

  /* ===== Terreno (daily seed) ===== */
  function genTerrain() {
    var rng = R2.mulberry32(state.seed);
    function rr(a, b) { return a + rng() * (b - a); }
    var hillRise = rng() < 0.5 ? 22 : 150;   // collina bassa (arco) o alta (cunicolo obbligato)
    terrainPts = [
      { x: 0, e: 540 },
      { x: 120, e: 540 },
      { x: 480, e: 386 },
      { x: 560, e: 372 },
      { x: 780, e: 362 },
      { x: 1000, e: 330 },
      { x: 1140, e: 330 + hillRise },
      { x: 1300, e: 330 + hillRise - 58 },
      { x: 1450, e: 330 + hillRise - 105 },
      { x: 1600, e: 170 },
      { x: W, e: 162 },
    ];
    for (var i = 1; i < terrainPts.length - 1; i++) {
      terrainPts[i].e += Math.sin(i * 12.9898 + state.seed) * 5;
    }
  }

  /* ===== Nodi & segmenti ===== */
  function lastNode() { return state.nodes[state.nodes.length - 1]; }
  function makeNode(x, e, type) {
    var n = { x: x, e: e, type: type };
    state.nodes.push(n);
    if (state.nodes.length > 1) {
      var prev = state.nodes[state.nodes.length - 2];
      var len = Math.hypot(x - prev.x, e - prev.e);
      var seg = {
        ax: prev.x, ay: prev.e, bx: x, by: e,
        len: len, slope: (prev.e - e) / (x - prev.x), type: type,
        health: 1, stagn: 0, eros: 0, broken: false,
      };
      if (type === "ground") {
        var lo = 1e9, hi = -1e9;
        for (var k = 1; k < 8; k++) {
          var xm = lerp(prev.x, x, k / 8);
          var pm = lerp(prev.x, x, (k - 1) / 8);
          var ls = (terrainAt(pm) - terrainAt(xm)) / (xm - pm || 1);
          lo = Math.min(lo, ls); hi = Math.max(hi, ls);
        }
        seg.localLo = lo; seg.localHi = hi;
      }
      state.segs.push(seg);
    }
    return n;
  }
  function capFactor(seg) { return P.capFactor(seg); }
  function recomputeFlow() {
    state.flow = P.computeFlow(state.segs, { drought: state.drought > 0, season: state.season });
  }
  function degrade(dt) {
    state.segs.forEach(function (seg) {
      P.tickStrain(seg, dt);
      seg.health = Math.max(0.35, seg.health - P.healthRate(seg) * dt);
    });
  }

  /* ===== Città ===== */
  var BLD = [
    { key: "fontana", name: "Fontana", emoji: "⛲", demand: 2 },
    { key: "insula",  name: "Insula",  emoji: "🏠", demand: 1 },
    { key: "taverna", name: "Taverna", emoji: "🍷", demand: 1.5 },
    { key: "terme",   name: "Terme",   emoji: "♨️", demand: 5 },
  ];
  var BNAMES = ["Clodia", "Giulia", "Aurelia", "Flavia", "Camilla", "Prisca", "Larga", "Sulpicia"];

  function castellum() { return lastNode(); }
  function castDone() { return state.nodes.length > 1 && lastNode().type === "castellum"; }
  function updateCity(dt) {
    state.demand = 0;
    state.buildings.forEach(function (b) { state.demand += b.demand; });
    var served = Math.min(state.flow, state.demand);
    state.satisfaction = state.demand > 0 ? clamp(state.flow / state.demand, 0, 1) : 1;
    // reddito dal servizio
    state.money += served * 0.4 * dt;
    // crescita urbana: solo dopo il castellum
    if (castDone()) {
      state.totalWater += state.flow * dt;
      state.growT += dt;
      var cast = castellum();
      if (state.growT > 11 && state.satisfaction > 0.72 && state.buildings.length < 24) {
        state.growT = 0;
        var t = BLD[Math.floor(rand(0, BLD.length))];
        var x = clamp(cast.x + rand(-130, 110), 1150, W - 30);
        for (var tries = 0; tries < 8; tries++) {
          if (state.buildings.every(function (o) { return Math.abs(o.x - x) > 28; })) break;
          x = clamp(cast.x + rand(-130, 110), 1150, W - 30);
        }
        state.buildings.push({ x: x, type: t, demand: t.demand, name: BNAMES[Math.floor(rand(0, BNAMES.length))] });
        Sound.build();
      }
    }
    // malcontento
    if (state.demand > 3 && state.satisfaction < 0.4) {
      state.discontent += dt;
      if (state.discontent > 45) gameOver("La città si è ribellata: anni di gocce a metà hanno stancato notabili e plebei. L'acquedotto è stato abbandonato.");
    } else state.discontent = Math.max(0, state.discontent - dt);
    if (state.money < -300) gameOver("Bancarotta: i creditori hanno pignorato fino alle fistole in piombo.");
  }
  function gameOver(msg) {
    if (state.over) return;
    state.over = true;
    Sound.die();
    var best = Number(localStorage.getItem("acqua-best") || 0);
    var score = P.score(state.totalWater, state.buildings.length);
    if (score > best) { localStorage.setItem("acqua-best", String(score)); best = score; }
    R2.saveJSON("acqua-pwa", { highScore: best });
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    showModal("FINE DELL'ACQUEDOTTO", msg +
      "<br><br>Acqua convogliata: <b>" + fmtNum(state.totalWater) + "</b><br>Edifici serviti: <b>" + state.buildings.length + "</b><br>Punteggio: <b>" + score + "</b> (record: " + best + ")",
      [{ t: "↺ Nuova sorgente", f: resetGame, primary: true }]);
  }

  /* ===== Eventi ===== */
  function updateEvents(dt) {
    if (state.drought > 0) { state.drought -= dt; if (state.drought <= 0) toast("🌧️ È ripiovuto sui monti: la sorgente riacquista."); }
    state.droughtNext -= dt;
    if (state.droughtNext <= 0) {
      state.droughtNext = rand(50, 110);
      if (Math.random() < 0.55) {
        state.drought = rand(30, 55);
        toast("☀️ Siccità: la sorgente è a metà portata!");
      }
    }
    if (Math.random() < 0.072 * dt) {
      var worn = state.segs.filter(function (s) { return s.health < 0.75 && !s.broken; });
      if (worn.length) {
        var s2 = worn[Math.floor(rand(0, worn.length))];
        s2.broken = true;
        Sound.crack();
        state.shake = 5;
        toast("💥 Rottura! Un segmento logoro ha ceduto: toccalo e riparalo.");
        recomputeFlow();
      }
    }
  }

  /* ===== Input & costruzione ===== */
  function toWorld(e) {
    var r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left - view.ox) / view.scale,
      y: H_ELEV - (e.clientY - r.top - view.oy) / view.scale,
    };
  }
  function nodeTypeFor(x, e) {
    var t = terrainAt(x);
    if (e > t + 14) return e <= t + ARCH_MAX_PILLAR ? "arch" : null;
    if (e < t - 14) return e >= t - TUNNEL_DEPTH ? "tunnel" : null;
    return "ground";
  }
  function segmentValid(type, ax, ay, bx, by) {
    var steps = 8;
    for (var k = 1; k <= steps; k++) {
      var xm = lerp(ax, bx, k / steps), em = lerp(ay, by, k / steps);
      var t = terrainAt(xm);
      if (type === "arch" && em < t - 2) return { ok: false, why: "L'arco sprofonda nella collina: scegli una quota più alta." };
      if (type === "tunnel" && em > t - 5) return { ok: false, why: "Il cunicolo sbuca dal terreno: passa più a fondo." };
      if (type === "arch" && em > t + ARCH_MAX_PILLAR) return { ok: false, why: "Pilastri troppo alti (max " + ARCH_MAX_PILLAR + ")." };
      if (type === "tunnel" && em < t - TUNNEL_DEPTH) return { ok: false, why: "Cunicolo troppo profondo (max " + TUNNEL_DEPTH + " sotto il livello)." };
    }
    return { ok: true };
  }
  function buildCost(x1, e1, x2, e2, type) {
    var len = Math.hypot(x2 - x1, e2 - e1);
    var cost = len * (type === "ground" ? COST_GROUND : type === "arch" ? COST_ARCH : COST_TUNNEL);
    if (type === "arch") {
      for (var k = 1; k < 8; k++) {
        var xm = lerp(x1, x2, k / 8);
        var em = lerp(e1, e2, k / 8);
        cost += Math.max(0, em - terrainAt(xm)) * PILLAR_COST;
      }
    }
    return Math.round(cost);
  }
  function setupInput() {
    canvas.addEventListener("pointerdown", function (e) {
      if (state.over) return;
      var w = toWorld(e);
      if (state.nodes.length === 0) return;
      /* tapping a segment label selects it for repair */
      var hit = 18 / view.scale;
      var nearest = -1, best = hit * hit;
      state.segs.forEach(function (seg, i) {
        if (dist2(w.x, w.y, (seg.ax + seg.bx) / 2, (seg.ay + seg.by) / 2) < best) {
          best = dist2(w.x, w.y, (seg.ax + seg.bx) / 2, (seg.ay + seg.by) / 2);
          nearest = i;
        }
      });
      if (nearest >= 0) {
        state.selSeg = nearest;
        renderDock();
        Sound.place();
        return;
      }
      var last = lastNode();
      if (castDone()) { toast("🏛️ Il castellum chiude l'acquedotto: puoi ancora riparare i segmenti."); return; }
      if (w.x <= last.x + 26) { toast("Il canale avanza sempre verso destra."); return; }
      press = { x: w.x, y: w.y };
      state.ghost = { x: w.x, y: w.y };
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!press) return;
      var w = toWorld(e);
      state.ghost = { x: w.x, y: w.y };
    });
    canvas.addEventListener("pointerup", function (e) {
      if (!press) return;
      var w = toWorld(e);
      press = null;
      placeAt(w);
    });
    canvas.addEventListener("pointercancel", function () { press = null; state.ghost = null; });
  }
  function placeAt(w) {
    state.ghost = null;
    var last = lastNode();
    if (castDone()) return;
    var x = clamp(Math.round(w.x), last.x + 30, W - 24);
    var te = terrainAt(x);
    var e = clamp(w.y, te - TUNNEL_DEPTH, te + ARCH_MAX_PILLAR);
    var type = nodeTypeFor(x, e);
    if (!type) { Sound.error(); toast("Quota irraggiungibile: pilastri o profondità oltre limite."); return; }
    if (type === "ground") e = te;
    if (type === "arch") e = clamp(e, te + 6, te + ARCH_MAX_PILLAR);
    if (type === "tunnel") e = clamp(e, te - TUNNEL_DEPTH, te - 6);
    var slope = (last.e - e) / (x - last.x);
    if (slope < 0.018) { Sound.error(); toast("⚠️ L'acqua non sale: pendenza " + slope.toFixed(2) + " troppo bassa."); return; }
    var valid = segmentValid(type, last.x, last.e, x, e);
    if (!valid.ok) { Sound.error(); toast("⚠️ " + valid.why); return; }
    var cost = buildCost(last.x, last.e, x, e, type);
    if (state.money < cost) { Sound.error(); toast("Cassa insufficiente: " + fmtE(cost)); return; }
    state.money -= cost;
    makeNode(x, e, type);
    if (type === "arch" || type === "tunnel") Sound.build(); else Sound.place();
    R2.buzz(8);
    if (slope > FAST_MAX) toast("⚠️ Pendenza " + slope.toFixed(2) + ": l'acqua scorre veloce ma eroderà il canale.");
    else if (slope < IDEAL_MIN) toast("⚠️ Pendenza " + slope.toFixed(2) + ": lenta, rischio ristagno e sabbione.");
    else toast("💧 Pendenza " + slope.toFixed(2) + ": regime ideale.");
    recomputeFlow();
    renderDock();
    save();
  }

  /* ===== Render ===== */
  function drawArchRow(x1, x2, yTop) {
    var span = x2 - x1;
    var n = Math.max(1, Math.round(span / 52));
    var pw = span / n;
    for (var i = 0; i <= n; i++) {
      var px = x1 + i * pw;
      var tg = terrainAt(clamp(px, 0, W));
      var byy = yOf(tg);
      ctx.fillStyle = "#d9cba8";
      ctx.fillRect(px - 6, byy, 12, yTop - byy);
      ctx.strokeStyle = "#8a6d3b";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px - 6, byy, 12, yTop - byy);
    }
    ctx.strokeStyle = "#b57b12";
    ctx.lineWidth = 3;
    for (var a = 0; a < n; a++) {
      var ax1 = x1 + a * pw, ax2 = x1 + (a + 1) * pw;
      var mid = (ax1 + ax2) / 2;
      var rise = Math.min(14, (yTop - yOf(terrainAt(mid))) * 0.5);
      if (rise < 3) continue;
      ctx.beginPath();
      ctx.moveTo(ax1, yTop + 2);
      ctx.quadraticCurveTo(ax1, yTop - rise, ax1 + pw / 2, yTop - rise);
      ctx.quadraticCurveTo(ax2, yTop - rise, ax2, yTop + 2);
      ctx.stroke();
    }
  }

  function render() {
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    var skyCols = state.drought > 0
      ? ["#e8d9b0", "#e8f0e2"]
      : [["#cfe3ea", "#e8f0e2"], ["#f4e4c4", "#f6edd6"], ["#e9d6bb", "#efe2cc"], ["#dbe5ea", "#e9eef1"]][state.season];
    var sky = ctx.createLinearGradient(0, 0, 0, view.h);
    sky.addColorStop(0, skyCols[0]);
    sky.addColorStop(1, skyCols[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.save();
    var sh = state.shake > 0 ? state.shake : 0;
    ctx.translate(view.ox + (sh ? (Math.random() - 0.5) * sh : 0), view.oy + (sh ? (Math.random() - 0.5) * sh : 0));
    ctx.scale(view.scale, view.scale);

    // terreno
    ctx.beginPath();
    ctx.moveTo(0, H_ELEV + 90);
    terrainPts.forEach(function (p) { ctx.lineTo(p.x, yOf(p.e)); });
    ctx.lineTo(W, H_ELEV + 90);
    ctx.closePath();
    var tg = ctx.createLinearGradient(0, yOf(540), 0, yOf(0));
    tg.addColorStop(0, "#a68b5b");
    tg.addColorStop(1, ["#7d9a52", "#8f9a4d", "#9a8752", "#8a9a68"][state.season]);
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.strokeStyle = "#6d5a35";
    ctx.lineWidth = 2;
    ctx.stroke();

    // segmenti
    state.segs.forEach(function (seg) {
      var y1 = yOf(seg.ay), y2 = yOf(seg.by);
      if (seg.type === "arch") {
        drawArchRow(seg.ax, seg.bx, y1);
      } else {
        ctx.strokeStyle = seg.broken ? "rgba(176,52,44,0.85)" : "rgba(90,74,40,0.9)";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(seg.ax, y1);
        ctx.lineTo(seg.bx, y2);
        ctx.stroke();
        if (seg.type === "tunnel") {
          ctx.fillStyle = "#a68b5b";
          ctx.beginPath();
          ctx.moveTo(seg.ax, y1);
          for (var k = 1; k <= 8; k++) {
            var xm = lerp(seg.ax, seg.bx, k / 8);
            ctx.lineTo(xm, yOf(terrainAt(xm)));
          }
          ctx.lineTo(seg.bx, y2);
          ctx.closePath();
          ctx.fill();
        }
      }
      if (state.flow > 0.4 && !seg.broken) {
        var flowFrac = state.flow / Math.max(SOURCE_FLOW, 1);
        ctx.strokeStyle = "rgba(58,124,168,0.9)";
        ctx.lineWidth = 3.4;
        ctx.setLineDash([9, 13]);
        ctx.lineDashOffset = -state.time * (30 + flowFrac * 60);
        ctx.beginPath();
        ctx.moveTo(seg.ax, y1 + 1.5);
        ctx.lineTo(seg.bx, y2 + 1.5);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;
      }
    });

    // nodi
    state.nodes.forEach(function (n) {
      var y = yOf(n.e);
      if (n.type === "source") {
        if (drawArt("source", clamp(n.x, 28, W - 28), y + 3, 46)) return;
        ctx.fillStyle = "#8a6d3b";
        ctx.fillRect(n.x - 14, y - 26, 28, 26);
        ctx.fillStyle = "#3a7ca8";
        ctx.beginPath();
        ctx.arc(n.x, y - 2, 8, 0, 6.2832);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.6)";
        ctx.beginPath();
        ctx.arc(n.x - 2, y - 4, 2.6, 0, 6.2832);
        ctx.fill();
      } else if (n.type === "castellum") {
        if (drawArt("castellum", clamp(n.x, 42, W - 42), y + 3, 64)) return;
        ctx.fillStyle = "#e8dcc0";
        ctx.fillRect(n.x - 16, y - 34, 32, 34);
        ctx.strokeStyle = "#8a6d3b";
        ctx.lineWidth = 2;
        ctx.strokeRect(n.x - 16, y - 34, 32, 34);
        ctx.fillStyle = "#3a7ca8";
        ctx.fillRect(n.x - 10, y - 28, 20, 10);
      } else {
        circle(n.x, y, 6, "#8a6d3b");
      }
    });

    // edifici + fontane
    state.buildings.forEach(function (b, i) {
      var by = yOf(terrainAt(b.x));
      var dx = clamp(b.x, 32, W - 32);
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = "#1e2a30";
      ctx.beginPath(); ctx.ellipse(dx, by - 1, 16, 4, 0, 0, 6.2832); ctx.fill();
      ctx.restore();
      if (drawArt(b.type.key, dx, by + 2, 54)) return;
      ctx.fillStyle = ["#d9cba8", "#cbb98e", "#e0d0aa"][i % 3];
      ctx.fillRect(b.x - 12, by - 22, 24, 22);
      ctx.strokeStyle = "#8a6d3b";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(b.x - 12, by - 22, 24, 22);
      ctx.beginPath();
      ctx.moveTo(b.x - 14, by - 22);
      ctx.lineTo(b.x, by - 32);
      ctx.lineTo(b.x + 14, by - 22);
      ctx.closePath();
      ctx.fillStyle = "#b57b5a";
      ctx.fill();
    });
    if (state.flow > 1 && state.satisfaction > 0.3) {
      state.buildings.forEach(function (b) {
        if (b.type.key !== "fontana") return;
        var fy = yOf(terrainAt(b.x));
        ctx.fillStyle = "rgba(58,124,168,0.8)";
        for (var d2 = 0; d2 < 3; d2++) {
          ctx.beginPath();
          ctx.arc(b.x + Math.sin(state.time * 5 + d2 * 2) * 3, fy - 8 - ((state.time * 30 + d2 * 9) % 14), 1.8, 0, 6.2832);
          ctx.fill();
        }
      });
    }

    // ghost costruzione
    if (state.ghost && state.nodes.length && !castDone()) {
      var last = lastNode();
      var gx = Math.max(state.ghost.x, last.x + 30);
      var gyE = clamp(state.ghost.y, terrainAt(gx) - TUNNEL_DEPTH, terrainAt(gx) + ARCH_MAX_PILLAR);
      var slope = (last.e - gyE) / (gx - last.x);
      var type = nodeTypeFor(gx, gyE) || "ground";
      var valid = segmentValid(type, last.x, last.e, gx, gyE);
      var cost = buildCost(last.x, last.e, gx, gyE, type);
      var gcol = !valid.ok ? "#b0342c" : (slope < IDEAL_MIN || slope > FAST_MAX ? "#b57b12" : "#1e8e3e");
      ctx.strokeStyle = gcol;
      ctx.lineWidth = 4;
      ctx.setLineDash([9, 7]);
      ctx.beginPath();
      ctx.moveTo(last.x, yOf(last.e));
      ctx.lineTo(gx, yOf(gyE));
      ctx.stroke();
      ctx.setLineDash([]);
      circle(gx, yOf(gyE), 6, gcol);
      ctx.font = "bold " + Math.max(12, Math.min(26, 12 / view.scale)) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = gcol;
      var typeName = type === "arch" ? "ARCO" : type === "tunnel" ? "CUNICOLO" : "CANALE";
      ctx.fillText(typeName + " · p " + slope.toFixed(2) + " · " + fmtE(cost) + (valid.ok ? "" : " ✕"), (last.x + gx) / 2, yOf(Math.max(last.e, gyE)) - 14);
    }
    Particles.draw(ctx);
    ctx.restore();
    drawLabels();
  }
  function circle(x, y, r, col) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 6.2832);
    ctx.fill();
  }

  /* Slope labels live in screen space so they stay readable on a phone. */
  function drawLabels() {
    ctx.textAlign = "center";
    ctx.font = "700 11px -apple-system, BlinkMacSystemFont, sans-serif";
    state.segs.forEach(function (seg, i) {
      if (seg.len * view.scale < 16) return;
      var sx = view.ox + ((seg.ax + seg.bx) / 2) * view.scale;
      var sy = view.oy + yOf((seg.ay + seg.by) / 2) * view.scale;
      var col = seg.slope < SLOW_MIN ? "#3a7ca8" : (seg.slope < IDEAL_MIN ? "#b57b12" :
        (seg.slope <= IDEAL_MAX ? "#1e8e3e" : (seg.slope <= FAST_MAX ? "#b57b12" : "#b0342c")));
      var txt = seg.slope.toFixed(2) + (seg.stagn > 0.3 || seg.eros > 0.3 ? " ⚠" : "");
      var tw = ctx.measureText(txt).width;
      ctx.fillStyle = i === state.selSeg ? "rgba(255,253,245,.98)" : "rgba(255,253,245,.82)";
      ctx.fillRect(sx - tw / 2 - 3, sy - 19, tw + 6, 14);
      if (i === state.selSeg) {
        ctx.strokeStyle = "#8a6d3b";
        ctx.lineWidth = 1;
        ctx.strokeRect(sx - tw / 2 - 3, sy - 19, tw + 6, 14);
      }
      ctx.fillStyle = col;
      ctx.fillText(txt, sx, sy - 8);
      if (seg.broken) {
        ctx.fillStyle = "#b0342c";
        ctx.fillText("ROTTO", sx, sy + 16);
      }
    });
  }

  /* ===== HUD & dock ===== */
  function updateHUD() {
    $("money").textContent = Math.round(state.money);
    $("flow").textContent = state.flow.toFixed(1);
    $("demand").textContent = state.demand.toFixed(1);
    $("pop").textContent = state.buildings.length;
    $("daychip").textContent = "📅 Anno " + state.year + " · " + SEASONS[state.season];

    var moodchip = $("moodchip");
    if (moodchip) {
      if (state.demand > 0) {
        moodchip.classList.remove("hidden");
        $("mood").textContent = Math.round(state.satisfaction * 100);
        $("moodicon").textContent = state.satisfaction > 0.75 ? "🙂" : state.satisfaction > 0.45 ? "😐" : "😠";
      } else moodchip.classList.add("hidden");
    }
    var discchip = $("discchip");
    if (discchip) {
      if (state.discontent > 0.5) {
        discchip.classList.remove("hidden");
        discchip.classList.toggle("danger", state.discontent > 30);
        $("disc").textContent = Math.ceil(state.discontent);
      } else discchip.classList.add("hidden");
    }
  }

  function renderDock() {
    var dock = $("dock");
    var html = "";
    if (state.selSeg >= 0 && state.segs[state.selSeg]) {
      var s = state.segs[state.selSeg];
      var repairCost = P.repairCost(s.len);
      html = '<div class="dockrow"><span class="docktitle">Segmento ' + (state.selSeg + 1) +
        " · " + s.type.toUpperCase() + "</span>" +
        '<button class="btn primary" data-act="repair">🔧 Ripara · ' + fmtE(repairCost) + "</button>" +
        '<button class="btn ghost" data-act="closeseg">✕</button></div>' +
        '<div class="segline"></div>' +
        '<div class="dockinfo">Pendenza: <b>' + s.slope.toFixed(2) + "</b> · stato: <b>" + Math.round(s.health * 100) +
        "%</b> · capacità: <b>" + Math.round(capFactor(s) * 100) + "%</b>" +
        (s.stagn > 0.2 ? " · <b style='color:var(--water)'>ristagno/sabbione</b>" : "") +
        (s.eros > 0.2 ? " · <b style='color:var(--danger)'>erosione</b>" : "") +
        (s.broken ? " · <b style='color:var(--danger)'>ROTTO</b>" : "") + "</div>" +
        '<div class="legend"><span>ideale <b>0.09–0.35</b></span><span>lento <b>0.04–0.09</b></span><span>stagnazione <b>< 0.04</b></span><span>veloce <b>0.35–0.55</b></span><span>erosione <b>> 0.55</b></span></div>';
    } else if (state.nodes.length < 2) {
      html = '<div class="dockinfo">La <b>sorgente</b> è sul monte a sinistra. Traccia il primo segmento: <b>tocca e trascina</b> — sopra il terreno si costruisce un <b>arco</b>, sul terreno un <b>canale</b>, sotto la roccia un <b>cunicolo</b>.</div>';
    } else {
      var canFinish = castellum().x >= 1000;
      html = '<div class="dockrow">' +
        '<button class="btn primary" data-act="castellum"' + (castDone() || !canFinish ? " disabled" : "") + '>🏛️ Termina al castellum' + (canFinish ? "" : " (porta l'acqua oltre il centro)") + "</button>" +
        '<button class="btn" data-act="repairmode">🔧 Ripara segmenti</button></div>' +
        '<div class="dockinfo">Trascina per costruire il prossimo segmento. <b>Sopra</b> il terreno = arco, <b>sul</b> terreno = canale, <b>sotto</b> = cunicolo. La portata è il <b>minimo</b> dei segmenti: un solo tratto stanco strozza tutto. Tocca un segmento per ripararlo.</div>';
    }
    dock.innerHTML = html;
    $("dock").querySelectorAll("[data-act]").forEach(function (el) {
      el.addEventListener("click", function () {
        var act = el.dataset.act;
        if (act === "repair" && state.selSeg >= 0) {
          var s = state.segs[state.selSeg];
          var cost = P.repairCost(s.len);
          if (state.money < cost) { Sound.error(); toast("Cassa insufficiente"); return; }
          state.money -= cost;
          s.health = 1; s.broken = false; s.stagn = 0; s.eros = 0;
          Sound.fix();
          recomputeFlow();
          toast("🔧 Segmento riparato al 100%");
          save();
        }
        if (act === "closeseg") state.selSeg = -1;
        if (act === "castellum") placeCastellum();
        if (act === "repairmode") {
          if (!state.segs.length) { state.selSeg = -1; }
          else {
            var broken = state.segs.findIndex(function (x) { return x.broken; });
            if (broken < 0) {
              broken = 0;
              state.segs.forEach(function (x, i) { if (x.health < state.segs[broken].health) broken = i; });
            }
            state.selSeg = broken;
          }
        }
        renderDock();
      });
    });
  }
  function placeCastellum() {
    var last = lastNode();
    if (last.x < 1000) { toast("Porta l'acqua fino alla città (x ≥ 1000)."); return; }
    last.type = "castellum";
    Sound.build();
    state.shake = 3;
    toast("🏛️ Castellum aquae completato: la città può crescere.");
    save();
    recomputeFlow();
  }

  /* ===== Modal ===== */
  function showModal(title, bodyHTML, btns) {
    $("m-title").textContent = title;
    $("m-body").innerHTML = bodyHTML;
    var bx = $("m-btns");
    bx.innerHTML = "";
    btns.forEach(function (b) {
      var el = document.createElement("button");
      el.className = "mbtn" + (b.primary ? " primary" : "");
      el.innerHTML = b.t;
      el.addEventListener("click", function () { hideModal(); if (b.f) b.f(); });
      bx.appendChild(el);
    });
    $("modal").classList.remove("hidden");
  }
  function hideModal() { $("modal").classList.add("hidden"); }
  function modalOpen() { return !$("modal").classList.contains("hidden"); }

  function showStart(isBoot) {
    var saved = isBoot ? bootSave : null;
    var body = '<img class="modal-art" src="assets/title.webp" alt="">' +
      "Roma ha sete. La <b>sorgente</b> è sul monte: la città è nel vallone, in basso a destra.<br><br>" +
      "• <b>Tocca e trascina</b> per costruire segmenti dal punto precedente<br>" +
      "• <b>Sopra il terreno</b> si costruisce un <b>arco</b> (caro), <b>sul terreno</b> un <b>canale</b> (economico), <b>sotto</b> un <b>cunicolo</b> (carissimo)<br>" +
      "• La <b>pendenza</b> è tutto: ideale <b>0.09–0.35</b>. Troppo piano → ristagno e sabbione. Troppo ripido → erosione<br>" +
      "• La <b>portata è il minimo dei segmenti</b>: uno strozzato taglia tutto<br>" +
      "• I segmenti si <b>incrostano</b> col tempo: tocca un segmento per ripararlo<br>" +
      "• Quando l'acqua arriva oltre il centro, <b>termina al castellum</b>: la città crescerà lì";
    if (saved) {
      body += "<br><br>Ultimo cantiere: <b>Anno " + saved.state.year + " · " + SEASONS[saved.state.season] +
        "</b> · " + fmtE(saved.state.money || 0);
    }
    var best = Number(localStorage.getItem("acqua-best") || 0);
    if (best > 0) body += "<br>Record: <b>" + fmtNum(best) + "</b>";

    var btns = [];
    if (saved) {
      btns.push({ t: "▶︎ Riprendi il cantiere", f: function () { hideModal(); }, primary: true });
      btns.push({ t: "✧ Nuova partita", f: function () { resetGame(); hideModal(); } });
    } else {
      btns.push({ t: "💧 Prendi il cantiere", f: function () { hideModal(); }, primary: true });
    }
    showModal("ACQUA — l'ingegnere degli acquedotti", body, btns);
  }

  /* ===== Loop ===== */
  function step(dt) {
    state.time += dt;
    state.yearT += dt;
    if (state.yearT >= DAY) {
      state.yearT -= DAY;
      state.season = (state.season + 1) % 4;
      if (state.season === 0) state.year++;
      Sound.season();
      /* before the city is connected an evergete keeps the works funded */
      if (!castDone()) {
        state.money += 300;
        toast("📅 " + SEASONS[state.season] + " · Anno " + state.year + " · sovvenzione +€ 300");
      } else {
        toast("📅 " + SEASONS[state.season] + " · Anno " + state.year);
      }
    }
    recomputeFlow();
    degrade(dt);
    updateCity(dt);
    updateEvents(dt);
  }

  var lastT = 0;
  function loop(ts) {
    var t = ts / 1000;
    var dt = lastT ? Math.min(t - lastT, 0.05) : 0.016;
    lastT = t;
    if (!state.over && !modalOpen()) step(dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 8);
    Particles.update(dt);
    render();
    updateHUD();
    requestAnimationFrame(loop);
  }

  function resize() {
    var stage = $("stage");
    view.w = stage.clientWidth;
    view.h = stage.clientHeight;
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(view.w * view.dpr);
    canvas.height = Math.round(view.h * view.dpr);
    view.scale = Math.min(view.w / (W + 40), view.h / (H_ELEV + 120));
    view.ox = (view.w - W * view.scale) / 2;
    view.oy = (view.h - H_ELEV * view.scale) / 2 + 20;
  }

  /* ===== Salvataggio & ripresa ===== */
  function num(v, d) { return typeof v === "number" && isFinite(v) ? v : d; }

  function snapshot() {
    return {
      v: SAVE_VERSION,
      terrain: terrainPts.map(function (p) { return { x: p.x, e: p.e }; }),
      state: {
        money: state.money,
        nodes: state.nodes,
        segs: state.segs,
        buildings: state.buildings.map(function (b) { return { x: b.x, typeKey: b.type.key, name: b.name }; }),
        year: state.year, yearT: state.yearT, season: state.season,
        time: state.time, totalWater: state.totalWater, discontent: state.discontent,
        drought: state.drought, droughtNext: state.droughtNext,
        seed: state.seed, growT: state.growT
      }
    };
  }

  function save() {
    var best = Number(localStorage.getItem("acqua-best") || 0);
    var score = P.score(state.totalWater, state.buildings.length);
    if (score > best) { localStorage.setItem("acqua-best", String(score)); best = score; }
    R2.saveJSON("acqua-pwa", { highScore: best });
    if (state.over || state.nodes.length < 2) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot())); } catch (e) {}
  }

  function loadSave() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || s.v !== SAVE_VERSION || !s.state || !Array.isArray(s.state.nodes) || s.state.nodes.length < 2) return null;
      if (!Array.isArray(s.terrain) || s.terrain.length < 3) return null;
      return s;
    } catch (e) { return null; }
  }

  function restore(save) {
    var src = save.state || {};
    if (!Array.isArray(src.nodes) || src.nodes.length < 2) return false;
    var terrain = (save.terrain || []).filter(function (p) {
      return p && isFinite(p.x) && isFinite(p.e);
    }).map(function (p) { return { x: clamp(p.x, 0, W), e: clamp(p.e, 0, H_ELEV) }; });
    if (terrain.length < 3) return false;
    terrainPts = terrain.sort(function (a, b) { return a.x - b.x; });

    var d = defaultState();
    d.seed = num(src.seed, R2.dailySeed());
    d.money = num(src.money, START_MONEY);
    d.year = Math.max(1, Math.round(num(src.year, 1)));
    d.yearT = clamp(num(src.yearT, 0), 0, DAY);
    d.season = clamp(Math.round(num(src.season, 0)), 0, 3);
    d.time = Math.max(0, num(src.time, 0));
    d.totalWater = Math.max(0, num(src.totalWater, 0));
    d.discontent = Math.max(0, num(src.discontent, 0));
    d.drought = Math.max(0, num(src.drought, 0));
    d.droughtNext = Math.max(0, num(src.droughtNext, 60));
    d.growT = Math.max(0, num(src.growT, 0));

    d.nodes = src.nodes.filter(function (n) {
      return n && isFinite(n.x) && isFinite(n.e);
    }).map(function (n) {
      return {
        x: clamp(n.x, 0, W), e: clamp(n.e, 0, H_ELEV),
        type: ["source", "ground", "arch", "tunnel", "castellum"].indexOf(n.type) >= 0 ? n.type : "ground"
      };
    });
    if (d.nodes.length < 2) return false;
    d.nodes[0].type = "source";

    d.segs = (Array.isArray(src.segs) ? src.segs : []).filter(function (s) {
      return s && isFinite(s.ax) && isFinite(s.ay) && isFinite(s.bx) && isFinite(s.by);
    }).map(function (s) {
      var len = Math.hypot(s.bx - s.ax, s.by - s.ay) || 1;
      return {
        ax: s.ax, ay: s.ay, bx: s.bx, by: s.by,
        len: num(s.len, len),
        slope: num(s.slope, (s.ay - s.by) / ((s.bx - s.ax) || 1)),
        type: s.type || "ground",
        health: clamp(num(s.health, 1), 0.35, 1),
        stagn: clamp(num(s.stagn, 0), 0, 1),
        eros: clamp(num(s.eros, 0), 0, 1),
        broken: s.broken === true,
        localLo: num(s.localLo, undefined),
        localHi: num(s.localHi, undefined)
      };
    });

    d.buildings = (Array.isArray(src.buildings) ? src.buildings : []).map(function (b) {
      var type = BLD.find(function (x) { return x.key === b.typeKey; }) || BLD[0];
      return { x: clamp(num(b.x, 1200), 1150, W - 30), type: type, demand: type.demand, name: b.name || type.name };
    });

    state = d;
    state.selSeg = -1;
    state.ghost = null;
    recomputeFlow();
    return true;
  }

  function resetGame() {
    state = defaultState();
    state.seed = R2.dailySeed();
    terrainPts = [];
    genTerrain();
    makeNode(60, terrainAt(60), "source");
    recomputeFlow();
    renderDock();
    updateHUD();
    bootSave = null;
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  }

  function setupHUD() {
    $("help-btn").addEventListener("click", function () { showStart(false); });
    var sbtn = $("sound-btn");
    sbtn.textContent = R2.getSettings().sound ? "🔊" : "🔇";
    sbtn.addEventListener("click", function () {
      var st = R2.setSettings({ sound: !R2.getSettings().sound });
      sbtn.textContent = st.sound ? "🔊" : "🔇";
    });
  }

  function init() {
    canvas = $("game");
    ctx = canvas.getContext("2d");
    initSound();
    loadArt();
    state.seed = R2.dailySeed();
    genTerrain();
    resize();
    window.addEventListener("resize", resize);

    bootSave = loadSave();
    if (!(bootSave && restore(bootSave))) {
      bootSave = null;
      resetGame();
    }

    setupInput();
    setupHUD();
    renderDock();
    updateHUD();
    showStart(true);
    R2.trackPlaytime("acqua-pwa/");
    R2.installHint();
    R2.markPlayed("acqua-pwa/");
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    }
    setInterval(function () { if (!state.over && !modalOpen()) save(); }, 5000);
    window.addEventListener("pagehide", function () { if (!state.over) save(); });
    requestAnimationFrame(loop);

    if (location.search.indexOf("debug") >= 0) {
      window.__acqua = {
        state: function () { return state; },
        terrain: function () { return terrainPts; },
        terrainAt: terrainAt,
        view: view,
        placeAt: placeAt,
        placeCastellum: placeCastellum,
        save: save,
        loadSave: loadSave,
        restore: restore,
        reset: resetGame,
        step: step,
        yOf: yOf,
        repairMode: function () { var b = document.querySelector('[data-act="repairmode"]'); if (b) b.click(); },
        artKeys: function () { return Object.keys(ART); },
        closeModal: hideModal,
        modalOpen: modalOpen
      };
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
