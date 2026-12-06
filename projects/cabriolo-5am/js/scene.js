/* =============================================
   Cabriolo, 5:00 — scene.js
   Il fondale: cielo procedurale, tre strati renderizzati in Blender,
   nebbia, raggi, particelle. Qualità che si adatta al dispositivo.
   ============================================= */
"use strict";

const CabrioloScene = (() => {
  const ASSETS = "assets/scene/";
  // Valori di riserva se scene-meta.json non arriva (li scrive blender/build_backdrops.py).
  let META = {
    land: { horizon: 0.40, sun: [0.62, 0.40], size: [1600, 900] },
    port: { horizon: 0.36, sun: [0.75, 0.36], size: [900, 1600] }
  };

  const KEY_FX = "cabriolo-5am-fx";
  const FX_MODES = ["auto", "leggeri", "fermi"];

  let canvas, ctx, W = 0, H = 0, dpr = 1;
  let running = false, raf = 0, lastT = 0;
  let fxMode = "auto";
  let tier = 2;              // 2 pieni, 1 leggeri, 0 fermi
  let reducedMotion = false;
  let frameAvg = 16, slowFor = 0;
  let dirty = true;

  const cfg = { season: "summer", people: 3, weather: "mist" };
  let progress = 0, target = 0;
  const layers = { far: null, hill: null, near: null };
  let orient = null;      // "land" o "port": la prima misura dello schermo carica gli strati
  const cache = new Map();

  let mistTex = null;
  let pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let particles = [];
  let stars = [];
  let shooting = null;
  let flashA = 0;
  let clock = 0;

  // ------------------------------------------------------------ setup
  function init(el) {
    canvas = el;
    ctx = canvas.getContext("2d", { alpha: false });
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotion = mq.matches;
    mq.addEventListener?.("change", (e) => { reducedMotion = e.matches; applyTier(); });
    try { fxMode = localStorage.getItem(KEY_FX) || "auto"; } catch (e) { /* privato */ }
    if (!FX_MODES.includes(fxMode)) fxMode = "auto";
    applyTier();
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", (e) => {
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
    window.addEventListener("deviceorientation", (e) => {
      if (e.gamma == null) return;
      pointer.tx = Math.max(-1, Math.min(1, e.gamma / 30));
      pointer.ty = Math.max(-1, Math.min(1, (e.beta - 45) / 40));
    }, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stop(); else start();
    });
    fetch(ASSETS + "scene-meta.json").then((r) => r.ok ? r.json() : null).then((m) => {
      if (m && m.land && m.port) { META = m; dirty = true; }
    }).catch(() => {});
    makeStars();
    start();
  }

  function applyTier() {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const weak = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
    if (fxMode === "fermi" || reducedMotion) tier = 0;
    else if (fxMode === "leggeri") tier = 1;
    else tier = (coarse || weak) ? 1 : 2;
    document.documentElement.dataset.fx = tier === 0 ? "still" : tier === 1 ? "low" : "high";
    resize();
    resetParticles();
    dirty = true;
  }

  function cycleFx() {
    fxMode = FX_MODES[(FX_MODES.indexOf(fxMode) + 1) % FX_MODES.length];
    try { localStorage.setItem(KEY_FX, fxMode); } catch (e) { /* privato */ }
    applyTier();
    return fxMode;
  }

  function resize() {
    if (!canvas) return;
    const maxDpr = tier === 2 ? 2 : tier === 1 ? 1.25 : 1.5;
    dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const o = W / H < 0.9 ? "port" : "land";
    if (o !== orient) { orient = o; loadLayers(); }
    makeStars();
    mistTex = null;
    dirty = true;
  }

  // ------------------------------------------------------------ immagini
  function img(src) {
    if (cache.has(src)) return cache.get(src);
    const p = new Promise((resolve) => {
      const im = new Image();
      im.decoding = "async";
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = src;
    });
    cache.set(src, p);
    return p;
  }

  function names(c, o) {
    const s = c.season;
    return {
      far: `${ASSETS}${s}-far-${o}.webp`,
      hill: `${ASSETS}${s}-hill-${o}.webp`,
      near: `${ASSETS}${s}-${c.people}-near-${o}.webp`
    };
  }

  let loadToken = 0;
  function loadLayers() {
    const token = ++loadToken;
    const n = names(cfg, orient);
    for (const k of Object.keys(n)) {
      img(n[k]).then((im) => {
        if (token !== loadToken) return;
        layers[k] = im;
        dirty = true;
      });
    }
  }

  function preload(sceneCfg) {
    const c = Object.assign({}, cfg, sceneCfg);
    const n = names(c, orient);
    Object.values(n).forEach(img);
  }

  // ------------------------------------------------------------ API
  function set(sceneCfg, opts = {}) {
    const changed = sceneCfg.season !== cfg.season || sceneCfg.people !== cfg.people;
    Object.assign(cfg, sceneCfg);
    if (sceneCfg.dawn) {
      progress = opts.keepProgress ? progress : sceneCfg.dawn[0];
      target = sceneCfg.dawn[0];
    }
    if (changed) loadLayers();
    mistTex = null;
    resetParticles();
    dirty = true;
  }

  function setProgress(p, instant) {
    target = Math.max(0, Math.min(1, p));
    if (instant || tier === 0) progress = target;
    dirty = true;
  }

  function flash(strength = 0.6) {
    if (tier === 0) return;
    flashA = Math.max(flashA, strength);
  }

  function start() {
    if (running || !canvas) return;
    running = true;
    lastT = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  // ------------------------------------------------------------ colori
  const SKY = {
    // [cima, mezzo, orizzonte] da notte (0) a sole sorto (1)
    summer: [
      [0.00, "#05071a", "#10123a", "#231d44"],
      [0.35, "#0c1640", "#33356e", "#7a5276"],
      [0.65, "#253d78", "#9a6684", "#f19a5a"],
      [1.00, "#4a74a8", "#e3a78a", "#ffd9a0"]
    ],
    autumn: [
      [0.00, "#07060f", "#151227", "#261a2c"],
      [0.35, "#121433", "#3a2c4e", "#80485a"],
      [0.65, "#2b3463", "#8d4e5e", "#e0773e"],
      [1.00, "#53688f", "#c98a72", "#f6b77c"]
    ],
    winter: [
      [0.00, "#03050d", "#08102a", "#152040"],
      [0.35, "#0a1430", "#1e2c55", "#4a4c72"],
      [0.65, "#22355c", "#6a6888", "#d8907a"],
      [1.00, "#5a78a0", "#b6aab8", "#f4c9a6"]
    ]
  };

  function hex(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function css(c, a = 1) { return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`; }

  function skyColors(p) {
    const keys = SKY[cfg.season] || SKY.summer;
    let i = 0;
    while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1];
    const t = Math.max(0, Math.min(1, (p - a[0]) / (b[0] - a[0])));
    let out = [1, 2, 3].map((k) => mix(hex(a[k]), hex(b[k]), t));
    if (cfg.weather === "rain") {
      const grey = [[44, 48, 58], [78, 80, 90], [118, 116, 120]].map((g) => g.map((v) => v * (0.35 + p * 0.75)));
      out = out.map((c, k) => mix(c, grey[k], 0.7));
    }
    return out;
  }

  // ------------------------------------------------------------ geometria
  function fit(imW, imH) {
    // copre lo schermo; in verticale avvicina un poco il muretto e tiene l'orizzonte sopra il testo
    const zoom = orient === "port" ? 1.3 : 1;
    const s = Math.max(W / imW, H / imH) * zoom;
    const w = imW * s, h = imH * s;
    const x = (W - w) / 2 + (orient === "port" ? w * 0.04 : 0);
    const want = H * (orient === "port" ? 0.40 : 0.42) - META[orient].horizon * h;
    const y = Math.min(0, Math.max(H - h, want));
    return { s, x, y, w, h };
  }

  function horizonY(f) { return f.y + META[orient].horizon * f.h; }
  function sunXY(f) { return [f.x + META[orient].sun[0] * f.w, f.y + META[orient].sun[1] * f.h]; }

  // ------------------------------------------------------------ texture procedurali
  function makeMist(tint) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 96;
    const g = c.getContext("2d");
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) {
      // le chiazze restano dentro la texture: nessun bordo netto in alto o in basso
      const x = rnd() * 512, r = 14 + rnd() * 30, y = 48 + (rnd() - 0.5) * (90 - r * 2 - 8);
      for (const dx of [-512, 0, 512]) {
        const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, r);
        gr.addColorStop(0, css(tint, 0.16));
        gr.addColorStop(1, css(tint, 0));
        g.fillStyle = gr;
        g.fillRect(x + dx - r, y - r, r * 2, r * 2);
      }
    }
    return c;
  }

  function makeStars() {
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const n = tier === 2 ? 140 : 70;
    stars = [];
    for (let i = 0; i < n; i++) stars.push({ x: rnd(), y: rnd() * 0.62, r: 0.4 + rnd() * 1.3, ph: rnd() * 6.28, sp: 0.6 + rnd() * 2 });
  }

  // ------------------------------------------------------------ particelle
  function budget(n) { return tier === 2 ? n : tier === 1 ? Math.round(n * 0.4) : 0; }

  function resetParticles() {
    particles = [];
    if (tier === 0) return;
    const add = (kind, n) => { for (let i = 0; i < budget(n); i++) particles.push(spawn(kind, true)); };
    if (cfg.weather === "rain") add("rain", 220);
    if (cfg.season === "summer") { add("firefly", 26); add("dust", 50); }
    if (cfg.season === "autumn") { add("leaf", 16); add("dust", 30); }
    if (cfg.season === "winter") { add("frost", 40); add("snow", 30); }
  }

  function spawn(kind, anywhere) {
    const r = Math.random;
    switch (kind) {
      case "rain": return { kind, x: r() * 1.2 - 0.1, y: anywhere ? r() : -0.05, v: 1.3 + r() * 0.6, l: 0.025 + r() * 0.03, a: 0.12 + r() * 0.2 };
      case "firefly": return { kind, x: r(), y: 0.5 + r() * 0.45, ph: r() * 6.28, sp: 0.2 + r() * 0.5, vx: (r() - 0.5) * 0.01, vy: (r() - 0.5) * 0.006 };
      case "dust": return { kind, x: r(), y: 0.15 + r() * 0.7, ph: r() * 6.28, s: 0.6 + r() * 1.8, vx: 0.003 + r() * 0.006, vy: -0.002 + r() * 0.002 };
      case "leaf": return { kind, x: r() * 1.2 - 0.1, y: anywhere ? r() : -0.05, v: 0.05 + r() * 0.05, rot: r() * 6.28, vr: (r() - 0.5) * 3, sw: r() * 6.28, s: 4 + r() * 6, hue: r() };
      case "frost": return { kind, x: r(), y: 0.62 + r() * 0.38, ph: r() * 6.28, sp: 1 + r() * 3 };
      case "snow": return { kind, x: r(), y: anywhere ? r() : -0.03, v: 0.012 + r() * 0.02, sw: r() * 6.28, s: 0.8 + r() * 1.6 };
      default: return { kind: "dust", x: r(), y: r(), ph: 0, s: 1, vx: 0, vy: 0 };
    }
  }

  function drawParticles(dt, f, p) {
    const wind = cfg.weather === "rain" ? 0.25 : 0.08;
    for (let i = 0; i < particles.length; i++) {
      const q = particles[i];
      switch (q.kind) {
        case "rain": {
          q.y += q.v * dt; q.x += wind * q.v * dt * 0.3;
          if (q.y > 1.02) { particles[i] = spawn("rain"); continue; }
          ctx.strokeStyle = `rgba(200,210,230,${q.a})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(q.x * W, q.y * H);
          ctx.lineTo((q.x + q.l * 0.3) * W, (q.y + q.l) * H);
          ctx.stroke();
          if (q.y > 0.9 && Math.random() < 0.02) {
            ctx.fillStyle = "rgba(210,220,240,.25)";
            ctx.fillRect(q.x * W - 2, q.y * H, 4, 1);
          }
          break;
        }
        case "firefly": {
          const a = Math.max(0, Math.sin(clock * q.sp * 2 + q.ph)) * (1 - p * 1.4);
          if (a <= 0.02) { q.x += q.vx * dt; continue; }
          q.x += q.vx * dt + Math.sin(clock * 0.7 + q.ph) * 0.0004;
          q.y += q.vy * dt + Math.cos(clock * 0.5 + q.ph) * 0.0003;
          if (q.x < 0) q.x = 1; if (q.x > 1) q.x = 0;
          const x = q.x * W, y = q.y * H;
          const g = ctx.createRadialGradient(x, y, 0, x, y, 9);
          g.addColorStop(0, `rgba(230,255,150,${a * 0.9})`);
          g.addColorStop(1, "rgba(230,255,150,0)");
          ctx.fillStyle = g;
          ctx.fillRect(x - 9, y - 9, 18, 18);
          break;
        }
        case "dust": {
          const vis = Math.max(0, p - 0.45) * 1.8;
          q.x += q.vx * dt * 0.3; q.y += (q.vy + Math.sin(clock + q.ph) * 0.002) * dt * 0.3;
          if (q.x > 1.02) q.x = -0.02;
          if (vis <= 0) continue;
          const [sx, sy] = sunXY(f);
          const d = Math.hypot(q.x * W - sx, q.y * H - sy) / Math.max(W, H);
          const a = vis * Math.max(0, 0.6 - d) * (0.5 + 0.5 * Math.sin(clock * 1.3 + q.ph));
          if (a < 0.02) continue;
          ctx.fillStyle = `rgba(255,230,190,${a})`;
          ctx.beginPath();
          ctx.arc(q.x * W, q.y * H, q.s, 0, 6.283);
          ctx.fill();
          break;
        }
        case "leaf": {
          q.y += q.v * dt; q.sw += dt; q.rot += q.vr * dt;
          q.x += (Math.sin(q.sw * 1.3) * 0.04 + wind * 0.2) * dt;
          if (q.y > 1.05) { particles[i] = spawn("leaf"); continue; }
          ctx.save();
          ctx.translate(q.x * W, q.y * H);
          ctx.rotate(q.rot);
          ctx.scale(1, Math.abs(Math.sin(q.sw * 2)) * 0.8 + 0.2);
          ctx.fillStyle = q.hue > 0.5 ? "rgba(190,96,34,.85)" : "rgba(214,150,52,.85)";
          ctx.beginPath();
          ctx.ellipse(0, 0, q.s, q.s * 0.5, 0, 0, 6.283);
          ctx.fill();
          ctx.restore();
          break;
        }
        case "frost": {
          const a = Math.max(0, Math.sin(clock * q.sp + q.ph)) ** 8 * 0.8;
          if (a < 0.05) continue;
          ctx.fillStyle = `rgba(220,235,255,${a})`;
          ctx.fillRect(q.x * W, q.y * H, 1.5, 1.5);
          break;
        }
        case "snow": {
          q.y += q.v * dt; q.sw += dt;
          q.x += Math.sin(q.sw) * 0.0006;
          if (q.y > 1.02) { particles[i] = spawn("snow"); continue; }
          ctx.fillStyle = "rgba(235,240,255,.55)";
          ctx.beginPath();
          ctx.arc(q.x * W, q.y * H, q.s, 0, 6.283);
          ctx.fill();
          break;
        }
      }
    }
  }

  // ------------------------------------------------------------ disegno
  function drawLayer(im, f, depth) {
    if (!im) return;
    const px = tier ? pointer.x * depth * 10 : 0;
    const py = tier ? pointer.y * depth * 4 : 0;
    const sway = tier ? Math.sin(clock * 0.05) * depth * 3 : 0;
    // un margine per la parallasse, così i bordi non si vedono mai
    const m = tier ? depth * 14 : 0;
    ctx.drawImage(im, f.x - m + px + sway, f.y - m * 0.5 + py, f.w + m * 2, f.h + m);
  }

  function render(dt) {
    const p = progress;
    const imF = META[orient].size;
    const f = fit(imF[0], imF[1]);
    const hy = horizonY(f);
    const [sx, sy0] = sunXY(f);
    const [top, mid, hor] = skyColors(p);

    // cielo
    const g = ctx.createLinearGradient(0, 0, 0, hy + 20);
    g.addColorStop(0, css(top));
    g.addColorStop(0.62, css(mid));
    g.addColorStop(1, css(hor));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // stelle
    const starA = Math.max(0, 1 - p * 1.8) * (cfg.weather === "rain" ? 0.15 : 1);
    if (starA > 0.01) {
      for (const s of stars) {
        const tw = tier ? 0.6 + 0.4 * Math.sin(clock * s.sp + s.ph) : 0.8;
        ctx.fillStyle = `rgba(240,240,255,${starA * tw * 0.85})`;
        ctx.fillRect(s.x * W, s.y * hy, s.r, s.r);
      }
      if (tier === 2 && p < 0.3 && cfg.weather !== "rain") {
        if (!shooting && Math.random() < dt * 0.02) shooting = { x: Math.random() * 0.6 + 0.2, y: Math.random() * 0.25, t: 0 };
        if (shooting) {
          shooting.t += dt;
          const k = shooting.t / 0.9;
          const x = (shooting.x + k * 0.18) * W, y = (shooting.y + k * 0.08) * hy;
          const gr = ctx.createLinearGradient(x, y, x - 60, y - 26);
          gr.addColorStop(0, `rgba(255,255,255,${(1 - k) * 0.8})`);
          gr.addColorStop(1, "rgba(255,255,255,0)");
          ctx.strokeStyle = gr;
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 60, y - 26); ctx.stroke();
          if (k >= 1) shooting = null;
        }
      }
    }

    // sole: sale da sotto l'orizzonte, gli strati lo coprono finché non spunta
    const sunUp = Math.max(0, (p - 0.55) / 0.45);
    const sy = hy + (1 - sunUp) * f.h * 0.05 - sunUp * f.h * 0.045;
    const veil = cfg.weather === "rain" ? 0.35 : 1;
    const glowR = Math.max(W, H) * (0.25 + p * 0.55);
    const gl = ctx.createRadialGradient(sx, hy, 0, sx, hy, glowR);
    gl.addColorStop(0, css(mix(hor, [255, 236, 200], 0.5), 0.55 * p * veil));
    gl.addColorStop(0.35, css(hor, 0.22 * p * veil));
    gl.addColorStop(1, css(hor, 0));
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = gl;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "source-over";
    if (p > 0.5 && cfg.weather !== "rain") {
      const r = f.w * (orient === "port" ? 0.03 : 0.018);
      const sg = ctx.createRadialGradient(sx, sy, r * 0.6, sx, sy, r * 3);
      sg.addColorStop(0, `rgba(255,246,220,${0.95 * sunUp + 0.1})`);
      sg.addColorStop(0.3, `rgba(255,214,150,${0.5 * sunUp})`);
      sg.addColorStop(1, "rgba(255,200,140,0)");
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(sx, sy, r * 3, 0, 6.283); ctx.fill();
    }

    // pianura (già sfocata dalla profondità di campo del render)
    drawLayer(layers.far, f, 0.25);

    // nebbia della Bassa, in due bande che scorrono a velocità diverse
    if (!mistTex) mistTex = makeMist(mix(hor, [225, 225, 240], 0.35));
    const mistA = (cfg.weather === "mist" ? 0.85 : cfg.weather === "rain" ? 0.7 : cfg.weather === "frost" ? 0.75 : 0.45);
    const bandH = f.h * 0.11;
    for (let k = 0; k < 2; k++) {
      const off = tier ? ((clock * (6 + k * 5)) % W) : 0;
      ctx.globalAlpha = mistA * (k ? 0.8 : 1);
      const y = hy - bandH * 0.35 + k * bandH * 0.45;
      ctx.drawImage(mistTex, -off, y, W, bandH);
      ctx.drawImage(mistTex, W - off, y, W, bandH);
    }
    ctx.globalAlpha = 1;

    drawLayer(layers.hill, f, 0.55);

    // raggi del sole tra gli strati
    if (tier === 2 && p > 0.6 && cfg.weather !== "rain") {
      const a = (p - 0.6) * 0.22;
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 7; i++) {
        const ang = Math.PI / 2 + (i - 3) * 0.2 + Math.sin(clock * 0.07 + i) * 0.02;
        const len = Math.max(W, H) * 1.2;
        const spread = 0.035 + (i % 3) * 0.012;
        const gr = ctx.createLinearGradient(sx, sy, sx + Math.cos(ang) * len * 0.6, sy - Math.sin(ang) * len * 0.6);
        gr.addColorStop(0, `rgba(255,220,170,${a})`);
        gr.addColorStop(1, "rgba(255,220,170,0)");
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(ang - spread) * len, sy - Math.sin(ang - spread) * len);
        ctx.lineTo(sx + Math.cos(ang + spread) * len, sy - Math.sin(ang + spread) * len);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
    }

    drawLayer(layers.near, f, 1);

    // buio prima dell'alba: copre la terra, non il cielo
    const darkBase = cfg.season === "winter" ? 0.45 : 0.72;
    const dark = darkBase * Math.pow(1 - p, 1.4) + (cfg.weather === "rain" ? 0.12 : 0);
    if (dark > 0.01) {
      const dg = ctx.createLinearGradient(0, hy - f.h * 0.12, 0, H);
      dg.addColorStop(0, "rgba(6,7,22,0)");
      dg.addColorStop(0.18, `rgba(6,7,22,${dark})`);
      dg.addColorStop(1, `rgba(4,4,14,${Math.min(0.92, dark * 1.1)})`);
      ctx.fillStyle = dg;
      ctx.fillRect(0, 0, W, H);
    }
    // una luce calda che lambisce la terra quando il sole è sorto
    if (p > 0.7 && cfg.weather !== "rain") {
      ctx.globalCompositeOperation = "soft-light";
      ctx.fillStyle = `rgba(255,170,90,${(p - 0.7) * 0.5})`;
      ctx.fillRect(0, hy, W, H - hy);
      ctx.globalCompositeOperation = "source-over";
    }

    if (tier) drawParticles(dt, f, p);

    // lampo bianco per i passaggi importanti
    if (flashA > 0.005) {
      ctx.fillStyle = `rgba(255,240,220,${flashA})`;
      ctx.fillRect(0, 0, W, H);
      flashA *= Math.pow(0.04, dt);
    }
  }

  function frame(t) {
    if (!running) return;
    const dtRaw = Math.min(0.1, (t - lastT) / 1000);
    // in qualità leggera si disegna a 30 fps
    if (tier === 1 && t - lastT < 30) { raf = requestAnimationFrame(frame); return; }
    lastT = t;
    const dt = dtRaw;
    clock += dt;
    if (tier === 0) {
      progress = target;
      pointer.x = pointer.y = 0;
      if (dirty) { draw(dt); dirty = false; }
      raf = requestAnimationFrame(frame);
      return;
    }
    progress += (target - progress) * Math.min(1, dt * 0.6);
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 2);
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 2);
    const t0 = performance.now();
    draw(dt);
    const cost = performance.now() - t0;
    frameAvg = frameAvg * 0.95 + (dtRaw * 1000) * 0.05;
    // se il telefono fatica, si scende di qualità una volta sola
    if (fxMode === "auto" && tier === 2) {
      slowFor = frameAvg > 26 || cost > 14 ? slowFor + dt : 0;
      if (slowFor > 2.5) { tier = 1; document.documentElement.dataset.fx = "low"; resize(); resetParticles(); }
    }
    raf = requestAnimationFrame(frame);
  }

  function draw(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render(dt);
  }

  function snapshotState() {
    return { tier, fxMode, orient, progress: +progress.toFixed(3), cfg: Object.assign({}, cfg), loaded: Object.fromEntries(Object.entries(layers).map(([k, v]) => [k, !!v])) };
  }

  return { init, set, setProgress, preload, flash, cycleFx, start, stop, get fxMode() { return fxMode; }, state: snapshotState };
})();
