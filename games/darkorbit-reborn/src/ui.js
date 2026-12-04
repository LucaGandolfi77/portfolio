/**
 * DarkOrbit Reborn — UI, Input, Minimap, Modals & Main Loop
 */
import {
  AMMO, BOOSTERS, DRONE_DEF, ENGINES, EXTENSIONS, FACTIONS,
  KITS, LASERS, MAPS, ORES, QUESTS, RECIPES, ROCKETS,
  SHIELDS, SHIPS, SKYLAB, UPGRADE_COSTS, WORLD, rankForHonor,
} from './data.js';
import { GameEngine, SAVE_KEY } from './engine.js';
import { getLang, setLang, t } from './i18n.js';
import { SpaceRenderer } from './renderer.js';
import { audio } from './audio.js';
import { runSelfTests } from './test.js';

const LANG_KEY = 'darkorbit_reborn_lang_v1';

const el = (id) => document.getElementById(id);

const engine = new GameEngine();
const renderer = new SpaceRenderer(el('glCanvas'), el('overlayCanvas'));

let chosenFaction = 'mmo';
let activeTab = 'hangar';
let paused = false;
let running = false;
let lastSave = 0;

const keys = new Set();
const joyVec = { x: 0, y: 0, active: false };
let boostHeld = false;

function applyI18n() {
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  el('btnLang').textContent = getLang().toUpperCase();
  if (!el('commandModal').classList.contains('hidden')) {
    renderModalTab();
  }
}

function toggleLang() {
  const next = getLang() === 'en' ? 'it' : 'en';
  setLang(next);
  try { localStorage.setItem(LANG_KEY, next); } catch {}
  applyI18n();
}

function initStartScreen() {
  try {
    const savedLang = localStorage.getItem(LANG_KEY);
    if (savedLang) setLang(savedLang);
  } catch {}
  applyI18n();

  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      el('resumeBox').classList.remove('hidden');
      el('resumeSummary').textContent = `${parsed.callsign} · ${parsed.faction?.toUpperCase()} · LVL ${parsed.level || 1} · ${(parsed.shipId || 'phoenix').toUpperCase()}`;
    }
  } catch {}

  el('factionGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('.faction-btn');
    if (!btn) return;
    chosenFaction = btn.dataset.faction;
    document.querySelectorAll('.faction-btn').forEach((b) => b.classList.toggle('active', b === btn));
  });

  el('btnStartLang').onclick = toggleLang;

  el('btnLaunch').onclick = () => {
    const name = el('inputCallsign').value.trim() || 'VegaPilot';
    engine.createPilot(name, chosenFaction);
    saveNow();
    enterGame();
  };

  el('btnResume').onclick = () => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) engine.loadSerialized(raw);
      else engine.createPilot('VegaPilot', chosenFaction);
    } catch {
      engine.createPilot('VegaPilot', chosenFaction);
    }
    enterGame();
  };
}

function enterGame() {
  el('startScreen').classList.add('hidden');
  el('hud').classList.remove('hidden');
  buildAmmoBar();
  running = true;
}

function saveNow() {
  try {
    const json = engine.serialize();
    if (json) localStorage.setItem(SAVE_KEY, json);
  } catch {}
}

function buildAmmoBar() {
  const bar = el('ammoBar');
  bar.innerHTML = '';
  AMMO.forEach((a, idx) => {
    const btn = document.createElement('button');
    btn.className = 'ammo-btn';
    btn.dataset.ammo = a.id;
    btn.innerHTML = `<span style="color:${a.color}">${a.name}</span><small id="ammo_${a.id}">0</small>`;
    btn.title = `[${idx + 1}] ${a.name} (${a.mult}x)`;
    btn.onclick = () => engine.selectAmmo(a.id);
    bar.appendChild(btn);
  });
}

function updateHUD() {
  const s = engine.state;
  if (!s) return;
  const st = engine.getComputedStats();
  const p = s.player;
  const m = MAPS[s.mapId];

  el('hudLevel').textContent = `${t('level')} ${s.level}`;
  el('hudPilot').textContent = s.callsign;
  const rk = rankForHonor(s.honor);
  el('hudRank').textContent = getLang() === 'it' ? rk.it : rk.en;

  el('barHp').style.width = `${Math.max(0, Math.min(100, (p.hp / Math.max(1, st.maxHp)) * 100))}%`;
  el('valHp').textContent = Math.round(p.hp);
  el('barShd').style.width = `${Math.max(0, Math.min(100, (p.shield / Math.max(1, st.maxShield)) * 100))}%`;
  el('valShd').textContent = Math.round(p.shield);
  el('barEng').style.width = `${Math.max(0, Math.min(100, (p.energy / p.maxEnergy) * 100))}%`;
  el('valEng').textContent = Math.round(p.energy);

  el('valCredits').textContent = s.credits.toLocaleString();
  el('valUridium').textContent = s.uridium.toLocaleString();
  el('valCargo').textContent = `${st.cargoUsed}/${st.cargoCap}`;
  el('hudMapName').textContent = m.name;

  el('btnCfg').textContent = `${t('config')} ${s.activeConfig}`;
  el('btnAuto').classList.toggle('active', s.autopilot);
  el('btnFire').classList.toggle('active', s.autoFire);

  AMMO.forEach((a) => {
    const cnt = el(`ammo_${a.id}`);
    if (cnt) cnt.textContent = s.ammo[a.id] || 0;
  });
  document.querySelectorAll('.ammo-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.ammo === s.ammoId);
  });

  el('valRockets').textContent = s.rockets[s.rocketId] || 0;
  const extDef = EXTENSIONS.find((e) => e.id === s.extensionId);
  el('btnExt').firstChild.textContent = extDef ? extDef.icon : '🛡️';
  el('valExtCd').textContent = s.extCd > 0 ? `${Math.ceil(s.extCd)}s` : '';

  el('bhWarning').classList.toggle('hidden', !s.blackHoleWarn);
  el('deathModal').classList.toggle('hidden', p.alive);

  // Toasts
  const stack = el('toastStack');
  stack.innerHTML = engine.toasts.map((x) => `<div class="toast-item">${x.msg}</div>`).join('');

  drawMinimap(s, m);
}

function drawMinimap(s, m) {
  const cv = el('minimap');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const W = cv.width;
  const H = cv.height;
  const sx = W / WORLD.WIDTH;
  const sy = H / WORLD.HEIGHT;

  ctx.fillStyle = '#030712';
  ctx.fillRect(0, 0, W, H);

  if (m.station) {
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(m.station.x * sx - 3, m.station.y * sy - 3, 6, 6);
  }
  if (m.blackHole) {
    ctx.strokeStyle = '#a855f7';
    ctx.beginPath();
    ctx.arc(m.blackHole.x * sx, m.blackHole.y * sy, m.blackHole.horizon * sx, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const pt of m.portals) {
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(pt.x * sx, pt.y * sy, 3.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#ef4444';
  for (const a of s.aliens) {
    ctx.fillRect(a.x * sx - 1, a.y * sy - 1, 2.5, 2.5);
  }
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(s.player.x * sx, s.player.y * sy, 3, 0, Math.PI * 2);
  ctx.fill();
}

// --- Modal Rendering ---

function openModal(tab = 'hangar') {
  activeTab = tab;
  paused = true;
  el('commandModal').classList.remove('hidden');
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  renderModalTab();
}

function closeModal() {
  paused = false;
  el('commandModal').classList.add('hidden');
}

function renderModalTab() {
  const s = engine.state;
  const st = engine.getComputedStats();
  const body = el('modalBody');
  const isIt = getLang() === 'it';

  if (activeTab === 'hangar') {
    const ship = engine.getShipDef();
    const cfg = s.configs[s.activeConfig];
    const renderSlotChips = (kind, arr) => arr.map((id, i) => `<button class="slot-pill" data-unequip="${kind}:${i}">${id.toUpperCase()} ✕</button>`).join('') || '<span class="muted">—</span>';
    const renderInvButtons = (kind, list) => list.map((item) => {
      const owned = s.inventory[kind][item.id] || 0;
      const used = cfg[kind].filter((x) => x === item.id).length;
      const free = owned - used;
      return `<div class="item-card">
        <strong>${item.name}</strong>
        <p>Owned: ${owned} · Free: ${free}</p>
        <div class="row-between">
          <button class="mini-btn" data-buy-eq="${kind}:${item.id}">${t('buy')} (${item.cost.toLocaleString()} ${item.cur === 'uridium' ? 'URI' : 'CR'})</button>
          ${free > 0 ? `<button class="mini-btn accent" data-equip="${kind}:${item.id}">${t('equip')}</button>` : ''}
        </div>
      </div>`;
    }).join('');

    body.innerHTML = `
      <div class="item-card">
        <div class="row-between">
          <strong>${ship.name} · ${t('config')} ${s.activeConfig}</strong>
          <button class="mini-btn accent" data-switch-cfg="${s.activeConfig === 1 ? 2 : 1}">Switch → CFG ${s.activeConfig === 1 ? 2 : 1}</button>
        </div>
        <p>${t('hull')}: ${st.maxHp} · ${t('maxShield')}: ${st.maxShield} · ${t('speed')}: ${st.speed} · ${t('dps')}: ${st.baseLaserDmg}</p>
        <p>${t('laserSlots')} (${cfg.lasers.length}/${ship.laserSlots}):</p>
        <div class="slot-pills">${renderSlotChips('lasers', cfg.lasers)}</div>
        <p>${t('genSlots')} (${cfg.shields.length + cfg.engines.length}/${ship.genSlots}):</p>
        <div class="slot-pills">${renderSlotChips('shields', cfg.shields)} ${renderSlotChips('engines', cfg.engines)}</div>
      </div>
      <strong>${t('shipsTab')} (${t('dronesCount', { n: s.drones })})</strong>
      <div class="row-between">
        <span class="muted">Iris Drone (+54 DMG each)</span>
        <button class="mini-btn accent" data-buy-drone="1">${t('buy')} (${DRONE_DEF.baseCost * (s.drones + 1)} URI)</button>
      </div>
      <div class="grid-cards">
        ${SHIPS.map((sh) => {
          const owned = s.ownedShips.includes(sh.id);
          const cur = s.shipId === sh.id;
          return `<div class="item-card">
            <strong>${sh.name} ${cur ? '✓' : ''}</strong>
            <p>${isIt ? sh.descIt : sh.descEn}</p>
            <p>HP ${sh.hp} · SPD ${sh.speed} · Slots ${sh.laserSlots}/${sh.genSlots}</p>
            <button class="mini-btn ${cur ? 'active' : 'accent'}" data-buy-ship="${sh.id}">
              ${cur ? t('equipped') : owned ? t('equip') : `${t('buy')} (${sh.cost.toLocaleString()} ${sh.cur === 'uridium' ? 'URI' : 'CR'} · Lvl ${sh.level})`}
            </button>
          </div>`;
        }).join('')}
      </div>
      <strong>Lasers / Shields / Engines</strong>
      <div class="grid-cards">
        ${renderInvButtons('lasers', LASERS)}
        ${renderInvButtons('shields', SHIELDS)}
        ${renderInvButtons('engines', ENGINES)}
      </div>
    `;
  } else if (activeTab === 'shop') {
    body.innerHTML = `
      <strong>Laser Ammo & Rockets</strong>
      <div class="grid-cards">
        ${AMMO.map((a) => `<div class="item-card">
          <strong style="color:${a.color}">${a.name} (${a.mult}x)</strong>
          <p>+${a.pack} · Owned: ${s.ammo[a.id] || 0}</p>
          <button class="mini-btn accent" data-buy-ammo="${a.id}">${t('buy')} (${a.cost} ${a.cur === 'uridium' ? 'URI' : 'CR'})</button>
        </div>`).join('')}
        ${Object.values(ROCKETS).map((r) => `<div class="item-card">
          <strong>${r.name} (${r.dmg} DMG)</strong>
          <p>+${r.pack} · Owned: ${s.rockets[r.id] || 0}</p>
          <button class="mini-btn accent" data-buy-rkt="${r.id}">${t('buy')} (${r.cost} ${r.cur === 'uridium' ? 'URI' : 'CR'})</button>
        </div>`).join('')}
      </div>
      <strong>Extensions & Kits & Boosters</strong>
      <div class="grid-cards">
        ${EXTENSIONS.map((e) => {
          const owned = s.ownedExtensions.includes(e.id);
          const act = s.extensionId === e.id;
          return `<div class="item-card">
            <strong>${e.icon} ${isIt ? e.labelIt : e.labelEn}</strong>
            <p>${e.name} · CD ${e.cd}s</p>
            <button class="mini-btn ${act ? 'active' : 'accent'}" data-buy-ext="${e.id}">${act ? t('equipped') : owned ? t('equip') : `${t('buy')} (${e.cost} URI)`}</button>
          </div>`;
        }).join('')}
        ${KITS.map((k) => `<div class="item-card">
          <strong>${isIt ? k.nameIt : k.nameEn}</strong>
          <p>Owned: ${s.kits[k.id] || 0}</p>
          <div class="row-between">
            <button class="mini-btn accent" data-buy-kit="${k.id}">${t('buy')} (${k.cost} CR)</button>
            <button class="mini-btn" data-use-kit="${k.id}">${t('activate')}</button>
          </div>
        </div>`).join('')}
        ${BOOSTERS.map((b) => `<div class="item-card">
          <strong style="color:${b.color}">${isIt ? b.nameIt : b.nameEn}</strong>
          <p>${engine.hasBooster(b.id) ? t('active') : '1h'}</p>
          <button class="mini-btn accent" data-buy-boost="${b.id}">${t('buy')} (${b.uridium} URI)</button>
        </div>`).join('')}
      </div>
    `;
  } else if (activeTab === 'refinery') {
    body.innerHTML = `
      <div class="row-between">
        <strong>Cargo (${st.cargoUsed}/${st.cargoCap})</strong>
        <button class="mini-btn accent" data-sell-ores="1">${t('sellAll')}</button>
      </div>
      <div class="grid-cards">
        ${Object.values(ORES).map((o) => `<div class="item-card">
          <strong style="color:${o.color}">${o.name}</strong>
          <p>Qty: ${s.ores[o.id] || 0} · Value: ${o.value} CR</p>
        </div>`).join('')}
      </div>
      <strong>${t('refine')}</strong>
      <div class="grid-cards">
        ${RECIPES.map((r) => `<div class="item-card">
          <strong>${ORES[r.out].name}</strong>
          <p>${Object.entries(r.cost).map(([k, v]) => `${v} ${ORES[k].name}`).join(' + ')}</p>
          <button class="mini-btn accent" data-refine="${r.id}">${t('refine')}</button>
        </div>`).join('')}
      </div>
      <strong>${t('upgrade')} (Permanent)</strong>
      <div class="grid-cards">
        ${Object.entries(UPGRADE_COSTS).map(([k, u]) => {
          const lvl = s.upgrades[k] || 0;
          return `<div class="item-card">
            <strong>${k.toUpperCase()} Lv.${lvl}/${u.max}</strong>
            <p>+${Math.round(u.bonusPerLvl * 100)}% per level</p>
            <button class="mini-btn accent" data-up-stat="${k}">${t('upgrade')} (${u.credits * (lvl + 1)} CR + ${u.uridium * (lvl + 1)} URI)</button>
          </div>`;
        }).join('')}
      </div>
    `;
  } else if (activeTab === 'skylab') {
    body.innerHTML = `
      <p class="muted">Passive orbital credit generation while flying.</p>
      <div class="grid-cards">
        ${SKYLAB.map((sk) => {
          const done = s.skylabLevel >= sk.level;
          const next = s.skylabLevel + 1 === sk.level;
          return `<div class="item-card">
            <strong>${sk.name}</strong>
            <p>+${sk.rate} CR/tick · Req Lvl ${sk.reqLevel}</p>
            ${done ? '<span class="muted">✓ Built</span>' : next ? `<button class="mini-btn accent" data-up-skylab="1">${t('upgrade')} (${sk.cost.toLocaleString()} CR)</button>` : '<span class="muted">Locked</span>'}
          </div>`;
        }).join('')}
      </div>
    `;
  } else if (activeTab === 'quests') {
    body.innerHTML = `<div class="grid-cards">
      ${QUESTS.map((q) => {
        const done = !!s.questsDone[q.id];
        const cur = q.type === 'kill' ? (s.questProgress.kill[q.target] || 0) : (s.questProgress[q.type] || 0);
        return `<div class="item-card">
          <strong>${isIt ? q.titleIt : q.titleEn}</strong>
          <p>${done ? '✓ Completed' : `${Math.min(cur, q.goal)} / ${q.goal}`}</p>
          <p>+${q.reward.credits} CR · +${q.reward.uridium} URI · +${q.reward.xp} XP</p>
        </div>`;
      }).join('')}
    </div>`;
  } else if (activeTab === 'squad') {
    body.innerHTML = `
      <div class="item-card">
        <strong>${t('wingmenCount', { n: s.wingmen.length })}</strong>
        <p>AI wingmen fly in formation and automatically engage nearby aliens.</p>
        <button class="mini-btn accent" data-recruit-wing="1">${t('recruitWingman')} (8,000 CR)</button>
      </div>
    `;
  } else if (activeTab === 'events') {
    body.innerHTML = `
      <div class="grid-cards">
        <div class="item-card">
          <strong>${t('galaxyGate')}</strong>
          <p>5 waves culminating in SINGULARITAS.</p>
          <button class="mini-btn accent" data-start-ev="gate">${t('startEvent')}</button>
        </div>
        <div class="item-card">
          <strong>${t('battleRoyale')}</strong>
          <p>Shrinking radiation zone vs 15 rival pilots.</p>
          <button class="mini-btn accent" data-start-ev="royale">${t('startEvent')}</button>
        </div>
        <div class="item-card">
          <strong>${t('convoyEscort')}</strong>
          <p>Escort 4 freighters across the sector.</p>
          <button class="mini-btn accent" data-start-ev="convoy">${t('startEvent')}</button>
        </div>
      </div>
    `;
  } else if (activeTab === 'system') {
    body.innerHTML = `
      <div class="grid-cards">
        <div class="item-card">
          <strong>Save Management</strong>
          <button class="mini-btn accent" data-sys="export">${t('exportSave')}</button>
          <button class="mini-btn" data-sys="import">${t('importSave')}</button>
          <button class="mini-btn" data-sys="reset" style="color:#f87171">${t('resetSave')}</button>
        </div>
        <div class="item-card">
          <strong>Diagnostics</strong>
          <button class="mini-btn accent" data-sys="test">${t('runTests')}</button>
        </div>
      </div>
    `;
  }
}

function wireEvents() {
  window.addEventListener('resize', () => renderer.resize());

  el('btnCfg').onclick = () => engine.switchConfig(engine.state.activeConfig === 1 ? 2 : 1);
  el('btnAuto').onclick = () => { engine.state.autopilot = !engine.state.autopilot; };
  el('btnLang').onclick = toggleLang;
  el('btnMute').onclick = () => {
    audio.setMuted(!audio.muted);
    el('btnMute').textContent = audio.muted ? '🔇' : '🔊';
  };
  el('btnCommand').onclick = () => openModal('hangar');
  el('btnCloseModal').onclick = closeModal;

  el('modalTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (!btn) return;
    activeTab = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    renderModalTab();
  });

  el('modalBody').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.switchCfg) engine.switchConfig(Number(btn.dataset.switchCfg));
    if (btn.dataset.buyShip) engine.buyShip(btn.dataset.buyShip);
    if (btn.dataset.buyDrone) engine.buyDrone();
    if (btn.dataset.buyEq) { const [k, id] = btn.dataset.buyEq.split(':'); engine.buyEquipment(k, id); }
    if (btn.dataset.equip) { const [k, id] = btn.dataset.equip.split(':'); engine.equipSlot(k, id); }
    if (btn.dataset.unequip) { const [k, idx] = btn.dataset.unequip.split(':'); engine.unequipSlot(k, Number(idx)); }
    if (btn.dataset.buyAmmo) engine.buyAmmo(btn.dataset.buyAmmo);
    if (btn.dataset.buyRkt) engine.buyRocketPack(btn.dataset.buyRkt);
    if (btn.dataset.buyExt) engine.buyExtension(btn.dataset.buyExt);
    if (btn.dataset.buyKit) engine.buyKit(btn.dataset.buyKit);
    if (btn.dataset.useKit) engine.useKit(btn.dataset.useKit);
    if (btn.dataset.buyBoost) engine.buyBooster(btn.dataset.buyBoost);
    if (btn.dataset.sellOres) engine.sellAllOres();
    if (btn.dataset.refine) engine.refineOre(btn.dataset.refine);
    if (btn.dataset.upStat) engine.upgradeStat(btn.dataset.upStat);
    if (btn.dataset.upSkylab) engine.upgradeSkylab();
    if (btn.dataset.recruitWing) engine.recruitWingman();
    if (btn.dataset.startEv) {
      if (btn.dataset.startEv === 'gate') engine.startGalaxyGate();
      if (btn.dataset.startEv === 'royale') engine.startBattleRoyale();
      if (btn.dataset.startEv === 'convoy') engine.startConvoy();
      closeModal();
      return;
    }
    if (btn.dataset.sys === 'export') {
      navigator.clipboard?.writeText(engine.serialize() || '').catch(() => {});
      engine.toast('Save JSON copied');
    }
    if (btn.dataset.sys === 'import') {
      const txt = prompt('Paste Save JSON:');
      if (txt) { try { engine.loadSerialized(txt); saveNow(); } catch { alert('Invalid JSON'); } }
    }
    if (btn.dataset.sys === 'reset') {
      localStorage.removeItem(SAVE_KEY);
      location.reload();
    }
    if (btn.dataset.sys === 'test') {
      closeModal();
      showTestReport();
      return;
    }
    saveNow();
    renderModalTab();
  });

  // Action buttons
  el('btnFire').onclick = () => { engine.state.autoFire = !engine.state.autoFire; };
  el('btnRocket').onclick = () => engine.fireRocket();
  el('btnExt').onclick = () => engine.activateExtension();
  el('btnJump').onclick = () => engine.tryJumpPortal();
  el('btnRepair').onclick = () => engine.repairAtStation();
  el('btnRespawn').onclick = () => engine.respawnPlayer();

  el('btnBoost').addEventListener('pointerdown', () => { boostHeld = true; });
  window.addEventListener('pointerup', () => { boostHeld = false; });

  // Canvas click-to-move / click-to-target
  el('glCanvas').addEventListener('pointerdown', (e) => {
    if (!running || paused || !engine.state) return;
    const wp = renderer.screenToWorld(e.clientX, e.clientY);
    if (!wp) return;
    const s = engine.state;
    const hitAlien = s.aliens.find((a) => Math.hypot(a.x - wp.x, a.y - wp.y) < 42);
    if (hitAlien) {
      s.targetId = hitAlien.id;
      s.autoFire = true;
      return;
    }
    const hitAst = s.asteroids.find((a) => Math.hypot(a.x - wp.x, a.y - wp.y) < 38);
    if (hitAst) {
      s.targetId = hitAst.id;
      s.autoFire = true;
      return;
    }
    s.waypoint = { x: wp.x, y: wp.y };
    s.autopilot = false;
  });

  // Minimap click-to-move
  el('minimap').addEventListener('pointerdown', (e) => {
    if (!engine.state) return;
    const rect = e.target.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    engine.state.waypoint = { x: rx * WORLD.WIDTH, y: ry * WORLD.HEIGHT };
    engine.state.autopilot = false;
  });

  // Keyboard
  window.addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (!running || !engine.state) return;
    if (e.code === 'Space') { e.preventDefault(); engine.fireRocket(); }
    if (e.code === 'KeyQ') engine.activateExtension();
    if (e.code === 'KeyE' || e.code === 'KeyJ') engine.tryJumpPortal();
    if (e.code === 'KeyR') engine.repairAtStation();
    if (e.code === 'KeyC') engine.switchConfig(engine.state.activeConfig === 1 ? 2 : 1);
    if (e.code === 'KeyH') paused ? closeModal() : openModal('hangar');
    if (e.code === 'KeyF') engine.state.autoFire = !engine.state.autoFire;
    if (e.code.startsWith('Digit')) {
      const idx = Number(e.code.slice(5)) - 1;
      if (AMMO[idx]) engine.selectAmmo(AMMO[idx].id);
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  // Virtual Joystick
  const jz = el('joystickZone');
  const jk = el('joystickKnob');
  jz.addEventListener('pointerdown', (e) => { joyVec.active = true; jz.setPointerCapture(e.pointerId); });
  jz.addEventListener('pointermove', (e) => {
    if (!joyVec.active) return;
    const r = jz.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const d = Math.min(34, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    joyVec.x = (Math.cos(ang) * d) / 34;
    joyVec.y = (Math.sin(ang) * d) / 34;
    jk.style.transform = `translate(${Math.cos(ang) * d}px, ${Math.sin(ang) * d}px)`;
  });
  const resetJoy = () => { joyVec.active = false; joyVec.x = 0; joyVec.y = 0; jk.style.transform = ''; };
  jz.addEventListener('pointerup', resetJoy);
  jz.addEventListener('pointercancel', resetJoy);

  el('btnCloseTest').onclick = () => el('testModal').classList.add('hidden');
}

function showTestReport() {
  const report = runSelfTests();
  el('testOutput').textContent = report.lines.join('\n');
  el('testModal').classList.remove('hidden');
}

let prevTime = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;

  if (running && !paused && engine.state) {
    let mx = joyVec.x;
    let my = joyVec.y;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    const boost = boostHeld || keys.has('ShiftLeft') || keys.has('ShiftRight');

    engine.step(dt, { moveX: mx, moveY: my, boost }, Date.now());
    const events = engine.drainEvents();
    audio.handleEvents(events);
    renderer.handleEvents(events);
    renderer.render(engine.state, dt, now / 1000);
    updateHUD();

    if (now - lastSave > 15000) {
      lastSave = now;
      saveNow();
    }
  }
}

async function boot() {
  wireEvents();
  await renderer.preloadModels((pct) => {
    el('loadFill').style.width = `${Math.round(pct * 100)}%`;
  });
  el('loadingOverlay').classList.add('hidden');

  const params = new URLSearchParams(location.search);
  if (params.get('test') === '1') {
    engine.createPilot('AutoTester', 'mmo');
    enterGame();
    showTestReport();
  } else {
    el('startScreen').classList.remove('hidden');
    initStartScreen();
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  requestAnimationFrame(loop);
}

boot();
