// OPIS' — player: timeline, playback, subtitles, controls, resume position.
import { SHOTS, SCENES, TITLE } from "./film.js";
import { FilmEngine } from "./engine.js";

const $ = (id) => document.getElementById(id);
const RESUME_KEY = "opis-film-time-v2"; // bump when the timeline changes
const LANG_KEY = "opis-film-subs-v1";
const SPEAKER = { LYUDMILA: { en: "Lyudmila", it: "Ljudmila" }, OLEG: { en: "Oleg", it: "Oleg" }, TIMOFEI: { en: "Timofei", it: "Timofej" }, ZOYA: { en: "Zoya", it: "Zoja" } };

// ---------- timeline: each line gets a time slot from its length; each shot lasts at least `min` seconds
// (measured on the longer of the two languages, so the film has the same length whatever the subtitles)
function buildTimeline() {
  let start = 0;
  const ink = [];
  const shots = SHOTS.map((shot, i) => {
    let t = shot.wait ?? 0.5; // seconds before the first line
    const lines = shot.lines || [];
    const items = lines.map((l, n) => {
      const len = Math.max(l.en.length, l.it.length);
      const dur = Math.max(l.caption ? 3.0 : 1.9, len / 13 + 0.6);
      const it = { ...l, from: t, to: t + dur };
      t += dur + (lines[n + 1] && lines[n + 1].who === l.who ? 0.35 : 0.75);
      return it;
    });
    const dur = Math.max(shot.min ?? 3, items.length ? t + 0.5 : 0);
    for (const [a, b, key] of shot.ink || []) ink.push({ key, from: start + a, to: start + b });
    const s = { i, sfx: [], ...shot, items, start, dur, end: start + dur };
    start += dur;
    return s;
  });
  return { shots, total: start, ink };
}

// What is written on the sheet at time t, and the stroke in progress (or the last one finished).
function inkAt(t) {
  const state = {};
  let active = null;
  for (const e of TL.ink) {
    if (t < e.from) break;
    state[e.key] = e.to > e.from ? Math.min(1, (t - e.from) / (e.to - e.from)) : 1;
    active = [e.key, state[e.key]];
  }
  const next = TL.ink.find((e) => e.from > t && e.from - t < 2.5 && e.to > e.from);
  if (next && (!active || active[1] >= 1)) active = [next.key, 0];
  return { state, active };
}

const TL = buildTimeline();
const TOTAL = TL.total;

function shotAt(t) {
  let lo = 0, hi = TL.shots.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (TL.shots[mid].start <= t) lo = mid; else hi = mid - 1;
  }
  return TL.shots[lo];
}

function fmt(t) {
  t = Math.max(0, t);
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

// ---------- state
const state = { t: 0, playing: false, lastWall: 0, started: false, subs: "it", audio: true, lastSfxT: -1, lastShot: -1 };

try {
  const saved = parseFloat(localStorage.getItem(RESUME_KEY));
  if (Number.isFinite(saved) && saved > 0 && saved < TOTAL) state.t = saved;
  const lang = localStorage.getItem(LANG_KEY);
  if (["it", "en", "off"].includes(lang)) state.subs = lang;
} catch (_) { /* storage can be blocked, play from the start */ }

// ---------- DOM
const stage = $("stage"), canvas = $("view"), subEl = $("sub"), fadeEl = $("fade"), endEl = $("end");
const seek = $("seek"), timeEl = $("time"), sceneSel = $("scene"), playBtn = $("play"), subSel = $("subs"), audBtn = $("audio");
const titleEl = $("title"), startBtn = $("start"), loadEl = $("loading"), barEl = $("bar");

for (const s of SCENES) {
  const o = document.createElement("option");
  o.value = String(s.id);
  sceneSel.appendChild(o);
}
document.title = `${TITLE} — Inventory`;
$("ttl").textContent = TITLE;
$("time").textContent = `0:00 / ${fmt(TOTAL)}`;

// ---------- engine
const engine = new FilmEngine(canvas);
let ready = false;

// Largest 16:9 rectangle that fits the stage, centred (letterbox), so phones in portrait see the whole frame.
function resizeView() {
  const sw = stage.clientWidth, sh = stage.clientHeight;
  let w = sw, h = sw * 9 / 16;
  if (h > sh) { h = sh; w = sh * 16 / 9; }
  canvas.style.width = `${Math.floor(w)}px`;
  canvas.style.height = `${Math.floor(h)}px`;
  canvas.style.left = `${Math.floor((sw - w) / 2)}px`;
  canvas.style.top = `${Math.floor((sh - h) / 2)}px`;
  engine.resize(Math.floor(w), Math.floor(h));
}
window.addEventListener("resize", resizeView);

async function boot() {
  // create/resume the AudioContext inside the tap (iOS Safari only unlocks audio in the gesture handler)
  engine.sound.start();
  startBtn.disabled = true;
  loadEl.hidden = false;
  try {
    await engine.load((p) => { barEl.style.width = `${Math.round(p * 100)}%`; });
  } catch (err) {
    loadEl.textContent = "Impossibile caricare i modelli 3D. Ricarica la pagina con la connessione attiva, poi riprova.";
    console.error(err);
    startBtn.disabled = false;
    return;
  }
  ready = true;
  resizeView();
  loadEl.hidden = true;
  titleEl.hidden = true;
  state.started = true;
  setPlaying(true);
  requestAnimationFrame(loop);
}

// ---------- playback
function setPlaying(on) {
  state.playing = on;
  playBtn.textContent = on ? "❚❚" : "▶";
  playBtn.setAttribute("aria-label", on ? "Pausa" : "Riproduci");
  state.lastWall = performance.now();
  if (on && endEl.hidden === false) endEl.hidden = true;
}

function togglePlay() {
  if (!ready) return boot();
  if (state.t >= TOTAL - 0.05) { state.t = 0; state.lastSfxT = -1; endEl.hidden = true; }
  setPlaying(!state.playing);
}

function restart() {
  state.t = 0;
  state.lastSfxT = -1;
  endEl.hidden = true;
  if (ready) setPlaying(true);
}

function jumpTo(t) {
  state.t = Math.min(Math.max(0, t), TOTAL);
  state.lastSfxT = state.t - 0.001;
  endEl.hidden = state.t < TOTAL - 0.05;
  if (ready && !state.playing && state.t >= TOTAL - 0.05) endEl.hidden = false;
}

let saveTimer = 0;
function saveResume(now) {
  if (now - saveTimer < 2000) return;
  saveTimer = now;
  try { localStorage.setItem(RESUME_KEY, String(state.t)); } catch (_) { /* ignore */ }
}

function loop(now) {
  requestAnimationFrame(loop);
  if (!ready) return;
  const dt = Math.min(0.1, (now - state.lastWall) / 1000);
  state.lastWall = now;
  if (state.playing) {
    state.t += dt;
    if (state.t >= TOTAL) { state.t = TOTAL; setPlaying(false); endEl.hidden = false; }
  }
  saveResume(now);
  render();
}

function render() {
  const shot = shotAt(state.t);
  const lt = state.t - shot.start;
  // sound cues crossed since the last frame (only while playing, so scrubbing stays quiet)
  if (state.playing && state.audio) {
    for (const [at, name] of shot.sfx || []) {
      const abs = shot.start + at;
      if (abs > state.lastSfxT && abs <= state.t) engine.sound.play(name);
    }
  }
  state.lastSfxT = state.t;

  // dialogue line active now
  const active = shot.items.find((it) => lt >= it.from && lt < it.to);
  engine.applyShot(shot, lt, shot.dur, active && !active.caption ? active.id : null, inkAt(state.t));

  // fade in from black at each cut
  const f = lt < 0.4 ? 1 - lt / 0.4 : 0;
  fadeEl.style.opacity = String(f.toFixed(3));

  // subtitles
  if (active && state.subs !== "off") {
    const text = active[state.subs];
    subEl.hidden = false;
    subEl.classList.toggle("caption", active.caption);
    subEl.innerHTML = active.caption
      ? `<span class="cap-text">${escapeHtml(text)}</span>`
      : `<span class="who">${escapeHtml(SPEAKER[active.who][state.subs])}</span> ${escapeHtml(text)}`;
  } else {
    subEl.hidden = true;
  }

  // controls
  if (document.activeElement !== seek) seek.value = String(Math.round((state.t / TOTAL) * 1000));
  timeEl.textContent = `${fmt(state.t)} / ${fmt(TOTAL)}`;
  if (shot.scene !== state.lastShotScene) {
    state.lastShotScene = shot.scene;
    sceneSel.value = String(shot.scene);
  }
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
}

// ---------- controls
playBtn.addEventListener("click", togglePlay);
startBtn.addEventListener("click", () => boot());
$("restart").addEventListener("click", restart);
seek.addEventListener("input", () => {
  jumpTo((seek.value / 1000) * TOTAL);
  if (ready) render();
});
sceneSel.addEventListener("change", () => {
  const sc = TL.shots.find((s) => s.scene === Number(sceneSel.value));
  if (sc) { jumpTo(sc.start); if (ready) render(); }
});
function setSubs(lang) {
  state.subs = lang;
  subSel.value = lang;
  const l = lang === "off" ? "it" : lang;
  [...sceneSel.options].forEach((o, i) => { o.textContent = `${SCENES[i].id}. ${SCENES[i][l]}`; });
  try { localStorage.setItem(LANG_KEY, lang); } catch (_) { /* ignore */ }
}
subSel.addEventListener("change", () => { setSubs(subSel.value); if (ready) render(); });
setSubs(state.subs);
audBtn.addEventListener("click", () => {
  state.audio = !state.audio;
  engine.sound.setEnabled(state.audio);
  audBtn.setAttribute("aria-pressed", String(state.audio));
  audBtn.textContent = state.audio ? "Audio on" : "Audio off";
});
$("fs").hidden = !stage.requestFullscreen; // iPhone has no full screen for page elements
$("fs").addEventListener("click", () => {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else stage.requestFullscreen?.();
});
document.addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLSelectElement || e.target === seek) return;
  if (e.code === "Space") { e.preventDefault(); if (ready) togglePlay(); }
  if (e.code === "ArrowRight") jumpTo(state.t + 5);
  if (e.code === "ArrowLeft") jumpTo(state.t - 5);
});

// ---------- start screen and resume info
const resumed = state.t > 0.5;
startBtn.textContent = resumed ? `Riprendi da ${fmt(state.t)}` : "Avvia il film";
if (resumed) {
  const again = $("again");
  again.hidden = false;
  again.addEventListener("click", () => { state.t = 0; boot(); });
}

// ?debug: exposes the film for the shot audit (see README)
if (new URLSearchParams(location.search).has("debug")) {
  window.__opis = { engine, TL, state, boot, render, jumpTo, pause: () => setPlaying(false) };
}
