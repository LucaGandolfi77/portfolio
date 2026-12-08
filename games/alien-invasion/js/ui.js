import { QUESTS, clearSave, createInitialState, xpForNextLevel } from './state.js';
import { UPGRADES, canAffordAny, getUpgradeCost } from './upgrades.js';
import { CAMPAIGN_CHAPTERS, POWERUP_TYPES } from './campaign.js';
import { EXP_TREE, EVO_TREE } from './trees.js';
import { getBossState, getCurrentSector, refreshStats, switchChapter } from './sim.js';
import { sfx, setMuted } from './audio.js';

const STRINGS = {
  en: {
    dash: 'SURGE',
    evolve: 'EVOLVE',
    labSub: 'SYMBIOTE MUTATION LAB',
    labTitle: 'Evolution & Campaign',
    tabUpgrades: 'Upgrades',
    tabExp: 'EXP Tree',
    tabEvo: 'Evo Tree',
    tabCampaign: 'Campaign',
    reset: 'Reset Progress',
    splashDesc: 'Hunt the station crew, collect Power-Ups, unlock EXP & Evolutionary Trees, and conquer all 3 Campaign Chapters.',
    invade: 'TAP TO INVADE',
    controlsHint: 'Drag anywhere to move · Space / ⚡ Bio-Surge · E / 🧬 Lab & Campaign',
    max: 'MAX',
    unlocked: 'UNLOCKED',
    deploy: 'DEPLOY',
    active: 'ACTIVE',
    cleared: 'CLEARED'
  },
  it: {
    dash: 'SCATTO',
    evolve: 'EVOLVI',
    labSub: 'LABORATORIO MUTAZIONI',
    labTitle: 'Evoluzione & Campagna',
    tabUpgrades: 'Potenzia',
    tabExp: 'Albero EXP',
    tabEvo: 'Albero Evo',
    tabCampaign: 'Campagna',
    reset: 'Azzera Progressi',
    splashDesc: 'Caccia l’equipaggio, raccogli Power-Up, sblocca Albero EXP ed Evolutivo e conquista i 3 Capitoli.',
    invade: 'INIZIA INVASIONE',
    controlsHint: 'Trascina per muoverti · Spazio / ⚡ Scatto · E / 🧬 Lab & Campagna',
    max: 'MAX',
    unlocked: 'ATTIVO',
    deploy: 'SCHIERA',
    active: 'IN CORSO',
    cleared: 'COMPLETATO'
  }
};

export function createUI(sim, renderer, saveFn) {
  const el = {
    level: document.getElementById('hud-level'),
    tierName: document.getElementById('hud-tier-name'),
    sectorName: document.getElementById('hud-sector-name'),
    hpFill: document.getElementById('hp-fill'),
    hpText: document.getElementById('hp-text'),
    xpFill: document.getElementById('xp-fill'),
    meat: document.getElementById('res-meat'),
    dna: document.getElementById('res-dna'),
    ep: document.getElementById('res-ep'),
    cargo: document.getElementById('res-cargo'),
    cargoFill: document.getElementById('cargo-fill'),
    questText: document.getElementById('quest-text'),
    powerupBar: document.getElementById('powerup-bar'),
    bossBar: document.getElementById('boss-bar'),
    bossName: document.getElementById('boss-name'),
    bossHpFill: document.getElementById('boss-hp-fill'),
    bossHpText: document.getElementById('boss-hp-text'),
    dashCd: document.getElementById('dash-cd'),
    labBadge: document.getElementById('lab-badge'),
    drawer: document.getElementById('lab-drawer'),
    labTitle: document.getElementById('lab-title'),
    labMeat: document.getElementById('lab-meat'),
    labDna: document.getElementById('lab-dna'),
    labEp: document.getElementById('lab-ep'),
    labTier: document.getElementById('lab-tier'),
    upgradeList: document.getElementById('upgrade-list'),
    popups: document.getElementById('popups'),
    toast: document.getElementById('toast'),
    btnSound: document.getElementById('btn-sound'),
    btnLang: document.getElementById('btn-lang'),
    btnLab: document.getElementById('btn-lab'),
    btnCloseLab: document.getElementById('btn-close-lab'),
    btnReset: document.getElementById('btn-reset')
  };

  let activeTab = 'upgrades';
  let toastTimer = null;

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add('hidden'), 2600);
  }

  function spawnPopup(wx, wz, text, color = '#fff3d6') {
    const pt = renderer.projectToScreen(wx, 1.4, wz);
    if (pt.x < 0 || pt.x > window.innerWidth || pt.y < 0 || pt.y > window.innerHeight) return;
    const node = document.createElement('div');
    node.className = 'float-pop';
    node.style.left = `${pt.x}px`;
    node.style.top = `${pt.y}px`;
    node.style.color = color;
    node.textContent = text;
    el.popups.appendChild(node);
    setTimeout(() => node.remove(), 860);
  }

  function applyLang() {
    const lang = sim.save.lang || 'en';
    const dict = STRINGS[lang];
    el.btnLang.textContent = lang.toUpperCase();
    el.labTitle.textContent = dict.labTitle;
    document.querySelectorAll('[data-i18n]').forEach((node) => {
      const k = node.getAttribute('data-i18n');
      if (dict[k]) node.textContent = dict[k];
    });
    renderTabContent();
  }

  function renderTabContent() {
    const lang = sim.save.lang || 'en';
    const dict = STRINGS[lang];
    const st = sim.stats;
    el.labMeat.textContent = Math.floor(sim.save.meat);
    el.labDna.textContent = Math.floor(sim.save.dna);
    el.labEp.textContent = Math.floor(sim.save.ep || 0);
    el.labTier.textContent = `Tier ${st.evo.tier} · ${st.evo.name[lang]}`;
    el.upgradeList.innerHTML = '';

    if (activeTab === 'upgrades') {
      for (const u of UPGRADES) {
        const lv = sim.save.upgrades[u.id] || 0;
        const maxed = lv >= u.maxLevel;
        const cost = getUpgradeCost(u, lv);
        const bank = u.currency === 'dna' ? sim.save.dna : sim.save.meat;
        const canBuy = !maxed && bank >= cost;
        const ico = u.currency === 'dna' ? '🧬' : '🥩';

        const card = document.createElement('div');
        card.className = 'upg-card';
        card.innerHTML = `
          <div class="upg-info">
            <div class="upg-title">${u.icon} ${u.name[lang]} <small style="color:#7a5cc7">Lv.${lv}/${u.maxLevel}</small></div>
            <div class="upg-desc">${u.desc[lang]}</div>
          </div>
          <button class="upg-btn" type="button" ${canBuy ? '' : 'disabled'}>
            ${maxed ? dict.max : `${ico} ${cost}`}
          </button>
        `;
        card.querySelector('button').addEventListener('click', () => {
          if (!canBuy) return;
          if (u.currency === 'dna') sim.save.dna -= cost;
          else sim.save.meat -= cost;
          sim.save.upgrades[u.id] = lv + 1;
          refreshStats(sim);
          sfx.upgrade();
          saveFn();
          renderTabContent();
        });
        el.upgradeList.appendChild(card);
      }
    } else if (activeTab === 'exp') {
      for (const node of EXP_TREE) {
        const rank = sim.save.expTree[node.id] || 0;
        const reqMet = !node.requires || (sim.save.expTree[node.requires] || 0) > 0;
        const maxed = rank >= node.maxRank;
        const canBuy = reqMet && !maxed && (sim.save.ep || 0) >= node.costEp;

        const card = document.createElement('div');
        card.className = `upg-card ${rank > 0 ? 'unlocked' : ''}`;
        card.innerHTML = `
          <div class="upg-info">
            <div class="upg-title">${node.icon} ${node.name[lang]} <small style="color:#7a5cc7">${rank}/${node.maxRank}</small></div>
            <div class="upg-desc">${node.desc[lang]}</div>
          </div>
          <button class="upg-btn" type="button" ${canBuy ? '' : 'disabled'}>
            ${maxed ? dict.max : (!reqMet ? '🔒' : `✨ ${node.costEp} EP`)}
          </button>
        `;
        card.querySelector('button').addEventListener('click', () => {
          if (!canBuy) return;
          sim.save.ep -= node.costEp;
          sim.save.expTree[node.id] = rank + 1;
          refreshStats(sim);
          sfx.upgrade();
          saveFn();
          renderTabContent();
        });
        el.upgradeList.appendChild(card);
      }
    } else if (activeTab === 'evo') {
      const branches = [
        { id: 'predator', label: lang === 'it' ? 'Predatore Apex' : 'Apex Predator' },
        { id: 'titan', label: lang === 'it' ? 'Bio-Titano' : 'Bio-Titan' },
        { id: 'hive', label: lang === 'it' ? 'Mente Alveare' : 'Swarm Hive' }
      ];
      for (const b of branches) {
        const tag = document.createElement('div');
        tag.className = 'branch-tag';
        tag.textContent = b.label;
        el.upgradeList.appendChild(tag);
        for (const node of EVO_TREE.filter((n) => n.branch === b.id)) {
          const owned = !!sim.save.evoTree[node.id];
          const reqMet = !node.requires || !!sim.save.evoTree[node.requires];
          const canBuy = !owned && reqMet && sim.save.dna >= node.costDna;
          const card = document.createElement('div');
          card.className = `upg-card ${owned ? 'unlocked' : ''}`;
          card.innerHTML = `
            <div class="upg-info">
              <div class="upg-title">${node.icon} ${node.name[lang]}</div>
              <div class="upg-desc">${node.desc[lang]}</div>
            </div>
            <button class="upg-btn" type="button" ${canBuy ? '' : 'disabled'}>
              ${owned ? dict.unlocked : (!reqMet ? '🔒' : `🧬 ${node.costDna}`)}
            </button>
          `;
          card.querySelector('button').addEventListener('click', () => {
            if (!canBuy) return;
            sim.save.dna -= node.costDna;
            sim.save.evoTree[node.id] = true;
            refreshStats(sim);
            sfx.levelUp();
            saveFn();
            renderTabContent();
          });
          el.upgradeList.appendChild(card);
        }
      }
    } else if (activeTab === 'campaign') {
      for (const ch of CAMPAIGN_CHAPTERS) {
        const isCurrent = sim.chapter.id === ch.id;
        const isCleared = sim.save.clearedChapters.includes(ch.id);
        const unlocked = sim.save.level >= ch.unlockLevel;
        const card = document.createElement('div');
        card.className = `upg-card ${isCurrent ? 'active-ch' : ''}`;
        card.innerHTML = `
          <div class="upg-info">
            <div class="upg-title">${ch.name[lang]} ${isCleared ? `✅` : ''}</div>
            <div class="upg-desc">${ch.subtitle[lang]} · Clear: +${ch.rewardMeat}🥩 +${ch.rewardDna}🧬 +${ch.rewardEp}✨</div>
          </div>
          <button class="upg-btn" type="button" ${(!unlocked || isCurrent) ? 'disabled' : ''}>
            ${isCurrent ? dict.active : (unlocked ? dict.deploy : `LVL ${ch.unlockLevel}`)}
          </button>
        `;
        card.querySelector('button').addEventListener('click', () => {
          if (!unlocked || isCurrent) return;
          switchChapter(sim, ch.id);
          renderer.buildWorld(sim.chapter);
          saveFn();
          closeLab();
          showToast(ch.name[lang]);
        });
        el.upgradeList.appendChild(card);
      }
    }
  }

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      renderTabContent();
    });
  });

  function openLab() {
    renderTabContent();
    el.drawer.classList.remove('hidden');
  }

  function closeLab() {
    el.drawer.classList.add('hidden');
  }

  el.btnLab.addEventListener('click', openLab);
  el.btnCloseLab.addEventListener('click', closeLab);
  el.drawer.addEventListener('click', (e) => {
    if (e.target === el.drawer) closeLab();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'e') {
      if (el.drawer.classList.contains('hidden')) openLab();
      else closeLab();
    }
  });

  el.btnSound.addEventListener('click', () => {
    sim.save.muted = !sim.save.muted;
    setMuted(sim.save.muted);
    el.btnSound.textContent = sim.save.muted ? '🔇' : '🔊';
    saveFn();
  });

  el.btnLang.addEventListener('click', () => {
    sim.save.lang = sim.save.lang === 'en' ? 'it' : 'en';
    saveFn();
    applyLang();
  });

  el.btnReset.addEventListener('click', () => {
    clearSave();
    Object.assign(sim.save, createInitialState());
    refreshStats(sim);
    switchChapter(sim, 1);
    renderer.buildWorld(sim.chapter);
    closeLab();
    showToast('Progress Reset');
  });

  function update() {
    const lang = sim.save.lang || 'en';
    const p = sim.player;
    const st = sim.stats;

    el.level.textContent = sim.save.level;
    el.tierName.textContent = st.evo.name[lang];
    el.sectorName.textContent = getCurrentSector(sim).name[lang];

    const hpPct = Math.max(0, Math.min(100, (p.hp / st.maxHp) * 100));
    el.hpFill.style.width = `${hpPct}%`;
    el.hpText.textContent = `${Math.ceil(p.hp)}/${st.maxHp}`;

    const xpNeed = xpForNextLevel(sim.save.level);
    el.xpFill.style.width = `${Math.min(100, (sim.save.xp / xpNeed) * 100)}%`;

    el.meat.textContent = Math.floor(sim.save.meat);
    el.dna.textContent = Math.floor(sim.save.dna);
    el.ep.textContent = Math.floor(sim.save.ep || 0);
    el.cargo.textContent = `${p.cargoCount}/${st.capacity}`;
    el.cargoFill.style.width = `${Math.min(100, (p.cargoCount / st.capacity) * 100)}%`;

    const q = QUESTS[sim.save.questIndex];
    if (q) {
      el.questText.textContent = `${q[lang]} (${Math.min(q.target, sim.save.questProgress)}/${q.target})`;
    }

    // Active Power-Up Timers
    el.powerupBar.innerHTML = '';
    for (const [pid, rem] of Object.entries(sim.activePowerups)) {
      const cfg = POWERUP_TYPES.find((t) => t.id === pid);
      if (!cfg) continue;
      const pill = document.createElement('span');
      pill.className = 'pw-pill';
      pill.style.borderColor = cfg.hex;
      pill.textContent = `${cfg.icon} ${Math.ceil(rem)}s`;
      el.powerupBar.appendChild(pill);
    }

    const boss = getBossState(sim);
    if (boss && sim.player.x > 58) {
      el.bossBar.classList.remove('hidden');
      el.bossName.textContent = sim.chapter.bossName[lang];
      const bpct = Math.max(0, Math.round((boss.hp / boss.maxHp) * 100));
      el.bossHpFill.style.width = `${bpct}%`;
      el.bossHpText.textContent = `${bpct}%`;
    } else {
      el.bossBar.classList.add('hidden');
    }

    el.dashCd.style.transform = `scaleY(${Math.min(1, p.dashCd / st.dashCdMax)})`;
    el.labBadge.classList.toggle('hidden', !canAffordAny(sim.save) && (sim.save.ep || 0) <= 0);
    el.btnSound.textContent = sim.save.muted ? '🔇' : '🔊';
  }

  applyLang();

  return { update, showToast, spawnPopup };
}
