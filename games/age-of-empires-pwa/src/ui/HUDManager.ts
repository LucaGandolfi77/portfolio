import {
  AGE_NAMES,
  BUILDING_DEFS,
  canAfford,
  formatCost,
  getEffectiveUnitStats,
  TECH_DEFS,
  UNIT_DEFS
} from '../data/gameData';
import { SimulationEngine } from '../engine/SimulationEngine';
import { CareerStats, UserSettings } from '../persistence/StorageManager';
import { SceneRenderer } from '../render/SceneRenderer';
import { BuildingType, GraphicsQuality, TechId, UnitStance, UnitType } from '../types/rts';
import { TouchController } from './TouchController';

export interface HUDCallbacks {
  onTogglePause: () => void;
  onChangeQuality: (q: GraphicsQuality) => void;
  onToggleSound: () => void;
  onToggleHaptics: () => void;
  onSaveNow: () => void;
  onNewMatch: () => void;
  onResumeSaved: () => void;
  onSurrender: () => void;
}

/**
 * Landscape-first AoE Mobile HUD Controller:
 * - Top Resource Bar (Food, Wood, Gold, Stone, Pop, Age, Timer, FPS/DrawCalls, Settings)
 * - Left Quick-Access Cluster (Idle Villager cycler, Select All Military, Marquee Select, Attack-Move)
 * - Bottom Contextual Command Panel (Selection stats, Queue radial/linear progress, Build tabs, Train, Research, Stances, Garrison)
 * - Alert Toast Banner, Pause/Settings Modal, and Post-Match AoE Summary Screen
 */
export class HUDManager {
  private readonly sim: SimulationEngine;
  private readonly renderer: SceneRenderer;
  private readonly touch: TouchController;
  private readonly cb: HUDCallbacks;

  private buildTab: 'economy' | 'military' = 'economy';
  private idleVillagerCycleIdx = 0;
  private lastPanelSignature = '';
  private alertTimer: number | null = null;

  // Cached DOM references
  private readonly elFood = document.getElementById('res-food')!;
  private readonly elWood = document.getElementById('res-wood')!;
  private readonly elGold = document.getElementById('res-gold')!;
  private readonly elStone = document.getElementById('res-stone')!;
  private readonly elPop = document.getElementById('res-pop')!;
  private readonly elAge = document.getElementById('age-badge')!;
  private readonly elTimer = document.getElementById('match-timer')!;
  private readonly elPerf = document.getElementById('perf-badge')!;

  private readonly btnIdleVil = document.getElementById('btn-idle-vil')!;
  private readonly elIdleCount = document.getElementById('idle-vil-count')!;
  private readonly btnAllMil = document.getElementById('btn-all-mil')!;
  private readonly elMilCount = document.getElementById('mil-count')!;
  private readonly btnMarquee = document.getElementById('btn-marquee')!;
  private readonly btnAttackMove = document.getElementById('btn-attack-move')!;
  private readonly btnPause = document.getElementById('btn-pause')!;

  private readonly elBuildBanner = document.getElementById('build-mode-banner')!;
  private readonly elBuildBannerTitle = document.getElementById('build-banner-title')!;
  private readonly btnConfirmBuild = document.getElementById('btn-confirm-build')!;
  private readonly btnCancelBuild = document.getElementById('btn-cancel-build')!;

  private readonly elSelHeader = document.getElementById('selection-header')!;
  private readonly elSelQueue = document.getElementById('selection-queue')!;
  private readonly elCmdGrid = document.getElementById('command-grid')!;
  private readonly elAlertToast = document.getElementById('alert-toast')!;

  private readonly modalSettings = document.getElementById('modal-settings')!;
  private readonly modalSummary = document.getElementById('modal-summary')!;
  private readonly elSummaryBody = document.getElementById('summary-body')!;
  private readonly elSummaryTitle = document.getElementById('summary-title')!;

  constructor(sim: SimulationEngine, renderer: SceneRenderer, touch: TouchController, cb: HUDCallbacks) {
    this.sim = sim;
    this.renderer = renderer;
    this.touch = touch;
    this.cb = cb;

    this.bindStaticButtons();
  }

  private bindStaticButtons(): void {
    // Cycle through Idle Villagers (iconic AoE button!)
    this.btnIdleVil.addEventListener('click', () => {
      const idles = this.sim.getIdleVillagers(0);
      if (idles.length === 0) return;
      const vil = idles[this.idleVillagerCycleIdx % idles.length];
      this.idleVillagerCycleIdx++;
      this.touch.selectUnits([vil.id]);
      this.renderer.focusCameraOn(vil.x, vil.z);
    });

    // Select All Military
    this.btnAllMil.addEventListener('click', () => {
      const mil = this.sim.getMilitaryUnits(0);
      if (mil.length === 0) return;
      this.touch.selectUnits(mil.map((u) => u.id));
      this.renderer.focusCameraOn(mil[0].x, mil[0].z);
    });

    // Toggle Marquee Box Select
    this.btnMarquee.addEventListener('click', () => {
      this.touch.cancelBuildMode();
      this.touch.state.marqueeMode = !this.touch.state.marqueeMode;
      this.touch.state.attackMoveMode = false;
      this.refreshSelectionPanel(true);
    });

    // Toggle Attack-Move
    this.btnAttackMove.addEventListener('click', () => {
      if (this.touch.state.unitIds.size === 0) {
        const mil = this.sim.getMilitaryUnits(0);
        if (mil.length > 0) this.touch.selectUnits(mil.map((u) => u.id));
      }
      this.touch.cancelBuildMode();
      this.touch.state.attackMoveMode = !this.touch.state.attackMoveMode;
      this.touch.state.marqueeMode = false;
      this.refreshSelectionPanel(true);
    });

    this.btnConfirmBuild.addEventListener('click', () => {
      this.touch.confirmBuildPlacement();
    });
    this.btnCancelBuild.addEventListener('click', () => {
      this.touch.cancelBuildMode();
    });

    this.btnPause.addEventListener('click', () => this.cb.onTogglePause());
    document.getElementById('btn-resume-play')!.addEventListener('click', () => this.cb.onTogglePause());
    document.getElementById('btn-save-now')!.addEventListener('click', () => this.cb.onSaveNow());
    document.getElementById('btn-new-skirmish')!.addEventListener('click', () => this.cb.onNewMatch());
    document.getElementById('btn-surrender')!.addEventListener('click', () => this.cb.onSurrender());
    document.getElementById('btn-play-again')!.addEventListener('click', () => this.cb.onNewMatch());

    document.getElementById('btn-toggle-sound')!.addEventListener('click', () => this.cb.onToggleSound());
    document.getElementById('btn-toggle-haptics')!.addEventListener('click', () => this.cb.onToggleHaptics());

    document.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.dataset.quality as GraphicsQuality;
        this.cb.onChangeQuality(q);
      });
    });

    const btnResumeSaved = document.getElementById('btn-resume-saved');
    btnResumeSaved?.addEventListener('click', () => this.cb.onResumeSaved());

    // Portrait prompt dismiss (in case user wants to test on narrow window)
    document.getElementById('btn-dismiss-portrait')?.addEventListener('click', () => {
      document.getElementById('portrait-blocker')?.classList.add('dismissed');
    });
  }

  public showResumeOption(hasSave: boolean): void {
    const btn = document.getElementById('btn-resume-saved');
    if (btn) btn.style.display = hasSave ? 'inline-flex' : 'none';
  }

  public syncSettingsModal(settings: UserSettings, paused: boolean): void {
    this.modalSettings.classList.toggle('open', paused);
    document.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.quality === settings.quality);
    });
    const sndBtn = document.getElementById('btn-toggle-sound')!;
    sndBtn.textContent = settings.soundEnabled ? '🔊 Sound: ON' : '🔇 Sound: OFF';
    const hapBtn = document.getElementById('btn-toggle-haptics')!;
    hapBtn.textContent = settings.hapticsEnabled ? '📳 Haptics: ON' : '📳 Haptics: OFF';
  }

  public showAlert(message: string, tone: 'info' | 'warn' | 'danger' | 'gold'): void {
    this.elAlertToast.textContent = message;
    this.elAlertToast.className = `alert-toast show tone-${tone}`;
    if (this.alertTimer !== null) window.clearTimeout(this.alertTimer);
    this.alertTimer = window.setTimeout(() => {
      this.elAlertToast.classList.remove('show');
    }, 3200);
  }

  public showMatchSummary(winner: 0 | 1, reason: string, career: CareerStats): void {
    this.modalSettings.classList.remove('open');
    this.modalSummary.classList.add('open');

    const p0 = this.sim.players[0];
    const p1 = this.sim.players[1];
    const p0Score = this.sim.computeScore(0);
    const p1Score = this.sim.computeScore(1);

    this.elSummaryTitle.textContent = winner === 0 ? '🏆 VICTORY!' : '⚔️ DEFEAT';
    this.elSummaryTitle.className = winner === 0 ? 'summary-title win' : 'summary-title loss';

    const fmtTime = (t: number | null) => (t === null ? '—' : this.formatClock(t));
    const sumRes = (r: typeof p0.stats.resourcesGathered) => r.food + r.wood + r.gold + r.stone;

    this.elSummaryBody.innerHTML = `
      <p class="summary-reason">${reason}</p>
      <table class="summary-table">
        <thead>
          <tr><th>Metric</th><th class="blue">You (Blue)</th><th class="red">AI (Red)</th></tr>
        </thead>
        <tbody>
          <tr><td>Total Score</td><td class="blue"><strong>${p0Score}</strong></td><td class="red">${p1Score}</td></tr>
          <tr><td>Final Age</td><td class="blue">${AGE_NAMES[p0.age]}</td><td class="red">${AGE_NAMES[p1.age]}</td></tr>
          <tr><td>Resources Gathered</td><td class="blue">${sumRes(p0.stats.resourcesGathered)}</td><td class="red">${sumRes(p1.stats.resourcesGathered)}</td></tr>
          <tr><td>Units Killed / Lost</td><td class="blue">${p0.stats.unitsKilled} / ${p0.stats.unitsLost}</td><td class="red">${p1.stats.unitsKilled} / ${p1.stats.unitsLost}</td></tr>
          <tr><td>Buildings Built / Razed</td><td class="blue">${p0.stats.buildingsConstructed} / ${p0.stats.buildingsDestroyed}</td><td class="red">${p1.stats.buildingsConstructed} / ${p1.stats.buildingsDestroyed}</td></tr>
          <tr><td>Time to Feudal Age</td><td class="blue">${fmtTime(p0.stats.feudalTime)}</td><td class="red">${fmtTime(p1.stats.feudalTime)}</td></tr>
          <tr><td>Time to Castle Age</td><td class="blue">${fmtTime(p0.stats.castleTime)}</td><td class="red">${fmtTime(p1.stats.castleTime)}</td></tr>
        </tbody>
      </table>
      <div class="career-strip">
        Career: <strong>${career.victories}/${career.matchesPlayed}</strong> Wins · Best Score: <strong>${career.bestScore}</strong>
      </div>
    `;
  }

  public hideMatchSummary(): void {
    this.modalSummary.classList.remove('open');
  }

  private formatClock(sec: number): string {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  public update(fps: number): void {
    const p = this.sim.players[0];

    this.elFood.textContent = String(Math.floor(p.resources.food));
    this.elWood.textContent = String(Math.floor(p.resources.wood));
    this.elGold.textContent = String(Math.floor(p.resources.gold));
    this.elStone.textContent = String(Math.floor(p.resources.stone));
    this.elPop.textContent = `${p.popCurrent}/${p.popCap}`;
    this.elPop.classList.toggle('pop-capped', p.popCurrent >= p.popCap);

    this.elAge.textContent = AGE_NAMES[p.age];
    this.elTimer.textContent = this.formatClock(this.sim.simTime);

    const stats = this.renderer.getRenderStats();
    this.elPerf.textContent = `${Math.round(fps)} FPS · ${stats.drawCalls} DC`;

    // Left quick cluster badges
    const idleCount = this.sim.getIdleVillagers(0).length;
    this.elIdleCount.textContent = String(idleCount);
    this.btnIdleVil.classList.toggle('has-alert', idleCount > 0);

    const milCount = this.sim.getMilitaryUnits(0).length;
    this.elMilCount.textContent = String(milCount);

    this.btnMarquee.classList.toggle('active', this.touch.state.marqueeMode);
    this.btnAttackMove.classList.toggle('active', this.touch.state.attackMoveMode);

    // Build mode banner
    if (this.touch.state.buildModeType) {
      this.elBuildBanner.classList.add('show');
      this.elBuildBannerTitle.textContent = `Place ${BUILDING_DEFS[this.touch.state.buildModeType].name}`;
    } else {
      this.elBuildBanner.classList.remove('show');
    }

    this.refreshSelectionPanel(false);
  }

  public refreshSelectionPanel(force: boolean): void {
    const p = this.sim.players[0];
    const selUnits = Array.from(this.touch.state.unitIds)
      .map((id) => this.sim.getUnitById(id))
      .filter((u): u is NonNullable<typeof u> => !!u && u.state !== 'dead');
    const selBld =
      this.touch.state.buildingId !== null ? this.sim.getBuildingById(this.touch.state.buildingId) ?? null : null;

    // Build lightweight state signature so we don't rebuild DOM buttons at 60 FPS unnecessarily
    const sig = [
      selUnits.map((u) => `${u.id}:${u.stance}:${Math.round(u.hp)}`).join(','),
      selBld
        ? `${selBld.id}:${selBld.complete}:${Math.round(selBld.hp)}:${selBld.garrisonedUnitIds.length}:${selBld.queue.length}:${Math.floor(selBld.queue[0]?.remainingTime ?? 0)}`
        : 'none',
      p.age,
      p.researchedTechs.length,
      Math.floor(p.resources.food / 10),
      Math.floor(p.resources.wood / 10),
      Math.floor(p.resources.gold / 10),
      Math.floor(p.resources.stone / 10),
      this.buildTab,
      this.touch.state.buildModeType ?? ''
    ].join('|');

    if (!force && sig === this.lastPanelSignature) return;
    this.lastPanelSignature = sig;

    this.elSelQueue.innerHTML = '';
    this.elCmdGrid.innerHTML = '';

    // CASE 1: Building Selected
    if (selBld && selBld.team === 0) {
      const def = BUILDING_DEFS[selBld.type];
      const pct = Math.round((selBld.hp / selBld.maxHp) * 100);
      const buildStr = selBld.complete ? '' : ` · Building ${Math.round(selBld.buildProgress * 100)}%`;
      const garStr = def.garrisonCapacity > 0 ? ` · 🏰 ${selBld.garrisonedUnitIds.length}/${def.garrisonCapacity}` : '';

      this.elSelHeader.innerHTML = `
        <div class="sel-title">${def.icon} ${def.name}${buildStr}${garStr}</div>
        <div class="sel-hp-bar"><div class="sel-hp-fill" style="width:${pct}%"></div><span>${Math.ceil(selBld.hp)}/${selBld.maxHp}</span></div>
      `;

      // Production Queue with progress bar & cancel click
      if (selBld.queue.length > 0) {
        selBld.queue.forEach((item, idx) => {
          const prog = idx === 0 ? Math.max(0, Math.min(100, (1 - item.remainingTime / item.totalTime) * 100)) : 0;
          const icon = item.kind === 'unit' ? UNIT_DEFS[item.id as UnitType].icon : TECH_DEFS[item.id as TechId].icon;
          const chip = document.createElement('button');
          chip.className = 'queue-chip';
          chip.title = 'Tap to cancel & refund';
          chip.innerHTML = `<span>${icon}</span><div class="q-prog" style="width:${prog.toFixed(0)}%"></div>`;
          chip.addEventListener('click', () => {
            this.sim.cancelQueueItem(selBld.id, idx);
            this.refreshSelectionPanel(true);
          });
          this.elSelQueue.appendChild(chip);
        });
      }

      if (selBld.complete) {
        // Train Units
        for (const ut of def.trains) {
          const uDef = UNIT_DEFS[ut];
          const stats = getEffectiveUnitStats(ut, p.age, p.researchedTechs);
          const locked = p.age < uDef.minAge;
          const affordable = canAfford(p.resources, uDef.cost);
          const btn = this.makeCmdButton(
            uDef.icon,
            stats.name,
            locked ? `Age ${uDef.minAge}` : formatCost(uDef.cost),
            locked || !affordable
          );
          btn.addEventListener('click', () => {
            this.sim.queueUnit(selBld.id, ut);
            this.refreshSelectionPanel(true);
          });
          this.elCmdGrid.appendChild(btn);
        }

        // Research Techs / Age Up
        for (const tid of def.researches) {
          if (p.researchedTechs.includes(tid)) continue;
          if (tid === 'feudal_age' && p.age >= 2) continue;
          if (tid === 'castle_age' && p.age >= 3) continue;
          const tDef = TECH_DEFS[tid];
          const check = this.sim.canQueueTech(0, tid);
          const btn = this.makeCmdButton(
            tDef.icon,
            tDef.name,
            check.ok ? formatCost(tDef.cost) : check.reason ?? formatCost(tDef.cost),
            !check.ok,
            tid === 'feudal_age' || tid === 'castle_age' ? 'cmd-age' : ''
          );
          btn.addEventListener('click', () => {
            this.sim.queueTech(selBld.id, tid);
            this.refreshSelectionPanel(true);
          });
          this.elCmdGrid.appendChild(btn);
        }

        // Ungarrison button for Town Center
        if (selBld.garrisonedUnitIds.length > 0) {
          const btn = this.makeCmdButton('🔔', 'Ungarrison', `${selBld.garrisonedUnitIds.length} Vils`, false, 'cmd-accent');
          btn.addEventListener('click', () => {
            this.sim.ungarrisonAll(selBld.id);
            this.refreshSelectionPanel(true);
          });
          this.elCmdGrid.appendChild(btn);
        }
      }
      return;
    }

    // CASE 2: Units Selected
    if (selUnits.length > 0) {
      const first = selUnits[0];
      const stats = getEffectiveUnitStats(first.type, p.age, p.researchedTechs);
      const isVil = selUnits.some((u) => u.type === 'villager');

      if (selUnits.length === 1) {
        const pct = Math.round((first.hp / first.maxHp) * 100);
        const carry = first.carryAmount > 0 ? ` · Carrying ${first.carryAmount} ${first.carryType}` : '';
        this.elSelHeader.innerHTML = `
          <div class="sel-title">${UNIT_DEFS[first.type].icon} ${stats.name} <small>ATK ${stats.attack} · ARM ${stats.meleeArmor}/${stats.pierceArmor}${carry}</small></div>
          <div class="sel-hp-bar"><div class="sel-hp-fill" style="width:${pct}%"></div><span>${Math.ceil(first.hp)}/${first.maxHp}</span></div>
        `;
      } else {
        this.elSelHeader.innerHTML = `
          <div class="sel-title">⚔️ ${selUnits.length} Units Selected <small>Tap ground to Move · Tap enemy to Attack</small></div>
        `;
      }

      if (isVil) {
        // Build Menu Tabs (Economy / Military)
        const tabBar = document.createElement('div');
        tabBar.className = 'build-tabs';
        const ecoTab = document.createElement('button');
        ecoTab.className = `tab-btn ${this.buildTab === 'economy' ? 'active' : ''}`;
        ecoTab.textContent = 'Economy';
        ecoTab.addEventListener('click', () => {
          this.buildTab = 'economy';
          this.refreshSelectionPanel(true);
        });
        const milTab = document.createElement('button');
        milTab.className = `tab-btn ${this.buildTab === 'military' ? 'active' : ''}`;
        milTab.textContent = 'Military';
        milTab.addEventListener('click', () => {
          this.buildTab = 'military';
          this.refreshSelectionPanel(true);
        });
        tabBar.appendChild(ecoTab);
        tabBar.appendChild(milTab);

        // Quick Garrison into TC button for villagers
        const tc = this.sim.buildings.find((b) => b.team === 0 && b.type === 'town_center' && b.complete && b.hp > 0);
        if (tc) {
          const garBtn = document.createElement('button');
          garBtn.className = 'tab-btn garrison-btn';
          garBtn.textContent = '🔔 Seek Shelter';
          garBtn.addEventListener('click', () => {
            this.sim.commandGarrison(Array.from(this.touch.state.unitIds), tc.id);
          });
          tabBar.appendChild(garBtn);
        }
        this.elSelQueue.appendChild(tabBar);

        const buildTypes: BuildingType[] =
          this.buildTab === 'economy'
            ? ['house', 'lumber_camp', 'mining_camp', 'farm', 'town_center']
            : ['barracks', 'archery_range'];

        for (const bt of buildTypes) {
          const bDef = BUILDING_DEFS[bt];
          const locked = p.age < bDef.minAge;
          const affordable = canAfford(p.resources, bDef.cost);
          const btn = this.makeCmdButton(
            bDef.icon,
            bDef.name,
            locked ? `Age ${bDef.minAge}` : formatCost(bDef.cost),
            locked || !affordable,
            this.touch.state.buildModeType === bt ? 'active' : ''
          );
          btn.addEventListener('click', () => {
            if (locked || !affordable) return;
            this.touch.startBuildMode(bt);
          });
          this.elCmdGrid.appendChild(btn);
        }
      } else {
        // Military Stance Controls
        const stances: Array<{ id: UnitStance; icon: string; label: string }> = [
          { id: 'aggressive', icon: '⚔️', label: 'Aggressive' },
          { id: 'defensive', icon: '🛡️', label: 'Defensive' },
          { id: 'stand_ground', icon: '⚓', label: 'Stand Ground' }
        ];
        for (const st of stances) {
          const isCur = first.stance === st.id;
          const btn = this.makeCmdButton(st.icon, st.label, isCur ? 'Active' : 'Stance', false, isCur ? 'active' : '');
          btn.addEventListener('click', () => {
            this.sim.commandSetStance(Array.from(this.touch.state.unitIds), st.id);
            this.refreshSelectionPanel(true);
          });
          this.elCmdGrid.appendChild(btn);
        }

        const amBtn = this.makeCmdButton(
          '🎯',
          'Attack-Move',
          this.touch.state.attackMoveMode ? 'Tap Map' : 'Arm',
          false,
          this.touch.state.attackMoveMode ? 'active' : ''
        );
        amBtn.addEventListener('click', () => {
          this.touch.state.attackMoveMode = !this.touch.state.attackMoveMode;
          this.refreshSelectionPanel(true);
        });
        this.elCmdGrid.appendChild(amBtn);
      }
      return;
    }

    // CASE 3: Nothing Selected — Quick Town Center jump & hint
    this.elSelHeader.innerHTML = `
      <div class="sel-title">Tap a Unit or Building · Double-Tap to Select All of Type</div>
    `;
    const tc = this.sim.buildings.find((b) => b.team === 0 && b.type === 'town_center' && b.hp > 0);
    if (tc) {
      const btnTc = this.makeCmdButton('🏰', 'Town Center', 'Select & Jump', false, 'cmd-accent');
      btnTc.addEventListener('click', () => {
        this.touch.selectBuilding(tc.id);
        this.renderer.focusCameraOn(tc.x, tc.z);
      });
      this.elCmdGrid.appendChild(btnTc);
    }
    const bar = this.sim.buildings.find((b) => b.team === 0 && b.type === 'barracks' && b.complete && b.hp > 0);
    if (bar) {
      const btnBar = this.makeCmdButton('🛡️', 'Barracks', 'Train Army', false);
      btnBar.addEventListener('click', () => {
        this.touch.selectBuilding(bar.id);
        this.renderer.focusCameraOn(bar.x, bar.z);
      });
      this.elCmdGrid.appendChild(btnBar);
    }
  }

  private makeCmdButton(
    icon: string,
    label: string,
    sub: string,
    disabled: boolean,
    extraClass = ''
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.className = `cmd-btn ${extraClass} ${disabled ? 'disabled' : ''}`;
    btn.disabled = disabled;
    btn.innerHTML = `
      <span class="cmd-icon">${icon}</span>
      <span class="cmd-label">${label}</span>
      <span class="cmd-sub">${sub}</span>
    `;
    return btn;
  }
}
