import { preloadAllModels } from "./assets.js";
import { createWorld } from "./world.js";
import AudioSys from "./audio.js";

const $ = (id) => document.getElementById(id);
const BEST_KEY = "sunlit_wilds_best_time";

const isTouch = (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) || "ontouchstart" in window;
if (isTouch) document.body.classList.add("touch");

const keys = new Set();
const touchDir = { x: 0, z: 0 };
let draggingCam = false;
let pointerDown = false;
let lastMouseX = 0, lastMouseY = 0;
let playing = false;
let photoMode = false;
let world = null;

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function showToast(msg, ms = 2400) {
  const el = $("toast-banner");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), ms);
}

function spawnPopup(x, y, text, cls = "gold") {
  const el = document.createElement("div");
  el.className = `float-pop ${cls}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  $("popup-layer").appendChild(el);
  setTimeout(() => el.remove(), 960);
}

function togglePhotoMode(force) {
  if (!playing) return;
  photoMode = typeof force === "boolean" ? force : !photoMode;
  document.body.classList.toggle("photo-mode", photoMode);
  world.setPhotoMode(photoMode);
  AudioSys.click();
}

function updateHUD() {
  if (!world) return;
  const st = world.getState();
  $("hp-val").textContent = `${Math.ceil(st.hp)} / ${st.maxHp}`;
  $("hp-fill").style.width = `${Math.max(0, (st.hp / st.maxHp) * 100)}%`;
  $("timer-val").textContent = formatTime(st.runTimer);
  $("shrine-count").textContent = `${st.shrinesLit}/${st.shrinesTotal}`;
  $("shard-count").textContent = `${st.shardsCollected}/${st.shardsTotal}`;
  $("banish-count").textContent = `${st.enemiesBanished}`;

  // Pulse Charge Bar
  const cp = Math.round(st.chargePct * 100);
  $("charge-fill").style.width = `${cp}%`;
  $("charge-label").textContent = st.gliding
    ? "☀ GLIDING"
    : (st.charging ? (cp >= 100 ? "✦ SUPERNOVA READY!" : `CHARGING ${cp}%`) : "PULSE READY");

  // Unlocked Shard Perks
  const pList = [];
  if (st.perks.swiftDash) pList.push("⚡ Swift Wind");
  if (st.perks.radiantReach) pList.push("☀ Radiant Reach");
  if (st.perks.skybound) pList.push("🕊 Skybound");
  if (st.perks.solarMastery) pList.push("👑 Solar Mastery");
  $("perks-row").innerHTML = pList.map((p) => `<span class="perk-tag">${p}</span>`).join("");

  // Eclipse Colossus Boss HUD
  const bh = $("boss-hud");
  if (st.boss) {
    bh.classList.add("active");
    $("boss-hp-fill").style.width = `${(st.boss.hp / st.boss.maxHp) * 100}%`;
    $("boss-hp-txt").textContent = `${st.boss.hp} / ${st.boss.maxHp}`;
    $("boss-phase").textContent = st.boss.staggered ? "STAGGERED (2x DMG!)" : (st.boss.phase === 2 ? "PHASE II · FURY" : "PHASE I");
    $("boss-stag-fill").style.width = `${st.boss.staggered ? 100 : (st.boss.stagger / st.boss.staggerMax) * 100}%`;
    $("boss-stag-txt").textContent = st.boss.staggered ? "STAGGERED!" : `STAGGER ${Math.round((st.boss.stagger / st.boss.staggerMax) * 100)}%`;
  } else {
    bh.classList.remove("active");
  }

  // Shrine Proximity Prompt
  const near = world.getNearbyShrine();
  const promptEl = $("shrine-prompt");
  if (playing && near && !photoMode) {
    promptEl.innerHTML = near.sealed
      ? `🔷 <b>${near.name}</b> is SEALED — Pulse the <b>${near.sealsLeft}</b> tethered crystals!`
      : `☀ Press <b>F</b> or <b>Click</b> to Rekindle <b>${near.name}</b>!`;
    promptEl.classList.add("show");
  } else {
    promptEl.classList.remove("show");
  }
}

function updateWorldMarkers() {
  const wrap = $("world-markers");
  if (!playing || photoMode || !world) { wrap.innerHTML = ""; return; }
  const markers = world.getShrineScreenMarkers();
  let html = "";
  for (const m of markers) {
    if (m.x < 40 || m.x > window.innerWidth - 40 || m.y < 50 || m.y > window.innerHeight - 60) continue;
    html += `<div class="shrine-marker${m.sealed ? " sealed" : ""}" style="left:${m.x}px;top:${m.y}px">${m.sealed ? "🔷" : "☀"} ${m.dist}m</div>`;
  }
  wrap.innerHTML = html;
}

function drawMinimap() {
  if (!world || !playing || photoMode) return;
  const cv = $("minimap");
  const ctx = cv.getContext("2d");
  const w = cv.width, h = cv.height, cx = w / 2, cy = h / 2, scale = 1.02;
  ctx.clearRect(0, 0, w, h);

  const st = world.getState();
  const px = st.playerPos.x, pz = st.playerPos.z;

  ctx.strokeStyle = "rgba(96, 186, 232, 0.30)";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx - px * scale, cy - pz * scale, 16.5 * scale, 0, Math.PI * 2);
  ctx.stroke();

  const plot = (wx, wz, color, r, diamond = false) => {
    let dx = (wx - px) * scale, dy = (wz - pz) * scale;
    const d = Math.hypot(dx, dy);
    if (d > 56) { dx = (dx / d) * 56; dy = (dy / d) * 56; }
    ctx.fillStyle = color;
    if (diamond) {
      ctx.save(); ctx.translate(cx + dx, cy + dy); ctx.rotate(Math.PI / 4);
      ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); ctx.fill();
    }
  };

  // Sanctuary / Boss marker at (0, 0)
  plot(0, 0, st.boss ? "#ff4cc8" : "#ffe492", st.boss ? 6.2 : 4.5);

  for (const sh of st.shards) if (!sh.collected) plot(sh.x, sh.z, "#7ae6e4", 2.6, true);
  for (const e of st.enemies) if (e.alive) plot(e.pos.x, e.pos.z, e.kind === "brute" ? "#ff7248" : "#d678ff", e.kind === "brute" ? 3.8 : 2.8);
  for (const sh of st.shrines) plot(sh.x, sh.z, sh.lit ? "#6ee29a" : (sh.sealed ? "#64dcff" : "#ffcb58"), sh.lit ? 4.0 : 5.0);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-st.playerYaw + Math.PI);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, -6.5); ctx.lineTo(4.5, 5); ctx.lineTo(0, 2.5); ctx.lineTo(-4.5, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function toggleLab(force) {
  const lab = $("gfx-lab");
  const open = typeof force === "boolean" ? force : !lab.classList.contains("open");
  lab.classList.toggle("open", open);
  AudioSys.click();
}

function syncLabUI() {
  if (!world) return;
  const cfg = world.getGraphicsConfig();
  document.querySelectorAll("[data-stage]").forEach((cb) => { cb.checked = !!cfg[cb.dataset.stage]; });
  document.querySelectorAll("[data-tod]").forEach((b) => { b.classList.toggle("active", b.dataset.tod === cfg.timeOfDay); });
  const rb = $("rain-toggle-btn");
  rb.textContent = cfg.rain ? "🌧 Rain: ON" : "🌧 Rain: OFF";
  rb.classList.toggle("active", !!cfg.rain);
}

function initLabUI() {
  $("lab-toggle-btn").addEventListener("click", () => toggleLab());
  $("title-lab-btn").addEventListener("click", () => toggleLab(true));
  $("lab-close-btn").addEventListener("click", () => toggleLab(false));
  $("photo-btn").addEventListener("click", () => togglePhotoMode());
  $("lab-photo-btn").addEventListener("click", () => { toggleLab(false); togglePhotoMode(); });
  $("photo-exit-btn").addEventListener("click", () => togglePhotoMode(false));

  $("preset-basic").addEventListener("click", () => {
    AudioSys.click();
    world.applyGraphicsConfig({
      stage1_lighting: false, stage2_pbr: false, stage3_grass: false,
      stage4_water: false, stage5_atmosphere: false, stage6_polish: false, rain: false
    });
    syncLabUI();
    showToast("Stage 0: Basic Flat AI Prototype");
  });

  $("preset-ultra").addEventListener("click", () => {
    AudioSys.click();
    world.applyGraphicsConfig({
      stage1_lighting: true, stage2_pbr: true, stage3_grass: true,
      stage4_water: true, stage5_atmosphere: true, stage6_polish: true
    });
    syncLabUI();
    showToast("Stage 6: Full Upgraded 3D Pipeline");
  });

  $("rain-toggle-btn").addEventListener("click", () => {
    AudioSys.click();
    const cur = world.getGraphicsConfig();
    world.applyGraphicsConfig({ rain: !cur.rain });
    syncLabUI();
    showToast(!cur.rain ? "🌧 Rain Storm & Wet PBR Surfaces ON" : "☀ Clear Skies Restored");
  });

  document.querySelectorAll("[data-stage]").forEach((cb) => {
    cb.addEventListener("change", () => {
      AudioSys.click();
      world.applyGraphicsConfig({ [cb.dataset.stage]: cb.checked });
    });
  });

  document.querySelectorAll("[data-tod]").forEach((b) => {
    b.addEventListener("click", () => {
      AudioSys.click();
      world.applyGraphicsConfig({ timeOfDay: b.dataset.tod, manual: true });
      syncLabUI();
    });
  });
}

function initControls() {
  window.addEventListener("keydown", (e) => {
    if (e.code === "KeyG") { toggleLab(); return; }
    if (e.code === "KeyP" && playing) { togglePhotoMode(); return; }
    if (!playing) return;
    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) world.triggerJump();
      keys.add("Space");
      return;
    }
    if (e.code === "KeyF") {
      e.preventDefault();
      if (!e.repeat) world.startPulseCharge();
      return;
    }
    if (e.code === "KeyQ") { e.preventDefault(); world.triggerDash(); return; }
    if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"].includes(e.code)) {
      e.preventDefault();
      keys.add(e.code);
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
    if (e.code === "KeyF" && playing) world.releaseSolarPulse();
  });

  const wrap = $("canvas-wrap");
  wrap.addEventListener("contextmenu", (e) => e.preventDefault());
  wrap.addEventListener("pointerdown", (e) => {
    if (!playing) return;
    if (e.button === 2) { world.triggerDash(); return; }
    pointerDown = true;
    draggingCam = false;
    lastMouseX = e.clientX; lastMouseY = e.clientY;
    wrap._downX = e.clientX; wrap._downY = e.clientY;
    if (!photoMode) world.startPulseCharge();
  });
  window.addEventListener("pointermove", (e) => {
    if (!pointerDown || !playing) return;
    const dx = e.clientX - lastMouseX, dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX; lastMouseY = e.clientY;
    if (!draggingCam && Math.hypot(e.clientX - wrap._downX, e.clientY - wrap._downY) > 6) {
      draggingCam = true;
      world.cancelPulseCharge();
    }
    if (draggingCam) world.rotateCamera(-dx * 0.0065, dy * 0.0045);
  });
  window.addEventListener("pointerup", (e) => {
    if (!pointerDown) return;
    pointerDown = false;
    if (playing && !photoMode && e.button === 0 && !draggingCam) {
      world.releaseSolarPulse();
    }
    draggingCam = false;
  });

  // Mobile Touch Controls
  const base = $("joy-base"), knob = $("joy-knob"), R = 44;
  let jAct = false;
  const setJ = (dx, dy) => {
    const d = Math.hypot(dx, dy);
    if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    touchDir.x = dx / R; touchDir.z = -dy / R;
  };
  const rstJ = () => { jAct = false; knob.style.transform = "translate(0,0)"; touchDir.x = touchDir.z = 0; };
  base.addEventListener("pointerdown", (e) => { jAct = true; base.setPointerCapture(e.pointerId); setJ(e.offsetX - R, e.offsetY - R); });
  base.addEventListener("pointermove", (e) => { if (jAct) setJ(e.offsetX - R, e.offsetY - R); });
  base.addEventListener("pointerup", rstJ); base.addEventListener("pointercancel", rstJ);

  $("t-pulse").addEventListener("pointerdown", () => world.startPulseCharge());
  $("t-pulse").addEventListener("pointerup", () => world.releaseSolarPulse());
  $("t-dash").addEventListener("click", () => world.triggerDash());
  $("t-jump").addEventListener("pointerdown", () => { world.triggerJump(); keys.add("Space"); });
  $("t-jump").addEventListener("pointerup", () => keys.delete("Space"));
}

function getInput(dt) {
  let x = 0, z = 0, camYawDelta = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) z += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) z -= 1;
  if (keys.has("KeyA")) x -= 1;
  if (keys.has("KeyD")) x += 1;
  if (keys.has("ArrowLeft")) camYawDelta += 2.1 * dt;
  if (keys.has("ArrowRight")) camYawDelta -= 2.1 * dt;
  x += touchDir.x; z += touchDir.z;
  return {
    x, z,
    sprint: keys.has("ShiftLeft") || keys.has("ShiftRight"),
    glideHold: keys.has("Space"),
    camYawDelta
  };
}

function boot() {
  const savedBest = parseFloat(localStorage.getItem(BEST_KEY));
  if (!isNaN(savedBest) && savedBest > 0) {
    const b = $("best-time-badge");
    b.textContent = `🏆 Best Dawn Run: ${formatTime(savedBest)}`;
    b.style.display = "inline-block";
  }

  world = createWorld($("canvas-wrap"), {
    onFootstep: (inWater) => AudioSys.footstep(inWater),
    onJump: (isDouble) => AudioSys.jump(isDouble),
    onDash: () => AudioSys.dash(),
    onPulse: (charged) => AudioSys.pulse(charged),
    onReflect: () => AudioSys.reflect(),
    onPopup: spawnPopup,
    onShardCollected: (n, total) => {
      AudioSys.shard();
      showToast(`✦ Sun Shard ${n}/${total}`, 1600);
      updateHUD();
    },
    onPerkUnlocked: (label) => {
      AudioSys.perk();
      showToast(`★ Perk Unlocked: ${label}`, 3000);
      updateHUD();
    },
    onShrineUnsealed: (sh) => {
      AudioSys.perk();
      showToast(`🔷 ${sh.name} Unsealed! Pulse to Rekindle!`, 2600);
    },
    onEnemyBanished: () => {
      AudioSys.banish();
      updateHUD();
    },
    onShrineLit: (sh, n, total) => {
      AudioSys.shrine();
      syncLabUI();
      showToast(`☀ ${sh.name} Rekindled! (${n}/${total})`, 2600);
      updateHUD();
    },
    onBossSpawn: () => {
      AudioSys.bossAwaken();
      syncLabUI();
      showToast("⚠ THE ECLIPSE COLOSSUS AWAKENS AT THE CENTRAL SANCTUARY!", 4200);
      updateHUD();
    },
    onBossSlam: () => AudioSys.bossSlam(),
    onBossStagger: () => AudioSys.bossStagger(),
    onPlayerHit: () => { AudioSys.hit(); updateHUD(); },
    onPlayerRespawn: () => { showToast("Restored at South Meadow", 2000); updateHUD(); },
    onVictory: (stats) => {
      AudioSys.victory();
      syncLabUI();
      const prevBest = parseFloat(localStorage.getItem(BEST_KEY));
      const isNewBest = isNaN(prevBest) || stats.runTimer < prevBest;
      if (isNewBest) localStorage.setItem(BEST_KEY, String(stats.runTimer));
      $("victory-stats").textContent =
        `Time: ${formatTime(stats.runTimer)}${isNewBest ? " (NEW BEST!)" : ""} · ${stats.shrinesLit}/5 Shrines · ${stats.shardsCollected}/12 Shards · ${stats.enemiesBanished} Banished.`;
      $("victory-screen").classList.add("active");
    }
  });

  initLabUI();
  initControls();
  syncLabUI();

  $("play-btn").addEventListener("click", () => {
    AudioSys.ensure();
    AudioSys.resume();
    AudioSys.click();
    AudioSys.startAmbience();
    $("title-screen").classList.remove("active");
    document.body.classList.add("playing");
    playing = true;
    world.startPlay();
    syncLabUI();
    updateHUD();
    showToast("Rekindle the 5 Shrines · Hold Space to Glide · Hold F for Supernova", 3600);
  });

  $("mute-btn").addEventListener("click", () => {
    AudioSys.ensure();
    AudioSys.setMuted(!AudioSys.isMuted());
    $("mute-btn").textContent = AudioSys.isMuted() ? "🔇" : "🔊";
  });

  $("freeroam-btn").addEventListener("click", () => {
    AudioSys.click();
    $("victory-screen").classList.remove("active");
    world.continueFreeRoam();
  });

  $("replay-btn").addEventListener("click", () => location.reload());
  window.addEventListener("resize", () => world.resize());

  const pill = $("load-pill");
  preloadAllModels((done, total) => {
    pill.textContent = `Sculpting Sunlit Wilds… ${Math.round((done / total) * 100)}%`;
  }).then(() => { pill.style.display = "none"; });

  let last = performance.now();
  let fpsAccum = 0, fpsFrames = 0;
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    fpsAccum += dt; fpsFrames++;
    if (fpsAccum >= 0.45) {
      $("fps-badge").textContent = `${Math.round(fpsFrames / fpsAccum)} FPS`;
      fpsAccum = 0; fpsFrames = 0;
    }

    world.update(dt, getInput(dt));
    if (playing) {
      updateHUD();
      updateWorldMarkers();
      drawMinimap();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
