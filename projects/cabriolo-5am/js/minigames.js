/* =============================================
   Cabriolo, 5:00 — minigames.js
   Cinque minigiochi, uno per capitolo. Il canvas è trasparente:
   dietro resta il fondale della collina.
   Ogni gioco finisce con onEnd(punteggio, riuscito). Saltare = non riuscito.
   ============================================= */
"use strict";

const CabrioloMinigames = (() => {
  let canvas, ctx, W = 0, H = 0, dpr = 1;
  let running = false, raf = 0, last = 0;
  let score = 0, onEnd = null, ended = false;
  let game = null, abort = null;
  let wordsEl = null;
  const reduced = () => document.documentElement.dataset.fx === "still";

  function init(el, wordsContainer) {
    canvas = el;
    ctx = canvas.getContext("2d");
    wordsEl = wordsContainer;
    window.addEventListener("resize", () => running && resize());
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function setScore(n) {
    score = n;
    const el = document.getElementById("minigame-score");
    if (el) el.textContent = score;
  }

  function start(id, endCb) {
    stop();
    game = GAMES[id];
    if (!game) { endCb(0, false); return; }
    onEnd = endCb;
    ended = false;
    running = true;
    setScore(0);
    resize();
    abort = new AbortController();
    const sig = { signal: abort.signal };
    const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); canvas.setPointerCapture?.(e.pointerId); game.down?.(...pos(e)); }, sig);
    canvas.addEventListener("pointermove", (e) => { game.move?.(...pos(e)); }, sig);
    canvas.addEventListener("pointerup", (e) => { game.up?.(...pos(e)); }, sig);
    window.addEventListener("keydown", (e) => {
      if (!running) return;
      if (game.key?.(e.key)) e.preventDefault();
    }, sig);
    if (wordsEl) { wordsEl.innerHTML = ""; wordsEl.hidden = !game.dom; }
    game.start();
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }

  function loop(t) {
    if (!running) return;
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    ctx.clearRect(0, 0, W, H);
    game.update(dt);
    game.draw();
    raf = requestAnimationFrame(loop);
  }

  function finish(success, delay = 900) {
    if (ended) return;
    ended = true;
    setTimeout(() => {
      const cb = onEnd;
      stop();
      cb && cb(score, success);
    }, delay);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
    if (abort) abort.abort();
    abort = null;
    if (ctx) ctx.clearRect(0, 0, W, H);
    if (wordsEl) { wordsEl.innerHTML = ""; wordsEl.hidden = true; }
  }

  function skip() {
    if (ended) return;
    ended = true;
    const cb = onEnd;
    stop();
    cb && cb(score, false);
  }

  // testo sul canvas, con un'ombra leggera perché si legga sopra il fondale
  function label(text, x, y, size = 14, align = "left", alpha = 0.85) {
    ctx.font = `600 ${size}px Nunito, system-ui, sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = "rgba(0,0,0,.45)";
    ctx.fillText(text, x + 1, y + 1);
    ctx.fillStyle = `rgba(253,246,227,${alpha})`;
    ctx.fillText(text, x, y);
    ctx.textAlign = "left";
  }

  function glowDot(x, y, r, rgb, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // ===================== 1 · LA SALITA =====================
  // La mulattiera in tre corsie: tocca a sinistra o a destra per spostarti, evita i sassi che rotolano.
  const salita = {
    start() {
      this.lane = 1; this.x = 1; this.dist = 0; this.goal = 100; this.rocks = []; this.timer = 0.6;
      this.stumble = 0; this.dodged = 0; this.trail = [];
    },
    laneX(l) { return W / 2 + (l - 1) * Math.min(90, W * 0.22); },
    down(x) { this.move1(x < W / 2 ? -1 : 1); },
    key(k) {
      if (k === "ArrowLeft" || k === "a") { this.move1(-1); return true; }
      if (k === "ArrowRight" || k === "d") { this.move1(1); return true; }
      return false;
    },
    move1(d) { this.lane = Math.max(0, Math.min(2, this.lane + d)); },
    update(dt) {
      if (ended) return;
      this.x += (this.lane - this.x) * Math.min(1, dt * 12);
      const speed = this.stumble > 0 ? 2 : 6;
      this.stumble -= dt;
      this.dist += speed * dt;
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = Math.max(0.45, 1.1 - this.dist / 140);
        this.rocks.push({ lane: Math.floor(Math.random() * 3), y: -20, r: 9 + Math.random() * 8, rot: 0 });
      }
      const py = H * 0.74;
      for (const r of this.rocks) {
        r.y += (150 + this.dist * 1.6) * dt;
        r.rot += dt * 4;
        if (!r.done && Math.abs(r.y - py) < r.r + 14) {
          if (Math.abs(this.laneX(r.lane) - this.laneX(this.x)) < 26) {
            r.done = true; r.hit = true; this.stumble = 0.9; CabrioloAudio.miss();
          }
        }
        if (!r.done && r.y > py + 30) { r.done = true; this.dodged++; setScore(this.dodged); if (this.dodged % 3 === 0) CabrioloAudio.note(this.dodged / 3, 0.35); }
      }
      this.rocks = this.rocks.filter((r) => r.y < H + 40);
      if (this.dist >= this.goal) { CabrioloAudio.note(4, 0.6); finish(true); }
    },
    draw() {
      // la mulattiera
      const pw = Math.min(300, W * 0.72);
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "rgba(150,120,90,0)");
      g.addColorStop(1, "rgba(150,120,90,.35)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(W / 2 - pw * 0.2, 0); ctx.lineTo(W / 2 + pw * 0.2, 0);
      ctx.lineTo(W / 2 + pw / 2, H); ctx.lineTo(W / 2 - pw / 2, H); ctx.closePath(); ctx.fill();
      // segni del sentiero che scorrono
      ctx.strokeStyle = "rgba(255,240,210,.12)";
      ctx.lineWidth = 2;
      const off = (this.dist * 40) % 60;
      for (let y = -60 + off; y < H; y += 60) {
        const k = y / H;
        ctx.beginPath(); ctx.moveTo(W / 2 - pw * (0.1 + k * 0.15), y); ctx.lineTo(W / 2 - pw * (0.1 + k * 0.15), y + 18); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W / 2 + pw * (0.1 + k * 0.15), y); ctx.lineTo(W / 2 + pw * (0.1 + k * 0.15), y + 18); ctx.stroke();
      }
      for (const r of this.rocks) {
        const x = this.laneX(r.lane);
        ctx.save(); ctx.translate(x, r.y); ctx.rotate(r.rot);
        ctx.fillStyle = r.hit ? "rgba(200,120,90,.8)" : "rgba(120,100,84,.95)";
        ctx.beginPath();
        for (let i = 0; i < 7; i++) {
          const a = i / 7 * 6.283, rr = r.r * (0.8 + ((i * 37) % 5) / 12);
          i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      // Luca: una figura col zaino, illuminata dalla torcia del telefono
      const x = this.laneX(this.x), y = H * 0.74 + (this.stumble > 0 ? Math.sin(this.stumble * 30) * 3 : Math.sin(this.dist * 2.2) * 2);
      glowDot(x, y - 50, 60, "255,230,170", 0.18);
      ctx.fillStyle = "#1c1a26";
      ctx.beginPath(); ctx.ellipse(x, y, 13, 22, 0, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y - 30, 10, 0, 6.283); ctx.fill();
      ctx.fillStyle = "#3a3448"; ctx.fillRect(x - 10, y - 16, 20, 18);
      // barra della salita
      const pct = Math.min(1, this.dist / this.goal);
      ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.fillRect(20, 16, W - 40, 5);
      ctx.fillStyle = "rgba(245,212,156,.9)"; ctx.fillRect(20, 16, (W - 40) * pct, 5);
      label(this.stumble > 0 ? "Inciampi…" : `Verso il muretto · ${Math.round(pct * 100)}%`, 20, 40, 13);
    }
  };

  // ===================== 2 · LA PLAYLIST =====================
  // Tre corsie, le note scendono: toccale sulla linea. Ogni nota presa suona davvero.
  const playlist = {
    start() {
      this.notes = []; this.t = 0; this.spawned = 0; this.total = 28; this.hits = 0; this.fx = [];
      this.beat = 60 / 84;
      this.next = 1.2;
    },
    laneX(l) { return W / 2 + (l - 1) * Math.min(100, W * 0.26); },
    lineY() { return H * 0.78; },
    hit(lane) {
      let best = null;
      for (const n of this.notes) {
        if (n.lane === lane && !n.done && Math.abs(n.y - this.lineY()) < 46) { if (!best || Math.abs(n.y - this.lineY()) < Math.abs(best.y - this.lineY())) best = n; }
      }
      if (best) {
        best.done = true; best.hit = true; this.hits++; setScore(this.hits);
        CabrioloAudio.note(best.pitch, 0.7);
        this.fx.push({ x: this.laneX(lane), y: this.lineY(), t: 0 });
      } else {
        this.fx.push({ x: this.laneX(lane), y: this.lineY(), t: 0, miss: true });
      }
    },
    down(x) { const lane = x < W / 2 - 50 ? 0 : x > W / 2 + 50 ? 2 : 1; this.hit(lane); },
    key(k) {
      const map = { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 1, ArrowRight: 2, "1": 0, "2": 1, "3": 2, j: 0, k: 1, l: 2 };
      if (k in map) { this.hit(map[k]); return true; }
      return false;
    },
    update(dt) {
      this.t += dt;
      if (this.spawned < this.total && this.t >= this.next) {
        const lane = Math.floor(Math.random() * 3);
        this.notes.push({ lane, y: -20, pitch: Math.floor(Math.random() * 7), done: false });
        this.spawned++;
        this.next += this.beat * (Math.random() < 0.3 ? 0.5 : 1);
      }
      const speed = H * 0.32;
      for (const n of this.notes) {
        n.y += speed * dt;
        if (!n.done && n.y > this.lineY() + 46) { n.done = true; n.missed = true; }
      }
      this.notes = this.notes.filter((n) => n.y < H + 30 && !(n.hit && n.y > this.lineY() + 10));
      this.fx.forEach((f) => (f.t += dt));
      this.fx = this.fx.filter((f) => f.t < 0.5);
      if (this.spawned >= this.total && this.notes.every((n) => n.done)) finish(this.hits >= this.total * 0.55);
    },
    draw() {
      const ly = this.lineY();
      for (let l = 0; l < 3; l++) {
        const x = this.laneX(l);
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, "rgba(245,212,156,0)");
        g.addColorStop(1, "rgba(245,212,156,.10)");
        ctx.fillStyle = g; ctx.fillRect(x - 30, 0, 60, H);
        ctx.strokeStyle = "rgba(245,212,156,.55)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, ly, 24, 0, 6.283); ctx.stroke();
      }
      for (const n of this.notes) {
        if (n.hit) continue;
        const x = this.laneX(n.lane);
        glowDot(x, n.y, 26, n.missed ? "140,140,170" : "255,220,160", n.missed ? 0.2 : 0.5);
        ctx.fillStyle = n.missed ? "rgba(180,180,200,.4)" : "#fff6e0";
        ctx.beginPath(); ctx.arc(x, n.y, 9, 0, 6.283); ctx.fill();
      }
      for (const f of this.fx) {
        const k = f.t / 0.5;
        ctx.strokeStyle = f.miss ? `rgba(200,160,180,${0.5 * (1 - k)})` : `rgba(255,230,170,${1 - k})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(f.x, f.y, 24 + k * 30, 0, 6.283); ctx.stroke();
      }
      label(`Note ${this.hits} / ${this.total}`, 20, 30, 14);
    }
  };

  // ===================== 3 · I SASSI SULLO STIRONE =====================
  // Una barra oscilla: tocca quando è nel punto giusto. Più sei preciso, più rimbalzi.
  const sassolini = {
    start() {
      this.throws = 0; this.max = 5; this.total = 0; this.phase = 0; this.stone = null; this.ripples = []; this.best = 0; this.msg = "";
    },
    down() { this.throwIt(); },
    key(k) { if (k === " " || k === "Enter") { this.throwIt(); return true; } return false; },
    meter() { return (Math.sin(this.phase) + 1) / 2; },
    throwIt() {
      if (this.stone || this.throws >= this.max || ended) return;
      const m = this.meter();
      const acc = 1 - Math.min(1, Math.abs(m - 0.72) / 0.5);
      const bounces = Math.max(0, Math.round(acc * acc * 6 - 0.2));
      this.throws++;
      this.stone = { x: W * 0.12, y: H * 0.62, vx: W * (0.35 + acc * 0.25), left: bounces, hop: 0, n: 0, sink: false };
      this.msg = bounces >= 5 ? "Un record." : bounces >= 3 ? "Bello." : bounces ? "Piano piano." : "Affonda subito.";
    },
    update(dt) {
      this.phase += dt * (2.2 + this.throws * 0.25);
      const s = this.stone;
      if (s) {
        s.x += s.vx * dt;
        s.hop += dt * 5;
        if (s.hop >= 1) {
          s.hop = 0;
          this.ripples.push({ x: s.x, y: H * 0.66, t: 0 });
          CabrioloAudio.sfx("stone");
          if (s.left > 0) { s.left--; s.n++; this.total++; setScore(this.total); s.vx *= 0.8; }
          else { s.sink = true; }
        }
        if (s.sink || s.x > W + 20) {
          this.best = Math.max(this.best, s.n);
          this.stone = null;
          if (this.throws >= this.max) finish(this.total >= 10 || this.best >= 5);
        }
      }
      this.ripples.forEach((r) => (r.t += dt));
      this.ripples = this.ripples.filter((r) => r.t < 2);
    },
    draw() {
      // il torrente
      const wy = H * 0.6;
      const g = ctx.createLinearGradient(0, wy, 0, H);
      g.addColorStop(0, "rgba(60,90,110,.55)");
      g.addColorStop(1, "rgba(20,40,60,.75)");
      ctx.fillStyle = g; ctx.fillRect(0, wy, W, H - wy);
      ctx.strokeStyle = "rgba(255,230,200,.18)"; ctx.lineWidth = 1;
      const t = performance.now() / 1000;
      for (let i = 0; i < 9; i++) {
        const y = wy + 10 + i * (H - wy) / 9;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.03 + t * (reduced() ? 0 : 1.2) + i) * 2);
        ctx.stroke();
      }
      for (const r of this.ripples) {
        ctx.strokeStyle = `rgba(230,240,255,${0.6 * (1 - r.t / 2)})`;
        ctx.beginPath(); ctx.ellipse(r.x, r.y, 6 + r.t * 30, 2 + r.t * 8, 0, 0, 6.283); ctx.stroke();
      }
      const s = this.stone;
      if (s) {
        const y = H * 0.66 - Math.sin(s.hop * Math.PI) * 26 * (s.left + 1) / 4;
        ctx.fillStyle = "#b8aa98";
        ctx.beginPath(); ctx.ellipse(s.x, y, 7, 4, 0, 0, 6.283); ctx.fill();
      }
      // la barra della forza, con il punto giusto segnato
      const bx = 24, bw = W - 48, by = H * 0.18;
      ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.fillRect(bx, by, bw, 12);
      const sweet = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      sweet.addColorStop(0.5, "rgba(245,212,156,0)");
      sweet.addColorStop(0.72, "rgba(245,212,156,.7)");
      sweet.addColorStop(0.94, "rgba(245,212,156,0)");
      ctx.fillStyle = sweet; ctx.fillRect(bx, by, bw, 12);
      const mx = bx + this.meter() * bw;
      ctx.fillStyle = "#fff"; ctx.fillRect(mx - 2, by - 6, 4, 24);
      label(`Lanci ${this.throws}/${this.max} · rimbalzi ${this.total}`, 24, by - 14, 14);
      if (this.msg) label(this.msg, W / 2, by + 44, 16, "center", 0.9);
    }
  };

  // ===================== 4 · LE FOGLIE DEI PLATANI =====================
  // Sotto la pioggia: trascina le mani per prendere le foglie prima che tocchino terra.
  const foglie = {
    start() {
      this.items = []; this.hand = W / 2; this.targetX = W / 2; this.caught = 0; this.goal = 14; this.t = 0; this.limit = 45; this.spawn = 0.4;
    },
    down(x) { this.targetX = x; this.drag = true; },
    move(x) { if (this.drag) this.targetX = x; },
    up() { this.drag = false; },
    key(k) {
      if (k === "ArrowLeft") { this.targetX = Math.max(30, this.targetX - 50); return true; }
      if (k === "ArrowRight") { this.targetX = Math.min(W - 30, this.targetX + 50); return true; }
      return false;
    },
    update(dt) {
      this.t += dt;
      this.hand += (this.targetX - this.hand) * Math.min(1, dt * 14);
      this.spawn -= dt;
      if (this.spawn <= 0) {
        this.spawn = 0.7 + Math.random() * 0.5;
        this.items.push({ x: 30 + Math.random() * (W - 60), y: -20, v: 50 + Math.random() * 40, sw: Math.random() * 6, rot: 0, hue: Math.random() });
      }
      const hy = H * 0.8;
      for (const it of this.items) {
        it.y += it.v * dt; it.sw += dt * 2; it.rot += dt * 2;
        it.x += Math.sin(it.sw) * 40 * dt;
        if (!it.done && Math.abs(it.y - hy) < 18 && Math.abs(it.x - this.hand) < 44) {
          it.done = true; it.got = true; this.caught++; setScore(this.caught); CabrioloAudio.note(this.caught, 0.45);
        }
        if (!it.done && it.y > H) it.done = true;
      }
      this.items = this.items.filter((it) => !it.done || (it.got ? false : it.y < H + 20));
      if (this.caught >= this.goal) finish(true);
      else if (this.t >= this.limit) finish(this.caught >= this.goal * 0.6);
    },
    draw() {
      for (const it of this.items) {
        ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot);
        ctx.fillStyle = it.hue > 0.5 ? "rgba(196,120,48,.95)" : "rgba(220,170,70,.95)";
        // foglia di platano: cinque lobi
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = i / 10 * 6.283, r = i % 2 ? 6 : 13;
          i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      const hy = H * 0.8;
      glowDot(this.hand, hy, 70, "255,220,170", 0.12);
      ctx.fillStyle = "rgba(60,40,52,.92)";
      ctx.beginPath(); ctx.ellipse(this.hand, hy + 6, 46, 14, 0, 0, Math.PI); ctx.fill();
      ctx.strokeStyle = "rgba(245,212,156,.6)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(this.hand, hy + 6, 46, 14, 0, 0, Math.PI); ctx.stroke();
      label(`Foglie ${this.caught} / ${this.goal}`, 20, 30, 14);
      label(`${Math.max(0, Math.ceil(this.limit - this.t))}″`, W - 20, 30, 14, "right");
    }
  };

  // ===================== 5 · LE PAROLE =====================
  // Ricomponi le frasi toccando le parole nell'ordine giusto. È fatto di pulsanti veri, non di pixel.
  const parole = {
    dom: true,
    phrases: [
      "il sole è lo stesso",
      "non ci perdiamo",
      "ogni alba arriva più tardi",
      "l'ultimo è per chi va via",
      "siamo stati qui"
    ],
    start() {
      this.i = 0; this.done = 0;
      this.load();
    },
    load() {
      const words = this.phrases[this.i].split(" ");
      this.target = words;
      this.pos = 0;
      let shuffled;
      do { shuffled = words.map((w, k) => ({ w, k })).sort(() => Math.random() - 0.5); } while (words.length > 1 && shuffled.every((s, k) => s.k === k));
      wordsEl.innerHTML = "";
      const line = document.createElement("p");
      line.className = "words-line";
      line.setAttribute("aria-live", "polite");
      line.textContent = "…";
      const pool = document.createElement("div");
      pool.className = "words-pool";
      shuffled.forEach(({ w }) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "word-btn";
        b.textContent = w;
        b.addEventListener("click", () => this.pick(b, w, line, pool));
        pool.appendChild(b);
      });
      const count = document.createElement("p");
      count.className = "words-count";
      count.textContent = `Frase ${this.i + 1} di ${this.phrases.length}`;
      wordsEl.append(count, line, pool);
      pool.querySelector("button")?.focus({ preventScroll: true });
    },
    pick(btn, w, line, pool) {
      if (ended) return;
      if (w === this.target[this.pos]) {
        this.pos++;
        btn.disabled = true;
        btn.classList.add("used");
        line.textContent = this.target.slice(0, this.pos).join(" ");
        CabrioloAudio.note(this.pos, 0.5);
        if (this.pos === this.target.length) {
          this.done++; setScore(this.done);
          line.classList.add("done");
          setTimeout(() => {
            if (ended) return;
            this.i++;
            if (this.i >= this.phrases.length) finish(true, 300);
            else this.load();
          }, 900);
        }
      } else {
        CabrioloAudio.miss();
        pool.classList.remove("shake"); void pool.offsetWidth; pool.classList.add("shake");
        this.pos = 0;
        line.textContent = "…";
        pool.querySelectorAll("button").forEach((b) => { b.disabled = false; b.classList.remove("used"); });
      }
    },
    update() {},
    draw() {}
  };

  const GAMES = { salita, playlist, sassolini, foglie, lucciole: foglie, parole };

  const INSTRUCTIONS = {
    salita: "Tocca a sinistra o a destra (o usa le frecce) per schivare i sassi sulla mulattiera.",
    playlist: "Tocca la corsia (o usa le frecce) quando la nota passa nel cerchio: ogni nota presa suona.",
    sassolini: "Tocca (o premi spazio) quando la barra è nella zona chiara. Cinque lanci.",
    foglie: "Trascina le mani (o usa le frecce) per prendere le foglie dei platani prima che tocchino terra.",
    parole: "Tocca le parole nell'ordine giusto per ricomporre le frasi.",
  };
  const TITLES = {
    salita: "La mulattiera", playlist: "La playlist", sassolini: "Sassi sullo Stirone", foglie: "Le foglie dei platani", parole: "Le parole che restano"
  };

  return { init, start, stop, skip, instruction: (id) => INSTRUCTIONS[id] || "", title: (id) => TITLES[id] || "" };
})();
