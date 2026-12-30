import { PARTY_INFO } from "./story.js";
import { t, L } from "./lang.js";
import AudioSys from "./audio.js";
import { haptic } from "./touch.js";

const $ = (id) => document.getElementById(id);

const BOSSES = {
  echo: {
    nameIt: "L'Eco del Guardiano", nameEn: "The Guardian's Echo",
    phase2It: "L'ECO SI DESTA", phase2En: "THE ECHO AWAKENS",
    hp: 210, staggerMax: 100, atk: [17, 23], accent: 0xc28ee8,
    mid: null, phase2Mul: 1.12, cloth: 0x3b2c58,
    moves: [
      { nameIt: "Fendente d'Eco", nameEn: "Echo Cleave", hits: 1, dur: 940, mul: 1.0, aoe: false },
      { nameIt: "Doppio Rintocco", nameEn: "Twin Toll", hits: 2, dur: 820, mul: 0.65, aoe: false },
      { nameIt: "Onda Spettrale", nameEn: "Spectral Wave", hits: 1, dur: 980, mul: 0.72, aoe: true }
    ]
  },
  dimenticata: {
    nameIt: "La Dimenticata", nameEn: "The Forgotten One",
    phase2It: "IL LAMENTO", phase2En: "THE LAMENT",
    hp: 280, staggerMax: 115, atk: [19, 25], accent: 0x7ce6e2,
    mid: { pct: 0.5, heal: 25 }, phase2Mul: 1.18, cloth: 0x224c5a,
    moves: [
      { nameIt: "Artiglio del Velo", nameEn: "Veil Talon", hits: 1, dur: 880, mul: 1.05, aoe: false },
      { nameIt: "Lacrime Spezzate", nameEn: "Shattered Tears", hits: 2, dur: 790, mul: 0.68, aoe: false },
      { nameIt: "Pianto di Nivea", nameEn: "Weeping of Nivea", hits: 1, dur: 940, mul: 0.78, aoe: true }
    ]
  },
  velma: {
    nameIt: "La Maestra del Chiaroscuro", nameEn: "The Chiaroscuro Master",
    phase2It: "LA TELA DEL GIUDIZIO", phase2En: "THE CANVAS OF JUDGMENT",
    hp: 340, staggerMax: 125, atk: [21, 28], accent: 0xdadff2,
    mid: { pct: 0.5, heal: 45 }, phase2Mul: 1.22, cloth: 0x2e3148,
    moves: [
      { nameIt: "Pennellata Cremisi", nameEn: "Crimson Brushstroke", hits: 1, dur: 860, mul: 1.1, aoe: false },
      { nameIt: "Dittico d'Ombra", nameEn: "Shadow Diptych", hits: 2, dur: 760, mul: 0.72, aoe: false },
      { nameIt: "Cancellazione Bianca", nameEn: "White Erasure", hits: 1, dur: 920, mul: 0.82, aoe: true },
      { nameIt: "Trittico del Giudizio", nameEn: "Triptych of Judgment", hits: 3, dur: 710, mul: 0.55, aoe: false, p2Only: true }
    ]
  },
  giudice: {
    nameIt: "Il Giudice di Bronzo", nameEn: "The Bronze Judge",
    phase2It: "IL VERSO DEL COLPEVOLE", phase2En: "THE GUILTY VERSE",
    hp: 365, staggerMax: 135, atk: [22, 29], accent: 0xe8d08e,
    mid: { pct: 0.5, heal: 35 }, phase2Mul: 1.22, cloth: 0x523f26,
    moves: [
      { nameIt: "Martello del Debito", nameEn: "Hammer of Debt", hits: 1, dur: 920, mul: 1.2, aoe: false },
      { nameIt: "Rintocco di Condanna", nameEn: "Toll of Verdict", hits: 2, dur: 800, mul: 0.74, aoe: false },
      { nameIt: "Campana Sismica", nameEn: "Seismic Bell", hits: 1, dur: 940, mul: 0.85, aoe: true },
      { nameIt: "Tre Colpi di Bronzo", nameEn: "Three Bronze Tolls", hits: 3, dur: 730, mul: 0.58, aoe: false, p2Only: true }
    ]
  },
  custode: {
    nameIt: "Il Custode del Rintocco", nameEn: "The Keeper of the Toll",
    phase2It: "L'ULTIMO GIUDIZIO", phase2En: "THE LAST JUDGMENT",
    hp: 450, staggerMax: 150, atk: [24, 32], accent: 0xf7d888,
    mid: { pct: 0.5, heal: 65 }, phase2Mul: 1.25, cloth: 0x221636,
    moves: [
      { nameIt: "Scettro dell'Oblio", nameEn: "Scepter of Oblivion", hits: 1, dur: 850, mul: 1.15, aoe: false },
      { nameIt: "Pendolo del Tempo", nameEn: "Pendulum of Time", hits: 2, dur: 750, mul: 0.76, aoe: false },
      { nameIt: "Neve Immobile", nameEn: "Still Snow", hits: 1, dur: 900, mul: 0.86, aoe: true },
      { nameIt: "L'Ultimo Rintocco", nameEn: "The Last Toll", hits: 3, dur: 700, mul: 0.62, aoe: false, p2Only: true }
    ]
  }
};

const SKILL_KEYS = {
  elia: [
    { id: "strike", icon: "⚔", nameKey: "lamaDelRicordo", descKey: "descStrike", cost: 0, kind: "damage", power: [18, 24], brk: 16, essGain: 8 },
    { id: "perduto", icon: "✦", nameKey: "rintoccoPerduto", descKey: "descPerduto", cost: 18, kind: "damage", power: [38, 46], brk: 34 }
  ],
  toma: [
    { id: "pugno", icon: "👊", nameKey: "pugnoDellaVigilanza", descKey: "descPugno", cost: 0, kind: "damage", power: [12, 17], brk: 22, essGain: 8 },
    { id: "shield", icon: "🛡", nameKey: "scudoDelGuardiano", descKey: "descShield", cost: 12, kind: "shield", dur: 2 },
    { id: "oblio", icon: "⛓", nameKey: "oblio", descKey: "descOblio", cost: 14, kind: "damage", power: [22, 29], brk: 26, debuff: 2 }
  ],
  iria: [
    { id: "nota", icon: "♪", nameKey: "notaTagliente", descKey: "descNota", cost: 0, kind: "damage", power: [11, 15], brk: 14, essGain: 12 },
    { id: "melody", icon: "💚", nameKey: "melodia", descKey: "descMelody", cost: 14, kind: "heal", power: [28, 36] },
    { id: "risonanza", icon: "☀", nameKey: "risonanza", descKey: "descRisonanza", cost: 14, kind: "buff", dur: 2 }
  ]
};

const BONUS_SKILL_KEYS = {
  renzo: { key: "toma", skill: { id: "vigilia", icon: "🔔", nameKey: "vegliaInfinita", descKey: "descVigilia", cost: 16, kind: "vigil", dur: 2 } },
  nino: { key: "iria", skill: { id: "ninna", icon: "✧", nameKey: "ninnaNanna", descKey: "descNinna", cost: 18, kind: "heal", power: [48, 58] } },
  argo: { key: "elia", skill: { id: "nome", icon: "◈", nameKey: "nomeScolpito", descKey: "descNome", cost: 16, kind: "damage", power: [34, 42], brk: 30 } },
  araldo: { key: "toma", skill: { id: "redenzione", icon: "🗝", nameKey: "redenzione", descKey: "descRedenzione", cost: 20, kind: "heal", power: [30, 38], all: true } },
  notturno: { key: "elia", skill: { id: "mezzanotte", icon: "☾", nameKey: "rintoccoDellaMezzanotte", descKey: "descMezzanotte", cost: 24, kind: "damage", power: [50, 60], brk: 38 } }
};

const PARTY_KEYS = ["elia", "toma", "iria"];
const GOLD_LO = 0.36, GOLD_HI = 0.64;
const GOOD_LO = 0.22, GOOD_HI = 0.78;

export function createCombat({ scene, enemyKey, onWin, onDefeat, onMidFight, bonus = {}, lang = "it" }) {
  const B = bonus || {};
  const cfg = BOSSES[enemyKey] || BOSSES.echo;
  const isEn = () => lang === "en";

  const essenceMax = 100
    + (B.adele ? 10 : 0)
    + (B.renzo ? 15 : 0)
    + (B.sibilla ? 10 : 0)
    + (B.shard_ess1 ? 15 : 0);

  const atkBonusMul = B.shard_atk1 ? 1.12 : 1.0;
  const parryCounterMul = B.shard_parry ? 1.25 : 1.0;

  const skills = {};
  for (const k of PARTY_KEYS) {
    skills[k] = SKILL_KEYS[k].map((sk) => ({ ...sk, name: t(sk.nameKey), desc: t(sk.descKey) }));
  }
  for (const b in BONUS_SKILL_KEYS) {
    if (B[b]) {
      const bs = BONUS_SKILL_KEYS[b];
      skills[bs.key].push({ ...bs.skill, name: t(bs.skill.nameKey), desc: t(bs.skill.descKey) });
    }
  }

  const enemy = {
    key: enemyKey,
    name: isEn() ? cfg.nameEn : cfg.nameIt,
    hp: cfg.hp,
    maxHp: cfg.hp,
    stagger: 0,
    staggerMax: cfg.staggerMax,
    broken: false,
    atk: cfg.atk,
    accent: cfg.accent,
    mid: cfg.mid ? { ...cfg.mid } : null,
    phase2Banner: isEn() ? cfg.phase2En : cfg.phase2It,
    phase2Mul: cfg.phase2Mul,
    moves: cfg.moves
  };

  const partyHpBonus = (B.cera ? 14 : 0) + (B.shard_hp1 ? 15 : 0) + (B.shard_hp2 ? 18 : 0);
  const party = {};
  for (const k of PARTY_KEYS) {
    const max = { elia: 125, toma: 160, iria: 115 }[k] + partyHpBonus;
    party[k] = { key: k, name: PARTY_INFO[k].name, maxHp: max, hp: max, acted: false };
  }

  const state = {
    phase: "player",
    selectedHero: "elia",
    essence: Math.min(essenceMax, 65),
    essenceMax,
    resonance: 25,
    resonanceMax: 100,
    shield: 0,
    atkUp: 0,
    enemyAtkDown: 0,
    parryStreak: 0,
    phase2Done: false,
    phase2: false,
    tutorialDone: false,
    round: 1
  };

  let parry = { t: 0, dur: 900, pressed: false, resolveFn: null, move: null, hitIdx: 0, totalHits: 1, chimePlayed: false };
  let midPaused = false;
  let paused = false;
  let midDone = false;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const roll = ([a, b]) => a + Math.floor(Math.random() * (b - a + 1));

  // Clear battle log on fresh fight
  const logBox = $("battle-log");
  if (logBox) logBox.innerHTML = "";

  spawnCharacters();
  renderAllHUD();
  scene.setBattleCamera("bossIntro", "enemy", 1.15);
  showBanner(enemy.name, 1600);
  setTimeout(() => {
    if (state.phase === "player") showBanner(L().yourTurn, 1200);
  }, 1300);

  const api = {
    state,
    enemy,
    party,
    update,
    onPrimary,
    onSkillHotkey,
    cycleHero,
    triggerUnison,
    setPaused,
    isDone: () => state.phase === "victory" || state.phase === "defeat"
  };

  return api;

  /* ---------- scene spawn ---------- */

  function spawnCharacters() {
    scene.clearCharacters();
    const partySpawn = [
      { key: "elia", x: -1.85, z: 1.95, cloth: 0x7e2a2e, accent: 0xd8b15a },
      { key: "toma", x: -0.65, z: 2.35, cloth: 0x2f3e68, accent: 0x7c9dd8 },
      { key: "iria", x: 1.55, z: 1.95, cloth: 0x255e43, accent: 0xe4b862 }
    ];
    for (const s of partySpawn) scene.addCharacter(s.key, { kind: "person", ...s });
    scene.addCharacter("enemy", {
      key: "enemy", enemyKey, x: 0, z: -2.4, cloth: cfg.cloth, accent: cfg.accent
    });
    selectNextAvailableHero();
    updateActiveTurnRing();
  }

  function selectNextAvailableHero() {
    const cur = party[state.selectedHero];
    if (cur && cur.hp > 0 && !cur.acted) return state.selectedHero;
    const next = PARTY_KEYS.find((k) => party[k].hp > 0 && !party[k].acted);
    state.selectedHero = next || PARTY_KEYS[0];
    return state.selectedHero;
  }

  function cycleHero() {
    if (state.phase !== "player" || paused) return;
    const avail = PARTY_KEYS.filter((k) => party[k].hp > 0 && !party[k].acted);
    if (avail.length <= 1) return;
    const idx = avail.indexOf(state.selectedHero);
    state.selectedHero = avail[(idx + 1) % avail.length];
    AudioSys.menuHover();
    updateActiveTurnRing();
    renderParty();
    renderActions();
  }

  function selectHero(key) {
    if (state.phase !== "player" || paused) return;
    if (party[key].hp <= 0 || party[key].acted) return;
    state.selectedHero = key;
    AudioSys.menuClick();
    updateActiveTurnRing();
    renderParty();
    renderActions();
  }

  function updateActiveTurnRing() {
    if (state.phase !== "player") {
      scene.setActiveTurn(null);
      return;
    }
    const hero = selectNextAvailableHero();
    scene.setActiveTurn(party[hero] && party[hero].hp > 0 && !party[hero].acted ? hero : null);
  }

  function floatAt(charKey, text, cls = "dmg") {
    const pos = scene.getPos(charKey);
    pos.y += charKey === "enemy" ? 2.2 : 1.9;
    const pt = scene.projectToScreen(pos);
    const el = document.createElement("div");
    el.className = `float-num ${cls}`;
    el.textContent = text;
    el.style.left = `${pt.x}px`;
    el.style.top = `${pt.y}px`;
    $("game-screen").appendChild(el);
    setTimeout(() => el.remove(), 1000);
  }

  function flashScreenVignette(cls) {
    const gs = $("game-screen");
    gs.classList.remove("flash-hit", "flash-gold");
    void gs.offsetWidth;
    gs.classList.add(cls);
    setTimeout(() => gs.classList.remove(cls), 360);
  }

  /* ---------- HUD rendering ---------- */

  function renderAllHUD() {
    renderParty();
    renderEnemy();
    renderEssence();
    renderResonance();
    renderStatusBadges();
    renderActions();
  }

  function renderParty() {
    const wrap = $("party-bars");
    wrap.innerHTML = "";
    for (const k of PARTY_KEYS) {
      const p = party[k];
      const info = PARTY_INFO[k];
      const isSelected = state.phase === "player" && state.selectedHero === k && !p.acted && p.hp > 0;
      const row = document.createElement("div");
      row.className = `party-row${isSelected ? " active-hero" : ""}${p.acted ? " acted" : ""}${p.hp <= 0 ? " fallen" : ""}`;
      row.onclick = () => selectHero(k);

      const crest = document.createElement("div");
      crest.className = "party-crest";
      crest.style.borderColor = info.color;
      crest.style.color = info.color;
      crest.textContent = info.emblem;

      const body = document.createElement("div");
      body.className = "party-info";
      const top = document.createElement("div");
      top.className = "party-top";
      top.innerHTML = `<span class="party-name">${p.name}</span><span class="party-hp-txt">${p.hp}/${p.maxHp}</span>`;

      const track = document.createElement("div");
      track.className = "bar-track";
      const fill = document.createElement("div");
      fill.className = "bar-fill hp-fill";
      fill.id = `hp-${k}`;
      fill.style.width = pct(p.hp, p.maxHp);
      track.appendChild(fill);

      body.appendChild(top);
      body.appendChild(track);
      row.appendChild(crest);
      row.appendChild(body);
      wrap.appendChild(row);
    }
  }

  function renderEnemy() {
    $("enemy-name").textContent = enemy.name;
    $("enemy-hp").style.width = pct(enemy.hp, enemy.maxHp);
    const meta = $("enemy-meta");
    if (meta) meta.textContent = `${Math.max(0, enemy.hp)} / ${enemy.maxHp}`;
    const stagFill = $("enemy-stagger");
    if (stagFill) {
      stagFill.style.width = pct(enemy.stagger, enemy.staggerMax);
      stagFill.classList.toggle("broken", enemy.broken);
    }
    const stagLbl = $("stagger-label");
    if (stagLbl) stagLbl.textContent = enemy.broken ? L().staggerBroken : `${L().staggerLabel} ${Math.round((enemy.stagger / enemy.staggerMax) * 100)}%`;
  }

  function renderEssence() {
    $("essence-hp").style.width = pct(state.essence, state.essenceMax);
    const num = $("essence-num");
    if (num) num.textContent = `${state.essence}/${state.essenceMax}`;
  }

  function renderResonance() {
    const fill = $("resonance-fill");
    if (fill) {
      fill.style.width = pct(state.resonance, state.resonanceMax);
      fill.classList.toggle("ready", state.resonance >= state.resonanceMax);
    }
    const num = $("resonance-num");
    if (num) num.textContent = `${Math.floor(state.resonance)}%`;
  }

  function renderStatusBadges() {
    const el = $("status-badges");
    if (!el) return;
    const items = [];
    if (state.shield > 0) items.push(`<span class="s-badge blue">${L().badgeShield} (${state.shield})</span>`);
    if (state.atkUp > 0) items.push(`<span class="s-badge gold">${L().badgeAtkUp} (${state.atkUp})</span>`);
    if (state.enemyAtkDown > 0) items.push(`<span class="s-badge green">${L().badgeWeak} (${state.enemyAtkDown})</span>`);
    if (enemy.broken) items.push(`<span class="s-badge gold pulse">${L().badgeBroken}</span>`);
    if (state.phase2) items.push(`<span class="s-badge red">${L().badgePhase2}</span>`);
    if (state.parryStreak >= 2) items.push(`<span class="s-badge gold">✦ ${L().streakLabel} x${state.parryStreak}</span>`);
    el.innerHTML = items.join("");
  }

  function pct(v, m) {
    return Math.max(0, Math.min(100, (v / m) * 100)) + "%";
  }

  function renderActions() {
    const grid = $("action-grid");
    const hdr = $("active-hero-bar");
    grid.innerHTML = "";
    if (state.phase !== "player") {
      if (hdr) hdr.style.display = "none";
      return;
    }

    const k = selectNextAvailableHero();
    const p = party[k];
    if (!p || p.hp <= 0 || p.acted) {
      if (hdr) hdr.style.display = "none";
      return;
    }

    const info = PARTY_INFO[k];
    if (hdr) {
      hdr.style.display = "flex";
      const remaining = PARTY_KEYS.filter((pk) => party[pk].hp > 0 && !party[pk].acted).length;
      hdr.innerHTML = `
        <span class="ah-crest" style="color:${info.color};border-color:${info.color}">${info.emblem}</span>
        <span class="ah-name" style="color:${info.color}">${p.name}</span>
        <span class="ah-role">${isEn() ? info.roleEn : info.role}</span>
        ${remaining > 1 ? `<button class="ah-switch" id="switch-hero-btn">⇄ Tab</button>` : ""}
      `;
      const sw = document.getElementById("switch-hero-btn");
      if (sw) sw.onclick = () => cycleHero();
    }

    const heroSkills = skills[k];
    heroSkills.forEach((skill, idx) => {
      const btn = document.createElement("button");
      btn.className = "action-btn";
      btn.disabled = state.essence < skill.cost;
      btn.innerHTML = `
        <div class="ab-top">
          <span class="ab-title"><span class="ab-icon">${skill.icon || "✦"}</span> ${skill.name}</span>
          <span class="ab-key">${idx + 1}</span>
        </div>
        <div class="ab-desc">${skill.desc || ""}</div>
        <div class="ab-cost ${skill.cost === 0 ? "free" : ""}">${skill.cost > 0 ? `${L().essenz} ${skill.cost}` : L().grat}</div>
      `;
      btn.addEventListener("click", () => runAction(k, skill));
      grid.appendChild(btn);
    });

    // Unison Ultimate Button when Resonance is 100%
    if (state.resonance >= state.resonanceMax) {
      const uBtn = document.createElement("button");
      uBtn.className = "action-btn unison-btn";
      uBtn.innerHTML = `
        <div class="ab-top">
          <span class="ab-title">✦ ${L().unisonName}</span>
          <span class="ab-key">R</span>
        </div>
        <div class="ab-desc">${L().unisonDesc}</div>
        <div class="ab-cost free">100% ${L().resonance}</div>
      `;
      uBtn.addEventListener("click", () => triggerUnison());
      grid.appendChild(uBtn);
    }
  }

  function onSkillHotkey(numIndex) {
    if (state.phase !== "player" || paused) return;
    const k = selectNextAvailableHero();
    const list = skills[k] || [];
    const sk = list[numIndex];
    if (sk && state.essence >= sk.cost) runAction(k, sk);
  }

  function log(msg, cls = "") {
    const box = $("battle-log");
    const line = document.createElement("div");
    line.className = "log-line " + cls;
    line.textContent = msg;
    box.appendChild(line);
    while (box.children.length > 7) box.removeChild(box.firstChild);
  }

  function showBanner(msg, ms = 1400) {
    const b = $("phase-banner");
    b.textContent = msg;
    b.classList.add("show");
    clearTimeout(b._t);
    b._t = setTimeout(() => b.classList.remove("show"), ms);
  }

  function addResonance(amt) {
    state.resonance = Math.min(state.resonanceMax, state.resonance + amt);
    renderResonance();
  }

  function addStagger(amt) {
    if (enemy.broken) return;
    enemy.stagger = Math.min(enemy.staggerMax, enemy.stagger + amt);
    if (enemy.stagger >= enemy.staggerMax) {
      enemy.broken = true;
      AudioSys.staggerBreak();
      scene.hitStop(85);
      scene.shake(0.28, 360);
      scene.burst(scene.getPos("enemy"), 0xf6da8a, true);
      flashScreenVignette("flash-gold");
      showBanner(L().staggerBroken, 1800);
      floatAt("enemy", L().staggerBroken, "crit");
      log(L().staggerLog, "strong");
    }
    renderEnemy();
    renderStatusBadges();
  }

  /* ---------- player actions ---------- */

  async function runAction(key, skill) {
    if (state.phase !== "player" || paused) return;
    const p = party[key];
    if (p.hp <= 0 || p.acted || state.essence < skill.cost) return;

    state.phase = "animating";
    p.acted = true;
    state.essence = Math.min(state.essenceMax, state.essence - skill.cost + (skill.essGain || 0));
    AudioSys.menuClick();
    renderAllHUD();

    if (skill.kind === "damage") {
      const raw = roll(skill.power);
      let mul = atkBonusMul;
      if (state.atkUp > 0) mul *= 1.35;
      if (enemy.broken) mul *= 1.5;
      const dmg = Math.round(raw * mul);
      if (skill.debuff) {
        state.enemyAtkDown = Math.max(state.enemyAtkDown, skill.debuff);
      }
      scene.setActiveTurn(key);
      scene.setBattleCamera("partyAttack", key, 0.85);
      AudioSys.slash();
      await scene.play(key, "attack", 480);
      AudioSys.hit();
      haptic(18);
      applyEnemyDamage(dmg, true);
      scene.slashArc(scene.getPos("enemy"), key === "elia" ? 0xf6da8a : (key === "toma" ? 0x82b4f8 : 0x7ee0a8), key === "elia" ? 0.5 : -0.4);
      scene.burst(scene.getPos("enemy"), enemy.accent, dmg >= 42);
      scene.shake(dmg >= 42 ? 0.2 : 0.13, 240);
      if (dmg >= 42 || enemy.broken) scene.hitStop(55);
      floatAt("enemy", `-${dmg}`, (state.atkUp > 0 || enemy.broken) ? "crit" : "dmg");
      log(`${p.name} · ${skill.name}: ${dmg} ${L().danni}`, "strong");
      addStagger(skill.brk || 15);
      addResonance(10);
    } else if (skill.kind === "heal") {
      scene.setActiveTurn(key);
      scene.setBattleCamera("partyCast", key, 0.8);
      AudioSys.heal();
      await scene.play(key, "cast", 460);
      const amt = roll(skill.power);
      if (skill.all) {
        for (const k of PARTY_KEYS) {
          const target = party[k];
          if (target.hp <= 0) continue;
          target.hp = Math.min(target.maxHp, target.hp + amt);
          scene.healGlow(k);
          floatAt(k, `+${amt}`, "heal");
        }
        scene.burst(scene.getPos(key), 0x6fb98b);
        log(`${p.name} ${L().redime}: ${L().tuttoIlParty} ${amt} ${L().PV}`, "good");
      } else {
        const target = lowestHp();
        const wasDead = party[target].hp <= 0;
        party[target].hp = Math.min(party[target].maxHp, party[target].hp + amt);
        if (wasDead) scene.resetPose(target);
        scene.healGlow(target);
        scene.burst(scene.getPos(target), 0x6fb98b);
        floatAt(target, `+${amt}`, "heal");
        log(`${p.name} ${L().suona}: ${party[target].name} ${L().recupera} ${amt} ${L().PV}`, "good");
      }
      addResonance(12);
    } else if (skill.kind === "shield") {
      scene.setActiveTurn(key);
      scene.setBattleCamera("partyCast", key, 0.75);
      AudioSys.shield();
      await scene.play(key, "cast", 460);
      state.shield = Math.max(state.shield, skill.dur);
      scene.burst(scene.getPos(key), 0x6d8fd1);
      floatAt(key, L().badgeShield, "buff");
      log(`${p.name} ${L().alzaLoScudo}`, "good");
      addResonance(10);
    } else if (skill.kind === "buff") {
      scene.setActiveTurn(key);
      scene.setBattleCamera("partyCast", key, 0.75);
      AudioSys.buff();
      await scene.play(key, "cast", 460);
      state.atkUp = Math.max(state.atkUp, skill.dur);
      scene.burst(scene.getPos(key), 0xf2d389);
      floatAt(key, L().badgeAtkUp, "buff");
      log(`${p.name} ${L().destaLaRisonanza}`, "good");
      addResonance(12);
    } else if (skill.kind === "vigil") {
      scene.setActiveTurn(key);
      scene.setBattleCamera("partyCast", key, 0.8);
      AudioSys.buff();
      await scene.play(key, "cast", 460);
      state.shield = Math.max(state.shield, 2);
      state.atkUp = Math.max(state.atkUp, skill.dur);
      scene.burst(scene.getPos(key), 0xf2d389);
      floatAt(key, `${L().badgeShield} + ${L().badgeAtkUp}`, "buff");
      log(`${p.name} · ${skill.name}: ${L().badgeShield} + ${L().badgeAtkUp}`, "good");
      addResonance(14);
    }

    renderAllHUD();
    await sleep(300);

    if (isVictory()) { await handleVictory(); return; }
    if (isDefeat()) { await handleDefeat(); return; }

    if (state.phase2Done && !midPaused) { await maybeMid(); }
    if (!paused && !isVictory() && !isDefeat()) nextStep();
  }

  async function triggerUnison() {
    if (state.phase !== "player" || paused || state.resonance < state.resonanceMax) return;
    state.phase = "animating";
    state.resonance = 0;
    const k = selectNextAvailableHero();
    if (party[k]) party[k].acted = true;
    renderAllHUD();

    showBanner(`✦ ${L().unisonName.toUpperCase()} ✦`, 1900);
    AudioSys.unison();
    scene.setBattleCamera("unison", "enemy", 2.1);
    document.body.classList.add("cinematic");

    const alive = PARTY_KEYS.filter((pk) => party[pk].hp > 0);
    let totalDmg = 0;
    for (let i = 0; i < alive.length; i++) {
      const pk = alive[i];
      const hitDmg = Math.round((26 + Math.floor(Math.random() * 10)) * atkBonusMul * (enemy.broken ? 1.5 : 1.0));
      totalDmg += hitDmg;
      AudioSys.slash();
      await scene.play(pk, "attack", 340);
      AudioSys.hit();
      applyEnemyDamage(hitDmg, true);
      scene.slashArc(scene.getPos("enemy"), 0xf6da8a, (i - 1) * 0.7, 1.45);
      scene.burst(scene.getPos("enemy"), 0xf6da8a, i === alive.length - 1);
      scene.shake(0.24, 260);
      floatAt("enemy", `-${hitDmg}`, "crit");
    }

    scene.hitStop(85);
    flashScreenVignette("flash-gold");
    addStagger(48);

    // Party harmonic heal
    for (const pk of alive) {
      party[pk].hp = Math.min(party[pk].maxHp, party[pk].hp + 25);
      scene.healGlow(pk);
      floatAt(pk, "+25", "heal");
    }
    log(`✦ ${L().unisonName}: ${totalDmg} ${L().danni} + 25 ${L().PV}!`, "strong");
    document.body.classList.remove("cinematic");
    renderAllHUD();

    await sleep(480);
    if (isVictory()) { await handleVictory(); return; }
    if (state.phase2Done && !midPaused) { await maybeMid(); }
    if (!paused && !isVictory() && !isDefeat()) nextStep();
  }

  function lowestHp() {
    return PARTY_KEYS.reduce((best, k) => (party[k].hp < party[best].hp ? k : best), PARTY_KEYS[0]);
  }

  function applyEnemyDamage(dmg, fromPlayer) {
    enemy.hp = Math.max(0, enemy.hp - dmg);
    if (fromPlayer) scene.flash("enemy");
    renderEnemy();
    if (enemy.mid && !state.phase2Done && enemy.hp > 0 && enemy.hp <= enemy.maxHp * enemy.mid.pct) {
      state.phase2Done = true;
      state.phase2 = true;
    }
  }

  function nextStep() {
    if (state.phase === "victory" || state.phase === "defeat") return;
    const allActed = PARTY_KEYS.every((k) => party[k].acted || party[k].hp <= 0);
    if (allActed) {
      scene.setActiveTurn(null);
      beginEnemyTurn();
    } else {
      state.phase = "player";
      selectNextAvailableHero();
      updateActiveTurnRing();
      renderAllHUD();
    }
  }

  /* ---------- enemy turn & multi-hit parry ---------- */

  function pickEnemyMove() {
    const pool = enemy.moves.filter((m) => !m.p2Only || state.phase2);
    if (state.round === 1) return pool[0];
    return pool[Math.floor(Math.random() * pool.length)];
  }

  async function beginEnemyTurn() {
    state.round++;
    state.essence = Math.min(state.essenceMax, state.essence + 8);
    for (const k of PARTY_KEYS) party[k].acted = false;
    state.shield = Math.max(0, state.shield - 1);
    state.atkUp = Math.max(0, state.atkUp - 1);
    state.enemyAtkDown = Math.max(0, state.enemyAtkDown - 1);
    renderAllHUD();

    // If boss is STAGGERED, skip its turn!
    if (enemy.broken) {
      showBanner(`${enemy.name} · ${L().badgeBroken}`, 1400);
      await sleep(1100);
      enemy.broken = false;
      enemy.stagger = 0;
      log(`${enemy.name} ${L().staggerRecover}`, "strong");
      if (!paused && !isVictory() && !isDefeat()) {
        state.phase = "player";
        selectNextAvailableHero();
        updateActiveTurnRing();
        showBanner(L().yourTurn, 1100);
        renderAllHUD();
      }
      return;
    }

    if (!state.tutorialDone) {
      const isTouch = ("ontouchstart" in window) || navigator.maxTouchPoints > 0;
      const tut = isTouch ? L().tutorialTouch : L().tutorial;
      for (const line of tut) log(line, "strong");
      state.tutorialDone = true;
    }

    const move = pickEnemyMove();
    const moveName = isEn() ? move.nameEn : move.nameIt;
    showBanner(state.phase2 ? `${enemy.phase2Banner} · ${moveName}` : moveName, 1400);
    AudioSys.telegraph();
    scene.setActiveTurn("enemy");
    scene.setBattleCamera("enemyWindup", "enemy", 1.2);
    await sleep(680);
    if (paused) return;

    // Execute 1..N rhythmic parry strikes
    for (let hitIdx = 0; hitIdx < move.hits; hitIdx++) {
      if (paused || isVictory() || isDefeat()) break;
      const result = await runSingleParryWindow(move, hitIdx);
      await resolveParryHit(move, hitIdx, result);
      if (isVictory() || isDefeat()) break;
      if (hitIdx < move.hits - 1) await sleep(260);
    }

    scene.setBossTelegraph(0);
    if (isVictory()) { await handleVictory(); return; }
    if (isDefeat()) { await handleDefeat(); return; }

    await sleep(420);
    if (!paused && !midPaused) {
      if (state.phase2Done) await maybeMid();
      if (!paused && !isVictory() && !isDefeat()) {
        showBanner(L().yourTurn, 1100);
        state.phase = "player";
        selectNextAvailableHero();
        updateActiveTurnRing();
        renderAllHUD();
      }
    }
  }

  function runSingleParryWindow(move, hitIdx) {
    return new Promise((resolve) => {
      state.phase = "enemyParry";
      parry = {
        t: 0,
        dur: move.dur,
        pressed: false,
        resolveFn: resolve,
        move,
        hitIdx,
        totalHits: move.hits,
        chimePlayed: false
      };
      const moveName = isEn() ? move.nameEn : move.nameIt;
      const counterStr = move.hits > 1 ? ` (${hitIdx + 1}/${move.hits})` : "";
      $("parry-move-name").textContent = `${moveName}${counterStr}${move.aoe ? " · AOE" : ""}`;
      showParry(true);
      scene.play("enemy", "attack", move.dur);
    });
  }

  function onPrimary() {
    if (paused) return;
    if (state.phase === "enemyParry" && !parry.pressed && parry.resolveFn) {
      const pr = parry.t / parry.dur;
      parry.pressed = true;
      showParry(false);
      scene.setBossTelegraph(0);
      let grade = "miss";
      if (pr >= GOLD_LO && pr <= GOLD_HI) grade = "perfect";
      else if (pr >= GOOD_LO && pr <= GOOD_HI) grade = "good";
      const fn = parry.resolveFn;
      parry.resolveFn = null;
      fn(grade);
    }
  }

  async function resolveParryHit(move, hitIdx, grade) {
    state.phase = "enemyResolve";
    const raw = roll(enemy.atk) * move.mul * (state.phase2 ? (enemy.phase2Mul || 1.2) : 1);
    const alive = PARTY_KEYS.filter((k) => party[k].hp > 0);
    const targets = move.aoe ? alive : [alive[Math.floor(Math.random() * alive.length)] || "elia"];

    if (grade === "perfect") {
      state.parryStreak++;
      const streakBoost = 1 + Math.min(state.parryStreak - 1, 4) * 0.15;
      AudioSys.parryPerfect();
      haptic(30);
      scene.setBattleCamera("parryCounter", "elia", 0.75);
      scene.play("elia", "parry", 380);
      scene.slashArc(scene.getPos("enemy"), 0xf6da8a, 0.25, 1.35);
      scene.burst(scene.getPos("enemy"), 0xf6da8a, true);
      scene.flash("enemy");
      scene.hitStop(70);
      scene.shake(0.24, 300);
      flashScreenVignette("flash-gold");

      const counter = Math.round(raw * 0.65 * parryCounterMul * streakBoost);
      applyEnemyDamage(counter, true);
      state.essence = Math.min(state.essenceMax, state.essence + 14);
      addResonance(22);
      addStagger(34);

      const badge = state.parryStreak >= 2 ? `PARATA x${state.parryStreak}! -${counter}` : `PARATA! -${counter}`;
      floatAt("enemy", badge, "crit");
      log(move.aoe ? L().parataAoEPerfetta : L().parataPerfetta, "good");
      if (counter > 0) log(`${L().contrattacco}: ${counter} ${L().danni}.`, "strong");
      renderAllHUD();
      return;
    }

    let dmg = Math.round(raw);
    if (state.shield > 0) {
      dmg = Math.round(dmg * 0.3);
      if (hitIdx === move.hits - 1) state.shield = Math.max(0, state.shield - 1);
      log(L().assorbeIlColpo, "good");
    }
    if (state.enemyAtkDown > 0) {
      dmg = Math.round(dmg * 0.7);
      if (hitIdx === 0) log(L().oblioIndebolisce, "good");
    }

    if (grade === "good") {
      dmg = Math.max(1, Math.round(dmg * 0.35));
      AudioSys.parry();
      haptic(15);
      scene.play(targets[0], "parry", 300);
      scene.burst(scene.getPos(targets[0]), 0xb7c9f2);
      scene.shake(0.10, 180);
      state.essence = Math.min(state.essenceMax, state.essence + 5);
      addResonance(8);
      addStagger(12);
      log(`${L().parataImperfetta} ${dmg} ${L().danni}.`, "strong");
    } else {
      state.parryStreak = 0;
      AudioSys.playerHit();
      haptic(35);
      scene.shake(0.20, 260);
      flashScreenVignette("flash-hit");
      addResonance(8);
      if (move.aoe) {
        log(`${enemy.name} · ${isEn() ? move.nameEn : move.nameIt}: -${dmg} ${L().PV} (AOE)`, "danger");
      } else {
        log(`${party[targets[0]].name} ${L().colpisce} -${dmg} ${L().danni}.`, "danger");
      }
    }

    for (const tk of targets) {
      floatAt(tk, `-${dmg}`, grade === "good" ? "dmg" : "hit");
      damageParty(tk, dmg);
    }
    renderAllHUD();
  }

  function damageParty(target, dmg) {
    const p = party[target];
    p.hp = Math.max(0, p.hp - dmg);
    if (p.hp <= 0) scene.ko(target);
    else scene.flash(target);
  }

  function isVictory() { return enemy.hp <= 0; }
  function isDefeat() { return PARTY_KEYS.every((k) => party[k].hp <= 0); }

  async function maybeMid() {
    if (midPaused || !state.phase2Done || midDone) return;
    midPaused = true;
    paused = true;
    state.phase = "mid";
    AudioSys.bellToll(146);
    await onMidFight();
    midPaused = false;
    paused = false;
    midDone = true;
    if (enemy.mid && enemy.mid.heal) {
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + enemy.mid.heal);
      scene.burst(scene.getPos("enemy"), enemy.accent, true);
      log(`${enemy.name} ${L().enemyRecovers}`, "strong");
    }
    state.phase2 = true;
    renderAllHUD();
  }

  /* ---------- frame update ---------- */

  function update(dt) {
    if (paused) return;
    if (state.phase === "enemyParry" && !parry.pressed) {
      parry.t += dt * 1000;
      const pr = parry.t / parry.dur;
      scene.setBossTelegraph(pr);
      if (!parry.chimePlayed && pr >= GOLD_LO - 0.06) {
        parry.chimePlayed = true;
        AudioSys.parryCue();
      }
      drawParry(pr);
      if (parry.t >= parry.dur) {
        parry.pressed = true;
        showParry(false);
        scene.setBossTelegraph(0);
        const fn = parry.resolveFn;
        parry.resolveFn = null;
        if (fn) fn("miss");
      }
    }
  }

  /* ---------- parry UI ---------- */

  function showParry(on) {
    $("parry-overlay").classList.toggle("active", on);
    if (!on) {
      const ctx = $("parry-canvas").getContext("2d");
      ctx.clearRect(0, 0, 240, 240);
      $("parry-prompt").classList.remove("gold");
    }
  }

  function drawParry(pr) {
    const cv = $("parry-canvas");
    const ctx = cv.getContext("2d");
    const cx = 120, cy = 120, r = 92;
    ctx.clearRect(0, 0, 240, 240);

    // Subtle dark backing disc
    ctx.fillStyle = "rgba(10,12,22,0.45)";
    ctx.beginPath();
    ctx.arc(cx, cy, r + 14, 0, Math.PI * 2);
    ctx.fill();

    // Base track
    ctx.lineWidth = 8;
    ctx.strokeStyle = "rgba(232,228,216,0.14)";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // Good guard arc (soft blue-white)
    ctx.strokeStyle = "rgba(155,190,240,0.32)";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2 + Math.PI * 2 * GOOD_LO, -Math.PI / 2 + Math.PI * 2 * GOOD_HI);
    ctx.stroke();

    // Perfect golden arc + glow
    ctx.strokeStyle = "rgba(246,218,138,0.28)";
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2 + Math.PI * 2 * GOLD_LO, -Math.PI / 2 + Math.PI * 2 * GOLD_HI);
    ctx.stroke();

    ctx.strokeStyle = "#f6da8a";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2 + Math.PI * 2 * GOLD_LO, -Math.PI / 2 + Math.PI * 2 * GOLD_HI);
    ctx.stroke();

    // Shrinking impact timing ring (Expedition 33 feel!)
    const inGold = pr >= GOLD_LO && pr <= GOLD_HI;
    const shrinkR = Math.max(18, r * (1.38 - pr * 0.78));
    ctx.strokeStyle = inGold ? "rgba(255,232,148,0.95)" : "rgba(220,90,76,0.75)";
    ctx.lineWidth = inGold ? 5 : 3;
    ctx.beginPath();
    ctx.arc(cx, cy, shrinkR, 0, Math.PI * 2);
    ctx.stroke();

    // Sweeping cursor needle
    const ang = -Math.PI / 2 + Math.PI * 2 * Math.max(0.01, Math.min(pr, 1));
    ctx.strokeStyle = inGold ? "#fff4c2" : "#e05246";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, ang);
    ctx.stroke();

    // Bright tip dot
    const tx = cx + Math.cos(ang) * r;
    const ty = cy + Math.sin(ang) * r;
    ctx.fillStyle = inGold ? "#ffffff" : "#ff8678";
    ctx.beginPath();
    ctx.arc(tx, ty, inGold ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();

    $("parry-prompt").classList.toggle("gold", inGold);
  }

  function setPaused(v) { paused = v; }

  async function handleVictory() {
    state.phase = "victory";
    scene.setActiveTurn(null);
    scene.setBossTelegraph(0);
    log(L().enemyDefeated, "strong");
    scene.ko("enemy");
    scene.burst(scene.getPos("enemy"), 0xf6da8a, true);
    await sleep(950);
    onWin();
  }

  async function handleDefeat() {
    state.phase = "defeat";
    scene.setActiveTurn(null);
    scene.setBossTelegraph(0);
    log(L().partyFallen, "danger");
    await sleep(750);
    onDefeat();
  }
}
