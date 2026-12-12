import * as THREE from 'three';
import { AIRCRAFT_CATALOG, AIRCRAFT_LIST } from '../aircraft/AircraftCatalog';
import { Fighter } from '../aircraft/Fighter';
import { GeneratedRoster } from '../ai/RivalGenerator';
import { PooledMissile } from '../combat/ObjectPools';
import { ProgressionStore, UPGRADE_MAX_LEVEL, getUpgradeCost } from '../storage/ProgressionStore';
import {
  AircraftId,
  CaptureZoneState,
  EraFilter,
  GameModeId,
  MapId,
  MapLandmarkInfo,
  PilotScoreEntry,
  RepairRingState,
  SoloRingState,
  UpgradeLevels
} from '../types/game';
import { CityClusterSpec, MAP_LIST } from '../world/WorldMap';

export interface HudCallbacks {
  onMapChange: (mapId: MapId) => void;
  onRosterConfigChange: () => void;
  onRerollRivals: () => void;
}

export interface HudMatchSnapshot {
  mode: GameModeId;
  blueScore: number;
  redScore: number;
  matchTimeLeft: number;
  soloElapsed: number;
  soloBestTime: number | null;
  soloPassed: number;
  soloTotal: number;
  survivalWave: number;
  survivalLives: number;
  aliveHostiles: number;
  ffaLeaderKills: number;
  mapHalfSize: number;
  cities: CityClusterSpec[];
}

const MODE_LIST: Array<{ id: GameModeId; name: string; desc: string }> = [
  { id: 'tdm',             name: 'TEAM DEATHMATCH',  desc: 'Squadron dogfight • First to kill limit' },
  { id: 'air_superiority', name: 'AIR SUPERIORITY',  desc: 'Capture & hold zones A / B / C to 1000 pts' },
  { id: 'survival',        name: 'ACE SURVIVAL',     desc: 'Endless escalating waves & Ace Bosses' },
  { id: 'ace_duel',        name: 'ACE FURBALL (FFA)', desc: 'Every pilot for themselves • Up to 10 rivals' },
  { id: 'solo_run',        name: 'SOLO RING RUN',    desc: 'Scenic speed-run trip through glowing circles!' }
];

export class HudController {
  // Top bar elements
  private readonly scoreboardPillEl = document.getElementById('scoreboard-pill')!;
  private readonly hpFillEl = document.getElementById('hp-fill')!;
  private readonly hpTextEl = document.getElementById('hp-text')!;
  private readonly killFeedEl = document.getElementById('kill-feed')!;

  // Center Avionics elements
  private readonly speedValEl = document.getElementById('hud-speed')!;
  private readonly speedBadgeEl = document.getElementById('corner-badge')!;
  private readonly altValEl = document.getElementById('hud-alt')!;
  private readonly abFillEl = document.getElementById('ab-fill')!;
  private readonly heatFillEl = document.getElementById('heat-fill')!;
  private readonly horizonEl = document.getElementById('horizon-line')!;

  // Target, Lock, Lead, Offscreen, RWR
  private readonly targetBoxEl = document.getElementById('target-box')!;
  private readonly targetNameEl = document.getElementById('target-name')!;
  private readonly targetSubEl = document.getElementById('target-sub')!;
  private readonly targetDistEl = document.getElementById('target-dist')!;
  private readonly targetHpEl = document.getElementById('target-hp-fill')!;
  private readonly lockRingEl = document.getElementById('lock-ring')!;
  private readonly lockTextEl = document.getElementById('lock-text')!;
  private readonly leadEl = document.getElementById('lead-indicator')!;
  private readonly offscreenArrowEl = document.getElementById('offscreen-arrow')!;
  private readonly rwrBannerEl = document.getElementById('rwr-banner')!;
  private readonly rwrChevronEl = document.getElementById('rwr-chevron')!;
  private readonly statusToastEl = document.getElementById('status-toast')!;
  private readonly navBeaconEl = document.getElementById('nav-beacon');

  // Action buttons
  private readonly btnMissileEl = document.getElementById('btn-missile')!;
  private readonly missileCountEl = document.getElementById('missile-count')!;
  private readonly btnFlareEl = document.getElementById('btn-flare')!;
  private readonly flareCountEl = document.getElementById('flare-count')!;
  private readonly btnCannonEl = document.getElementById('btn-cannon')!;

  private readonly radarCanvas = document.getElementById('radar-canvas') as HTMLCanvasElement;
  private readonly radarCtx: CanvasRenderingContext2D;

  private readonly menuScreenEl = document.getElementById('menu-screen')!;
  private readonly hudRootEl = document.getElementById('hud-root')!;
  private readonly endScreenEl = document.getElementById('end-screen')!;

  private toastTimer = 0;
  private readonly projVec = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpDelta = new THREE.Vector3();

  constructor(
    private readonly store: ProgressionStore,
    private readonly callbacks: HudCallbacks
  ) {
    this.radarCtx = this.radarCanvas.getContext('2d')!;
    this.bindHangarTabs();
  }

  private bindHangarTabs(): void {
    const tabBtns = document.querySelectorAll<HTMLButtonElement>('[data-hangar-tab]');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.hangarTab!;
        tabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        document.querySelectorAll<HTMLElement>('.hangar-tab-pane').forEach((pane) => {
          pane.classList.toggle('hidden', pane.id !== `tab-${target}`);
        });
      });
    });

    document.getElementById('btn-reroll-rivals')?.addEventListener('click', () => {
      this.callbacks.onRerollRivals();
    });
  }

  public showMenu(): void {
    this.menuScreenEl.classList.remove('hidden');
    this.hudRootEl.classList.add('hidden');
    this.endScreenEl.classList.add('hidden');
    this.renderHangar();
  }

  public showHud(): void {
    this.menuScreenEl.classList.add('hidden');
    this.hudRootEl.classList.remove('hidden');
    this.endScreenEl.classList.add('hidden');
  }

  public showEndScreen(
    won: boolean,
    scoreSummary: string,
    entries: PilotScoreEntry[],
    rewards: { earnedCredits: number; earnedXp: number }
  ): void {
    this.hudRootEl.classList.add('hidden');
    this.endScreenEl.classList.remove('hidden');

    const titleEl = document.getElementById('end-title')!;
    titleEl.textContent = won ? 'AIR SUPERIORITY — VICTORY' : 'SORTIE COMPLETE — DEFEAT';
    titleEl.className = won ? 'end-title victory' : 'end-title defeat';

    document.getElementById('end-score')!.textContent = scoreSummary;
    document.getElementById('end-rewards')!.textContent = `+${rewards.earnedCredits} CR  |  +${rewards.earnedXp} XP`;

    const sorted = [...entries].sort((a, b) => b.kills * 100 + b.damage - (a.kills * 100 + a.damage));
    const mvpId = sorted[0]?.id;

    const tbody = document.getElementById('scoreboard-body')!;
    tbody.innerHTML = sorted
      .map(
        (e) => `
      <tr class="${e.isPlayer ? 'row-player' : ''} team-${e.team}">
        <td>${e.callsign}${e.id === mvpId ? ' <span class="mvp-tag">MVP</span>' : ''}</td>
        <td>${e.aircraftName}</td>
        <td><span class="diff-pill diff-${e.difficulty}">${e.difficulty.toUpperCase()}</span> <span class="arch-mini">${e.archetype.toUpperCase()}</span></td>
        <td>${e.kills}</td>
        <td>${e.assists}</td>
        <td>${e.deaths}</td>
        <td>${e.damage}</td>
      </tr>`
      )
      .join('');
  }

  public renderHangar(): void {
    const save = this.store.get();
    document.getElementById('pilot-rank')!.textContent = `RANK ${this.store.getPilotRank()}`;
    document.getElementById('pilot-credits')!.textContent = `${save.credits} CR`;
    document.getElementById('pilot-career')!.textContent = `${save.totalWins}W/${save.matchesPlayed}M • ${save.totalKills} KILLS • WAVE ${save.bestSurvivalWave}`;

    // 1. Theater / Map Selector
    const mapGrid = document.getElementById('map-selector')!;
    mapGrid.innerHTML = MAP_LIST.map(
      (m) => `
      <button class="sel-card ${save.selectedMap === m.id ? 'selected' : ''}" data-map="${m.id}">
        <div class="sel-title">${m.name}</div>
        <div class="sel-sub">${m.subtitle}</div>
      </button>`
    ).join('');
    mapGrid.querySelectorAll<HTMLButtonElement>('[data-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.map as MapId;
        this.store.setSelectedMap(id);
        this.callbacks.onMapChange(id);
        this.renderHangar();
      });
    });

    // 2. Game Mode Selector
    const modeGrid = document.getElementById('mode-selector')!;
    modeGrid.innerHTML = MODE_LIST.map(
      (m) => `
      <button class="sel-card ${save.selectedMode === m.id ? 'selected' : ''}" data-mode="${m.id}">
        <div class="sel-title">${m.name}</div>
        <div class="sel-sub">${m.desc}</div>
      </button>`
    ).join('');
    modeGrid.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.mode as GameModeId;
        this.store.setSelectedMode(id);
        this.callbacks.onRosterConfigChange();
        this.renderHangar();
      });
    });

    // 3. Squad Size & Era Filter Pills
    const scaleRow = document.getElementById('scale-pills')!;
    const sizes: Array<4 | 6 | 8> = [4, 6, 8];
    scaleRow.innerHTML = sizes
      .map((s) => {
        const label = save.selectedMode === 'ace_duel' ? `${s === 4 ? 6 : s === 6 ? 8 : 10} RIVALS` : `${s}v${s}`;
        return `<button class="pill-btn ${save.squadSize === s ? 'selected' : ''}" data-size="${s}">${label}</button>`;
      })
      .join('');
    scaleRow.querySelectorAll<HTMLButtonElement>('[data-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.store.setSquadSize(Number(btn.dataset.size) as 4 | 6 | 8);
        this.callbacks.onRosterConfigChange();
        this.renderHangar();
      });
    });

    const eraRow = document.getElementById('era-pills')!;
    const eras: Array<{ id: EraFilter; label: string }> = [
      { id: 'mixed', label: 'ALL ERAS' },
      { id: 'modern', label: 'MODERN JETS' },
      { id: 'vintage', label: 'WWII & COLD WAR' },
      { id: 'drone', label: 'DRONES' },
      { id: 'special', label: 'HELI / ZEPPELIN / SHUTTLE' }
    ];
    eraRow.innerHTML = eras
      .map(
        (e) =>
          `<button class="pill-btn ${save.eraFilter === e.id ? 'selected' : ''}" data-era="${e.id}">${e.label}</button>`
      )
      .join('');
    eraRow.querySelectorAll<HTMLButtonElement>('[data-era]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.store.setEraFilter(btn.dataset.era as EraFilter);
        this.callbacks.onRosterConfigChange();
        this.renderHangar();
      });
    });

    // 4. Aircraft Fleet Selector (7 Blender Models)
    const fleetGrid = document.getElementById('fleet-selector')!;
    fleetGrid.innerHTML = AIRCRAFT_LIST.map(
      (a) => `
      <button class="fleet-card ${save.selectedAircraft === a.id ? 'selected' : ''}" data-aircraft="${a.id}">
        <div class="fleet-head">
          <span class="fleet-name">${a.name}</span>
          <span class="era-tag era-${a.era}">${a.era.toUpperCase()} • ${a.year}</span>
        </div>
        <div class="fleet-role">${a.role}</div>
        <div class="fleet-stats">
          <span>SPD ${Math.round(a.maxAfterburnerSpeed * 1.94)}KTS</span>
          <span>AGI ${(a.agility * 100).toFixed(0)}</span>
          <span>MSL ${a.maxMissiles}</span>
          <span>HP ${a.baseHp}</span>
        </div>
      </button>`
    ).join('');
    fleetGrid.querySelectorAll<HTMLButtonElement>('[data-aircraft]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.store.setSelectedAircraft(btn.dataset.aircraft as AircraftId);
        this.renderHangar();
      });
    });

    // 5. Airframe Upgrades Tab
    const keys: Array<{ key: keyof UpgradeLevels; label: string; desc: string }> = [
      { key: 'armor', label: 'AIRFRAME ARMOR', desc: '+18 Max HP / lvl' },
      { key: 'engine', label: 'THRUST & AGILITY', desc: '+14 AB Speed / lvl' },
      { key: 'cannon', label: 'ROTARY COOLING', desc: '+DMG & Cool Rate' },
      { key: 'seeker', label: 'IR SEEKER SUITE', desc: 'Faster Lock & Range' }
    ];
    const grid = document.getElementById('upgrade-grid')!;
    grid.innerHTML = keys
      .map(({ key, label, desc }) => {
        const lvl = save.upgrades[key];
        const maxed = lvl >= UPGRADE_MAX_LEVEL;
        const cost = getUpgradeCost(lvl);
        const canAfford = !maxed && save.credits >= cost;
        return `
        <div class="upgrade-card">
          <div class="upg-top">
            <span class="upg-title">${label}</span>
            <span class="upg-lvl">LV ${lvl}/${UPGRADE_MAX_LEVEL}</span>
          </div>
          <div class="upg-desc">${desc}</div>
          <button class="upg-btn ${canAfford ? 'ready' : ''}" data-upgrade="${key}" ${canAfford ? '' : 'disabled'}>
            ${maxed ? 'MAXED' : `UPGRADE (${cost} CR)`}
          </button>
        </div>`;
      })
      .join('');
    grid.querySelectorAll<HTMLButtonElement>('[data-upgrade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.upgrade as keyof UpgradeLevels;
        if (this.store.purchaseUpgrade(k)) this.renderHangar();
      });
    });

    (document.getElementById('opt-autolevel') as HTMLInputElement).checked = save.autoLevel;
    (document.getElementById('opt-invert') as HTMLInputElement).checked = save.invertPitch;
    (document.getElementById('opt-mute') as HTMLInputElement).checked = save.muted;
  }

  /** Renders the live match-generated Rival Roster showing each enemy's Aircraft, Difficulty & AI Personality */
  public renderRivalRoster(roster: GeneratedRoster, mode: GameModeId): void {
    const list = document.getElementById('rival-roster-list');
    if (!list) return;
    const countLabel = document.getElementById('rival-count-label');
    if (countLabel) {
      countLabel.textContent = `${roster.enemies.length} RIVALS (${mode.replace('_', ' ').toUpperCase()})`;
    }

    list.innerHTML = roster.enemies
      .map((r) => {
        const spec = AIRCRAFT_CATALOG[r.aircraftId];
        return `
        <div class="rival-chip ${r.isBoss ? 'boss' : ''}">
          <span class="rv-name">${r.callsign}</span>
          <span class="rv-craft">${spec.shortName}</span>
          <span class="diff-pill diff-${r.difficulty}">${r.difficulty.toUpperCase()}</span>
          <span class="arch-mini">${r.archetype.toUpperCase()}</span>
        </div>`;
      })
      .join('');
  }

  public showToast(text: string, type: 'info' | 'warn' | 'good' = 'info', duration = 1.8): void {
    this.statusToastEl.textContent = text;
    this.statusToastEl.className = `status-toast visible ${type}`;
    this.toastTimer = duration;
  }

  public pushKillFeed(text: string, isBlueEvent: boolean): void {
    const item = document.createElement('div');
    item.className = `kill-item ${isBlueEvent ? 'blue' : 'red'}`;
    item.textContent = text;
    this.killFeedEl.prepend(item);
    while (this.killFeedEl.children.length > 4) this.killFeedEl.lastChild?.remove();
    window.setTimeout(() => item.remove(), 5000);
  }

  public update(
    dt: number,
    camera: THREE.PerspectiveCamera,
    player: Fighter,
    fighters: Fighter[],
    rings: RepairRingState[],
    zones: CaptureZoneState[],
    soloRings: SoloRingState[],
    activeSoloRing: SoloRingState | null,
    landmarks: MapLandmarkInfo[],
    missiles: PooledMissile[],
    incomingMissile: PooledMissile | null,
    leadPointWorld: THREE.Vector3 | null,
    snap: HudMatchSnapshot
  ): void {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.statusToastEl.classList.remove('visible');
    }

    const mins = Math.floor(Math.max(0, snap.matchTimeLeft) / 60);
    const secs = Math.floor(Math.max(0, snap.matchTimeLeft) % 60);
    const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    if (snap.mode === 'solo_run') {
      const sm = Math.floor(snap.soloElapsed / 60);
      const ss = (snap.soloElapsed % 60).toFixed(1).padStart(4, '0');
      const bestStr = snap.soloBestTime !== null ? ` • BEST ${Math.floor(snap.soloBestTime / 60)}:${(snap.soloBestTime % 60).toFixed(1).padStart(4, '0')}` : '';
      this.scoreboardPillEl.innerHTML = `<span class="team-tag blue">RINGS <strong>${snap.soloPassed}/${snap.soloTotal}</strong></span><span class="match-timer">${sm}:${ss}${bestStr}</span>`;
    } else if (snap.mode === 'air_superiority') {
      const zHtml = zones
        .map((z) => `<span class="zone-dot zone-${z.owner}">${z.id}</span>`)
        .join('');
      this.scoreboardPillEl.innerHTML = `<span class="team-tag blue">BLU <strong>${snap.blueScore}</strong></span><span class="zone-strip">${zHtml}</span><span class="match-timer">${timeStr}</span><span class="team-tag red"><strong>${snap.redScore}</strong> RED</span>`;
    } else if (snap.mode === 'survival') {
      this.scoreboardPillEl.innerHTML = `<span class="team-tag blue">WAVE <strong>${snap.survivalWave}</strong></span><span class="match-timer">LIVES: ${snap.survivalLives}</span><span class="team-tag red">HOSTILES <strong>${snap.aliveHostiles}</strong></span>`;
    } else if (snap.mode === 'ace_duel') {
      this.scoreboardPillEl.innerHTML = `<span class="team-tag blue">YOU <strong>${player.kills}/12</strong></span><span class="match-timer">${timeStr}</span><span class="team-tag red">LEAD <strong>${snap.ffaLeaderKills}</strong></span>`;
    } else {
      this.scoreboardPillEl.innerHTML = `<span class="team-tag blue">BLUE <strong>${String(snap.blueScore).padStart(2, '0')}</strong></span><span class="match-timer">${timeStr}</span><span class="team-tag red"><strong>${String(snap.redScore).padStart(2, '0')}</strong> RED</span>`;
    }

    const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
    this.hpFillEl.style.width = `${hpPct.toFixed(1)}%`;
    this.hpFillEl.classList.toggle('low', hpPct < 35);
    this.hpTextEl.textContent = `${player.spec.shortName} • ${Math.ceil(player.hp)}/${player.maxHp}`;

    this.speedValEl.textContent = `${Math.round(player.speed * 1.944)}`;
    this.speedBadgeEl.classList.toggle('active', player.isAtCornerSpeed());
    this.altValEl.textContent = `${Math.max(0, Math.round(player.position.y))}`;

    this.abFillEl.style.height = `${player.afterburnerFuel.toFixed(0)}%`;
    this.heatFillEl.style.width = `${(player.cannonHeat * 100).toFixed(0)}%`;
    this.heatFillEl.classList.toggle('overheat', player.cannonOverheated);
    this.btnCannonEl.classList.toggle('overheated', player.cannonOverheated);

    player.getRight(this.tmpRight);
    const bankAngleRad = Math.asin(THREE.MathUtils.clamp(this.tmpRight.y, -1, 1));
    this.horizonEl.style.transform = `translate(-50%, -50%) rotate(${(-bankAngleRad * 57.3).toFixed(1)}deg)`;

    this.missileCountEl.textContent = String(player.missiles);
    this.btnMissileEl.classList.toggle('locked', player.missiles > 0 && player.lockProgress >= 0.99);

    this.flareCountEl.textContent = String(player.flares);
    this.btnFlareEl.classList.toggle('alert', incomingMissile !== null && player.flares > 0);
    this.btnFlareEl.classList.toggle('cooling', player.flareCooldown > 0 || player.flares <= 0);

    if (!player.alive) {
      this.showToast(`AIRCRAFT LOST — RESPAWNING IN ${Math.ceil(player.respawnTimer)}s`, 'warn', 0.25);
    }

    this.updateTargetAvionics(camera, player, leadPointWorld, activeSoloRing);
    this.updateRwr(player, incomingMissile);
    this.updateNavBeacon(player, landmarks, snap.cities, activeSoloRing);
    this.renderRadar(player, fighters, rings, zones, soloRings, activeSoloRing, landmarks, missiles, snap.mode === 'ace_duel', snap.mapHalfSize);
  }

  private updateNavBeacon(
    player: Fighter,
    landmarks: MapLandmarkInfo[],
    cities: CityClusterSpec[],
    activeSoloRing: SoloRingState | null
  ): void {
    if (!this.navBeaconEl) return;
    if (activeSoloRing) {
      const dist = Math.hypot(activeSoloRing.position.x - player.position.x, activeSoloRing.position.z - player.position.z);
      this.navBeaconEl.classList.remove('hidden');
      this.navBeaconEl.textContent = `NEXT RING #${activeSoloRing.index + 1}: ${activeSoloRing.label} (${(dist / 1000).toFixed(1)} KM)`;
      return;
    }
    let bestName = '';
    let bestDist = Infinity;

    for (const lm of landmarks) {
      const d = Math.hypot(lm.x - player.position.x, lm.z - player.position.z);
      if (d < bestDist) {
        bestDist = d;
        bestName = lm.name;
      }
    }
    for (const c of cities) {
      const d = Math.hypot(c.x - player.position.x, c.z - player.position.z);
      if (d < bestDist * 0.72) {
        bestDist = d;
        bestName = c.name;
      }
    }

    if (!bestName) {
      this.navBeaconEl.classList.add('hidden');
      return;
    }
    this.navBeaconEl.classList.remove('hidden');
    const km = (bestDist / 1000).toFixed(1);
    this.navBeaconEl.textContent = bestDist < 550 ? `OVER: ${bestName}` : `NAV: ${bestName} (${km} KM)`;
  }

  private updateTargetAvionics(
    camera: THREE.PerspectiveCamera,
    player: Fighter,
    leadPointWorld: THREE.Vector3 | null,
    activeSoloRing: SoloRingState | null
  ): void {
    // In Solo Ring Run mode, guide the player directly to the active golden checkpoint ring!
    if (activeSoloRing && player.alive) {
      const w = window.visualViewport?.width ?? window.innerWidth;
      const h = window.visualViewport?.height ?? window.innerHeight;
      const dist = Math.round(player.position.distanceTo(activeSoloRing.position));

      this.projVec.copy(activeSoloRing.position).project(camera);
      const isBehind = this.projVec.z > 1.0;
      let sx = (this.projVec.x * 0.5 + 0.5) * w;
      let sy = (-this.projVec.y * 0.5 + 0.5) * h;
      const margin = 44;
      const onScreen = !isBehind && sx >= margin && sx <= w - margin && sy >= margin && sy <= h - margin;

      this.lockRingEl.classList.add('hidden');
      this.leadEl.classList.add('hidden');

      if (onScreen) {
        this.offscreenArrowEl.classList.add('hidden');
        this.targetBoxEl.classList.remove('hidden');
        this.targetBoxEl.classList.add('solo-marker');
        this.targetBoxEl.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
        this.targetNameEl.textContent = `RING #${activeSoloRing.index + 1}`;
        this.targetSubEl.textContent = activeSoloRing.label;
        this.targetDistEl.textContent = dist >= 1000 ? `${(dist / 1000).toFixed(1)}KM` : `${dist}M`;
        this.targetHpEl.style.width = '100%';
      } else {
        this.targetBoxEl.classList.add('hidden');
        this.offscreenArrowEl.classList.remove('hidden');
        if (isBehind) {
          sx = w - sx;
          sy = h - sy;
        }
        const cx = w * 0.5;
        const cy = h * 0.5;
        const angle = Math.atan2(sy - cy, sx - cx);
        const px = cx + Math.cos(angle) * (w * 0.42);
        const py = cy + Math.sin(angle) * (h * 0.38);
        this.offscreenArrowEl.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) rotate(${(angle * 57.3 + 90).toFixed(1)}deg)`;
      }
      return;
    }

    this.targetBoxEl.classList.remove('solo-marker');
    const target = player.lockedTarget;
    if (!player.alive || !target || !target.alive) {
      this.targetBoxEl.classList.add('hidden');
      this.lockRingEl.classList.add('hidden');
      this.leadEl.classList.add('hidden');
      this.offscreenArrowEl.classList.add('hidden');
      return;
    }

    const w = window.visualViewport?.width ?? window.innerWidth;
    const h = window.visualViewport?.height ?? window.innerHeight;
    const dist = Math.round(player.position.distanceTo(target.position));

    this.projVec.copy(target.position).project(camera);
    const isBehind = this.projVec.z > 1.0;
    let sx = (this.projVec.x * 0.5 + 0.5) * w;
    let sy = (-this.projVec.y * 0.5 + 0.5) * h;

    const margin = 44;
    const onScreen = !isBehind && sx >= margin && sx <= w - margin && sy >= margin && sy <= h - margin;

    if (onScreen) {
      this.offscreenArrowEl.classList.add('hidden');
      this.targetBoxEl.classList.remove('hidden');
      this.targetBoxEl.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
      this.targetNameEl.textContent = `${target.callsign} [${target.spec.shortName}]`;
      this.targetSubEl.textContent = `${target.difficulty.toUpperCase()} • ${target.archetype.toUpperCase()}`;
      this.targetDistEl.textContent = `${dist}M`;
      this.targetHpEl.style.width = `${Math.max(0, (target.hp / target.maxHp) * 100).toFixed(0)}%`;

      if (player.lockProgress > 0.03) {
        this.lockRingEl.classList.remove('hidden');
        const scale = 1.65 - player.lockProgress * 0.65;
        const rot = (1 - player.lockProgress) * 120;
        this.lockRingEl.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) scale(${scale.toFixed(2)}) rotate(${rot.toFixed(1)}deg)`;
        const locked = player.lockProgress >= 0.99;
        this.lockRingEl.classList.toggle('locked', locked);
        this.lockTextEl.textContent = locked ? 'LOCK' : `${Math.round(player.lockProgress * 100)}%`;
      } else {
        this.lockRingEl.classList.add('hidden');
      }
    } else {
      this.targetBoxEl.classList.add('hidden');
      this.lockRingEl.classList.add('hidden');
      this.offscreenArrowEl.classList.remove('hidden');

      if (isBehind) {
        sx = w - sx;
        sy = h - sy;
      }
      const cx = w * 0.5;
      const cy = h * 0.5;
      const angle = Math.atan2(sy - cy, sx - cx);
      const px = cx + Math.cos(angle) * (w * 0.42);
      const py = cy + Math.sin(angle) * (h * 0.38);
      this.offscreenArrowEl.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) rotate(${(angle * 57.3 + 90).toFixed(1)}deg)`;
    }

    if (leadPointWorld && dist < 940) {
      this.projVec.copy(leadPointWorld).project(camera);
      if (this.projVec.z <= 1.0) {
        const lx = (this.projVec.x * 0.5 + 0.5) * w;
        const ly = (-this.projVec.y * 0.5 + 0.5) * h;
        this.leadEl.classList.remove('hidden');
        this.leadEl.style.transform = `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px)`;
      } else {
        this.leadEl.classList.add('hidden');
      }
    } else {
      this.leadEl.classList.add('hidden');
    }
  }

  private updateRwr(player: Fighter, incoming: PooledMissile | null): void {
    if (!player.alive || !incoming) {
      this.rwrBannerEl.classList.add('hidden');
      this.rwrChevronEl.classList.add('hidden');
      return;
    }

    const dist = Math.round(incoming.position.distanceTo(player.position));
    this.rwrBannerEl.classList.remove('hidden');
    this.rwrBannerEl.textContent = `INCOMING MISSILE — ${dist}M`;

    player.getForward(this.tmpForward);
    player.getRight(this.tmpRight);
    this.tmpDelta.subVectors(incoming.position, player.position).normalize();
    const angleRad = Math.atan2(this.tmpDelta.dot(this.tmpRight), this.tmpDelta.dot(this.tmpForward));

    this.rwrChevronEl.classList.remove('hidden');
    this.rwrChevronEl.style.transform = `translate(-50%, -50%) rotate(${(angleRad * 57.3).toFixed(1)}deg)`;
  }

  private renderRadar(
    player: Fighter,
    fighters: Fighter[],
    rings: RepairRingState[],
    zones: CaptureZoneState[],
    soloRings: SoloRingState[],
    activeSoloRing: SoloRingState | null,
    landmarks: MapLandmarkInfo[],
    missiles: PooledMissile[],
    ffaMode: boolean,
    mapHalfSize: number
  ): void {
    const ctx = this.radarCtx;
    const size = this.radarCanvas.width;
    const half = size * 0.5;
    const radarRange = Math.max(2200, Math.min(7200, mapHalfSize * 0.55));

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(4, 20, 30, 0.76)';
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(57, 255, 136, 0.25)';
    ctx.lineWidth = 1;
    for (const r of [half * 0.45, half - 2]) {
      ctx.beginPath();
      ctx.arc(half, half, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(half, 3);
    ctx.lineTo(half, size - 3);
    ctx.moveTo(3, half);
    ctx.lineTo(size - 3, half);
    ctx.stroke();

    ctx.fillStyle = 'rgba(0, 229, 255, 0.10)';
    ctx.beginPath();
    ctx.moveTo(half, half);
    ctx.arc(half, half, half - 2, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    player.getForward(this.tmpForward);
    const heading = Math.atan2(this.tmpForward.x, -this.tmpForward.z);
    const cosH = Math.cos(heading);
    const sinH = Math.sin(heading);

    const project = (wx: number, wz: number): [number, number] => {
      const dx = wx - player.position.x;
      const dz = wz - player.position.z;
      const rx = dx * cosH + dz * sinH;
      const ry = -dx * sinH + dz * cosH;
      const scale = (half - 7) / radarRange;
      let px = rx * scale;
      let py = ry * scale;
      const mag = Math.hypot(px, py);
      if (mag > half - 7) {
        px = (px / mag) * (half - 7);
        py = (py / mag) * (half - 7);
      }
      return [half + px, half + py];
    };

    // Map Landmarks (subtle cyan square + short city code)
    ctx.font = '7px monospace';
    for (const lm of landmarks) {
      const [lx, ly] = project(lm.x, lm.z);
      ctx.fillStyle = 'rgba(148, 220, 255, 0.75)';
      ctx.fillRect(lx - 1.5, ly - 1.5, 3, 3);
      ctx.fillStyle = 'rgba(186, 236, 255, 0.65)';
      ctx.fillText(lm.name.slice(0, 4), lx + 3, ly + 2);
    }

    // Air Superiority Capture Zones
    for (const z of zones) {
      const [zx, zy] = project(z.position.x, z.position.z);
      ctx.strokeStyle = z.owner === 'blue' ? '#00e5ff' : z.owner === 'red' ? '#ff3b5c' : '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(zx, zy, 5.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fillText(z.id, zx - 2.5, zy + 2.5);
    }

    // Solo Ring Run Checkpoints on Radar (gold active ring + cyan next rings)
    for (const sr of soloRings) {
      if (sr.passed) continue;
      const [sx, sy] = project(sr.position.x, sr.position.z);
      const isAct = sr === activeSoloRing;
      ctx.strokeStyle = isAct ? '#ffbe0b' : 'rgba(0, 229, 255, 0.55)';
      ctx.lineWidth = isAct ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.arc(sx, sy, isAct ? 5.2 : 3.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Repair Rings
    for (const ring of rings) {
      if (!ring.active) continue;
      const [rx, ry] = project(ring.position.x, ring.position.z);
      ctx.strokeStyle = '#39ff88';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Fighters
    for (const f of fighters) {
      if (!f.alive || f.isPlayer) continue;
      const [fx, fy] = project(f.position.x, f.position.z);
      const isTarget = f === player.lockedTarget;
      const isEnemy = ffaMode || f.team === 'red';

      ctx.fillStyle = f.isBoss ? '#ffbe0b' : isEnemy ? '#ff3b5c' : '#00e5ff';
      if (isTarget) {
        ctx.strokeStyle = '#ffbe0b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(fx, fy - 5);
        ctx.lineTo(fx + 5, fy);
        ctx.lineTo(fx, fy + 5);
        ctx.lineTo(fx - 5, fy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(fx, fy, f.isBoss ? 3.8 : 2.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Active Missiles
    ctx.fillStyle = '#ffbe0b';
    for (const m of missiles) {
      if (!m.active) continue;
      const [mx, my] = project(m.position.x, m.position.z);
      ctx.fillRect(mx - 1.5, my - 1.5, 3, 3);
    }

    // Player Chevron
    ctx.fillStyle = '#39ff88';
    ctx.beginPath();
    ctx.moveTo(half, half - 5);
    ctx.lineTo(half + 4, half + 4);
    ctx.lineTo(half, half + 2);
    ctx.lineTo(half - 4, half + 4);
    ctx.closePath();
    ctx.fill();
  }
}
