/* =============================================
   Cabriolo, 5:00 — game.js
   Il motore: atti, scene, scelte, minigiochi, finali, coda, salvataggio.
   ============================================= */
"use strict";

const CabrioloGame = (() => {
  const SAVE_KEY = "cabriolo-5am-save-v2";
  const OLD_SAVE_KEY = "cabriolo-5am-save";
  const ENDINGS_KEY = "cabriolo-5am-endings";
  const story = CABRIOLO_STORY;
  const ACTS = [story.prologue, ...story.chapters];
  // Il minigioco riuscito rafforza un sentimento.
  const MG_STAT = { salita: "luce", playlist: "legame", sassolini: "legame", foglie: "malinconia", parole: "luce" };
  const STAT_LABEL = { luce: "luce", legame: "legame", malinconia: "malinconia" };
  const SPEAKER_CLASS = { Luca: "sp-luca", Thomas: "sp-thomas", Valentina: "sp-valentina" };

  const $ = (id) => document.getElementById(id);
  const reduced = () => document.documentElement.dataset.fx === "still";

  let state = fresh();
  let endingsUnlocked = [];
  let advanceLock = false;
  let revealDone = true;
  let introTimer = 0;

  function fresh() {
    return { phase: "story", act: 0, scene: 0, branch: null, stats: { luce: 0, malinconia: 0, legame: 0 }, mg: {}, ending: null };
  }

  // ===================== AVVIO =====================
  function init() {
    CabrioloScene.init($("sky-canvas"));
    CabrioloMinigames.init($("minigame-canvas"), $("minigame-words"));
    CabrioloScene.set({ season: "summer", people: 3, weather: "mist", dawn: [0.18, 0.18] });
    CabrioloScene.setProgress(0.22, true);

    loadSave();
    loadEndings();
    try { localStorage.removeItem(OLD_SAVE_KEY); } catch (e) { /* privato */ }
    $("btn-continue").hidden = !(state.act > 0 || state.scene > 0 || state.phase !== "story");

    $("btn-start").addEventListener("click", startGame);
    $("btn-continue").addEventListener("click", continueGame);
    $("btn-gallery").addEventListener("click", showGallery);
    $("btn-gallery-back").addEventListener("click", goHome);
    $("dialogue-next").addEventListener("click", advance);
    $("dialogue-box").addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      if ($("dialogue-next").hidden) return;
      advance();
    });
    $("chapter-screen").addEventListener("click", () => endIntro());
    $("minigame-skip").addEventListener("click", () => CabrioloMinigames.skip());
    $("btn-coda").addEventListener("click", startCoda);
    $("btn-replay").addEventListener("click", startGame);
    $("btn-home").addEventListener("click", goHome);
    $("btn-end-home").addEventListener("click", goHome);
    $("btn-end-gallery").addEventListener("click", showGallery);
    $("audio-toggle").addEventListener("click", toggleAudio);
    $("fx-toggle").addEventListener("click", toggleFx);
    syncAudioButton();
    syncFxButton();

    document.addEventListener("keydown", onKey);
    // la musica parte al primo gesto, come vogliono i browser
    const unlock = () => { CabrioloAudio.start(); CabrioloAudio.setMood("title", { season: "summer", weather: "mist", dawn: 0.2 }); };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
  }

  function onKey(e) {
    const active = document.querySelector(".screen.active")?.id;
    if (active === "dialogue-screen") {
      const choices = $("dialogue-choices").querySelectorAll("button");
      if (choices.length && /^[1-9]$/.test(e.key)) {
        const b = choices[+e.key - 1];
        if (b) { e.preventDefault(); b.click(); }
        return;
      }
      if ((e.key === " " || e.key === "Enter") && !$("dialogue-next").hidden && !e.target.closest("button:not(#dialogue-next)")) {
        e.preventDefault();
        advance();
      }
    } else if (active === "chapter-screen" && (e.key === " " || e.key === "Enter")) {
      e.preventDefault();
      endIntro();
    }
  }

  // ===================== SCHERMI E TRANSIZIONI =====================
  function showScreen(id) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === id));
    const scr = $(id);
    const focusable = scr.querySelector("[data-autofocus]") || scr.querySelector("button:not([hidden])");
    if (focusable && id !== "dialogue-screen") focusable.focus({ preventScroll: true });
  }

  // un velo che si chiude e si riapre: nero tra le scene, chiaro quando sorge il sole
  function veil(color, fn) {
    const v = $("veil");
    if (reduced()) { fn(); return; }
    v.style.background = color === "light" ? "radial-gradient(circle at 60% 45%, #fff3dc, #f2c48d 60%, #c98a6a)" : "#05060f";
    v.classList.add("on");
    setTimeout(() => { fn(); setTimeout(() => v.classList.remove("on"), 60); }, 650);
  }

  function goHome() {
    CabrioloMinigames.stop();
    clearTimeout(introTimer);
    document.body.className = "";
    CabrioloScene.set({ season: "summer", people: 3, weather: "mist", dawn: [0.18, 0.18] });
    CabrioloScene.setProgress(0.22);
    CabrioloAudio.setMood("title", { season: "summer", weather: "mist", dawn: 0.2 });
    $("btn-continue").hidden = !(state.act > 0 || state.scene > 0 || state.phase !== "story");
    showScreen("title-screen");
  }

  // ===================== PARTITA =====================
  function startGame() {
    CabrioloAudio.start();
    state = fresh();
    save();
    veil("dark", () => showIntro(ACTS[0]));
  }

  function continueGame() {
    CabrioloAudio.start();
    veil("dark", () => {
      if (state.phase === "ending" && state.ending) showEnding(story.endings.find((e) => e.id === state.ending));
      else if (state.phase === "coda") { applyScene(story.coda); showScene(); }
      else if (state.phase === "minigame") { applyScene(ACTS[state.act]); startMinigame(); }
      else showIntro(ACTS[state.act], true);
    });
  }

  function currentAct() {
    return state.phase === "coda" ? story.coda : ACTS[state.act];
  }

  function applyScene(act) {
    const sc = act.scene;
    document.body.className = `season-${sc.season} weather-${sc.weather}`;
    CabrioloScene.set(sc);
    CabrioloAudio.setMood(sc.season === "winter" ? "winter" : sc.season, { season: sc.season, weather: sc.weather, dawn: sc.dawn[0] });
    // prepara il fondale successivo mentre si legge
    const next = state.phase === "story" ? ACTS[state.act + 1] : null;
    if (next) CabrioloScene.preload(next.scene);
  }

  function showIntro(act, resume) {
    applyScene(act);
    $("chapter-number").textContent = act.label;
    $("chapter-title").textContent = act.title;
    $("chapter-subtitle").textContent = act.subtitle;
    $("chapter-song").textContent = act.song;
    showScreen("chapter-screen");
    if (!resume) { state.scene = 0; state.branch = null; }
    clearTimeout(introTimer);
    introTimer = setTimeout(endIntro, reduced() ? 6000 : 4200);
  }

  function endIntro() {
    if (!$("chapter-screen").classList.contains("active")) return;
    clearTimeout(introTimer);
    showScene();
  }

  // ===================== SCENE =====================
  function sceneAt() {
    const act = currentAct();
    const base = act.scenes[state.scene];
    if (!base) return null;
    if (state.branch) {
      const ch = base.choices?.[state.branch.choice];
      const sub = ch?.then?.[state.branch.pos];
      if (sub) return sub;
      // il ramo è finito: si torna al filo principale
      state.branch = null;
      state.scene++;
      return sceneAt();
    }
    return base;
  }

  function updateDawn() {
    const act = currentAct();
    const [a, b] = act.scene.dawn;
    const n = Math.max(1, act.scenes.length - 1);
    const p = a + (b - a) * Math.min(1, state.scene / n);
    CabrioloScene.setProgress(p);
    CabrioloAudio.setDawn(p);
  }

  function showScene() {
    const sc = sceneAt();
    if (!sc) { endOfAct(); return; }
    save();
    updateDawn();
    showScreen("dialogue-screen");
    if (sc.sfx) CabrioloAudio.sfx(sc.sfx);
    if (sc.sfx === "play") CabrioloScene.flash(0.12);
    const box = $("dialogue-box");
    box.classList.remove("enter");
    void box.offsetWidth;
    box.classList.add("enter");

    const speaker = $("dialogue-speaker");
    speaker.textContent = sc.type === "dialogue" ? sc.speaker : "";
    speaker.className = "dialogue-speaker " + (SPEAKER_CLASS[sc.speaker] || "");
    speaker.hidden = sc.type !== "dialogue";
    box.classList.toggle("is-choice", sc.type === "choice");
    renderText(sc.text, sc.type === "choice");
    const choicesEl = $("dialogue-choices");
    choicesEl.innerHTML = "";
    if (sc.type === "choice") {
      $("dialogue-next").hidden = true;
      sc.choices.forEach((c, i) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "choice-btn";
        btn.innerHTML = `<span class="choice-key" aria-hidden="true">${i + 1}</span><span>${escapeHtml(c.text)}</span>`;
        btn.addEventListener("click", () => choose(i));
        btn.style.setProperty("--d", `${0.15 + i * 0.12}s`);
        choicesEl.appendChild(btn);
      });
      choicesEl.querySelector("button")?.focus({ preventScroll: true });
    } else {
      $("dialogue-next").hidden = false;
      $("dialogue-next").focus({ preventScroll: true });
    }
    updateStats();
  }

  function renderText(text, isQuestion) {
    const el = $("dialogue-text");
    const paras = text.split(/\n\n/);
    el.innerHTML = paras.map((p, i) => {
      const cls = p.trim() === "* * *" ? "sep" : "";
      const body = cls ? "• • •" : escapeHtml(p).replace(/\n/g, "<br>");
      return `<p class="${cls}" style="--d:${(i * 0.55).toFixed(2)}s">${body}</p>`;
    }).join("");
    el.classList.toggle("question", !!isQuestion);
    el.classList.remove("revealed");
    el.scrollTop = 0;
    revealDone = reduced() || paras.length === 1;
    if (!revealDone) {
      setTimeout(() => { revealDone = true; }, paras.length * 550 + 400);
    }
  }

  function advance() {
    if (advanceLock) return;
    // il primo tocco mostra subito tutto il testo, il secondo va avanti
    if (!revealDone) {
      $("dialogue-text").classList.add("revealed");
      revealDone = true;
      return;
    }
    advanceLock = true;
    setTimeout(() => (advanceLock = false), 220);
    if (state.branch) state.branch.pos++;
    else state.scene++;
    showScene();
  }

  function choose(i) {
    const act = currentAct();
    const base = act.scenes[state.scene];
    const c = base.choices[i];
    applyEffect(c.effect);
    $("dialogue-choices").innerHTML = "";
    if (c.then && c.then.length) state.branch = { choice: i, pos: 0 };
    else state.scene++;
    showScene();
  }

  function applyEffect(effect) {
    if (!effect) return;
    const gained = [];
    for (const [k, v] of Object.entries(effect)) {
      if (state.stats[k] !== undefined) { state.stats[k] += v; gained.push(k); }
    }
    updateStats(gained);
  }

  function updateStats(pop = []) {
    const s = state.stats;
    for (const k of ["luce", "malinconia", "legame"]) {
      const el = $("stat-" + k);
      el.querySelector("b").textContent = Math.max(0, s[k]);
      el.setAttribute("aria-label", `${STAT_LABEL[k]}: ${s[k]}`);
      if (pop.includes(k)) { el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }
    }
  }

  function endOfAct() {
    const act = currentAct();
    if (state.phase === "coda") { finishCoda(); return; }
    if (act.minigame && state.mg[act.minigame] === undefined) {
      state.phase = "minigame";
      save();
      startMinigame();
      return;
    }
    nextAct();
  }

  function nextAct() {
    state.phase = "story";
    state.act++;
    state.scene = 0;
    state.branch = null;
    save();
    if (state.act >= ACTS.length) { veil("light", resolveEnding); return; }
    veil("dark", () => showIntro(ACTS[state.act]));
  }

  // ===================== MINIGIOCHI =====================
  function startMinigame() {
    const act = ACTS[state.act];
    const id = act.minigame;
    CabrioloScene.setProgress(act.scene.dawn[1]);
    $("minigame-title").textContent = CabrioloMinigames.title(id);
    $("minigame-instruction").textContent = CabrioloMinigames.instruction(id);
    $("minigame-result").hidden = true;
    showScreen("minigame-screen");
    // un attimo per leggere le istruzioni prima che parta
    setTimeout(() => {
      CabrioloMinigames.start(id, (score, success) => {
        state.mg[id] = score;
        const stat = MG_STAT[id];
        const res = $("minigame-result");
        if (success && stat) {
          state.stats[stat] += 1;
          res.textContent = `+1 ${STAT_LABEL[stat]}`;
          res.hidden = false;
          CabrioloScene.flash(0.18);
        }
        save();
        setTimeout(nextAct, success ? 900 : 100);
      });
    }, 350);
  }

  // ===================== FINALI =====================
  function resolveEnding() {
    const s = state.stats;
    const secret = story.endings.find((e) => e.secret);
    const others = story.endings.filter((e) => !e.secret).map((e) => e.id);
    let ending;
    if (secret && others.every((id) => endingsUnlocked.includes(id)) && s.legame >= 4) {
      ending = secret;
    } else {
      // il sentimento più forte; a parità vince la malinconia, poi il legame
      const order = ["malinconia", "legame", "luce"];
      let best = order[0];
      for (const k of order) if (s[k] > s[best]) best = k;
      ending = story.endings.find((e) => e.stat === best);
    }
    if (!endingsUnlocked.includes(ending.id)) {
      endingsUnlocked.push(ending.id);
      saveEndings();
    }
    state.phase = "ending";
    state.ending = ending.id;
    save();
    showEnding(ending);
  }

  function showEnding(ending) {
    document.body.className = `season-${ending.scene.season} weather-${ending.scene.weather} is-ending`;
    CabrioloScene.set(ending.scene);
    CabrioloScene.setProgress(ending.scene.dawn[1]);
    CabrioloAudio.setMood(ending.scene.season === "summer" ? "summer" : "autumn", { season: ending.scene.season, weather: ending.scene.weather, dawn: 0.9 });
    CabrioloAudio.playMotif();
    CabrioloScene.preload(story.coda.scene);
    $("ending-label").textContent = ending.label;
    $("ending-title").textContent = ending.name;
    const el = $("ending-text");
    el.innerHTML = ending.text.split(/\n\n/).map((p, i) => {
      const sep = p.trim() === "* * *";
      return `<p class="${sep ? "sep" : ""}" style="--d:${(0.4 + i * 0.35).toFixed(2)}s">${sep ? "• • •" : escapeHtml(p).replace(/\n/g, "<br>")}</p>`;
    }).join("");
    el.scrollTop = 0;
    showScreen("ending-screen");
    $("ending-scroll").scrollTop = 0;
  }

  function startCoda() {
    state.phase = "coda";
    state.scene = 0;
    state.branch = null;
    save();
    veil("dark", () => showIntro(story.coda, true));
  }

  function finishCoda() {
    CabrioloAudio.playMotif();
    CabrioloScene.flash(0.35);
    // la storia è finita: il prossimo «Continua» non ha più niente da riprendere
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* privato */ }
    state = fresh();
    $("end-count").textContent = `${endingsUnlocked.length} finali su ${story.endings.length}`;
    showScreen("end-screen");
  }

  // ===================== GALLERIA =====================
  function showGallery() {
    const grid = $("gallery-grid");
    grid.innerHTML = "";
    story.endings.forEach((ending) => {
      const unlocked = endingsUnlocked.includes(ending.id);
      const card = document.createElement("article");
      card.className = "gallery-card" + (unlocked ? "" : " locked");
      const hint = ending.secret
        ? "Vedi gli altri tre finali, poi torna sulla collina tenendo stretto il legame."
        : { luce: "Scegli spesso la luce.", legame: "Scegli spesso gli altri.", malinconia: "Lascia spazio al silenzio." }[ending.stat];
      card.innerHTML = `
        <h3 class="gallery-card-name">${unlocked ? escapeHtml(ending.name) : '<span class="lock-icon" aria-hidden="true">🔒</span> Ancora buio'}</h3>
        <p class="gallery-card-desc">${unlocked ? escapeHtml(ending.desc) : escapeHtml(hint)}</p>`;
      grid.appendChild(card);
    });
    showScreen("gallery-screen");
  }

  // ===================== IMPOSTAZIONI =====================
  function toggleAudio() {
    CabrioloAudio.start();
    CabrioloAudio.toggleMute();
    syncAudioButton();
  }

  function syncAudioButton() {
    const m = CabrioloAudio.isMuted();
    const b = $("audio-toggle");
    b.classList.toggle("muted", m);
    b.setAttribute("aria-pressed", String(!m));
    b.setAttribute("aria-label", m ? "Attiva la musica" : "Spegni la musica");
    b.title = m ? "Musica spenta" : "Musica accesa";
  }

  function toggleFx() {
    CabrioloScene.cycleFx();
    syncFxButton();
  }

  function syncFxButton() {
    const mode = CabrioloScene.fxMode;
    const b = $("fx-toggle");
    const text = { auto: "Effetti automatici", leggeri: "Effetti leggeri", fermi: "Immagini ferme" }[mode];
    b.setAttribute("aria-label", text + " — tocca per cambiare");
    b.title = text;
    b.dataset.mode = mode;
  }

  // ===================== SALVATAGGIO =====================
  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* privato */ }
  }

  function loadSave() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (d && typeof d.act === "number") {
        state = Object.assign(fresh(), d);
        state.stats = Object.assign({ luce: 0, malinconia: 0, legame: 0 }, d.stats);
        if (state.act >= ACTS.length && state.phase === "story") state.act = ACTS.length - 1;
      }
    } catch (e) { state = fresh(); }
  }

  function saveEndings() {
    try { localStorage.setItem(ENDINGS_KEY, JSON.stringify(endingsUnlocked)); } catch (e) { /* privato */ }
  }

  function loadEndings() {
    try {
      const d = JSON.parse(localStorage.getItem(ENDINGS_KEY));
      if (Array.isArray(d)) endingsUnlocked = d.filter((id) => story.endings.some((e) => e.id === id));
    } catch (e) { /* niente */ }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  // per i test automatici
  function debugState() { return JSON.parse(JSON.stringify({ state, endingsUnlocked, scene: CabrioloScene.state() })); }

  return { init, debugState };
})();

document.addEventListener("DOMContentLoaded", () => {
  CabrioloGame.init();
  window.__cabriolo = CabrioloGame;
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
});
