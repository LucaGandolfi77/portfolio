import * as THREE from 'three';
import { AIRCRAFT_CATALOG, AIRCRAFT_LIST } from '../aircraft/AircraftCatalog';
import { LOADOUT_LIST } from '../aircraft/Loadouts';
import { Fighter } from '../aircraft/Fighter';
import { GeneratedRoster } from '../ai/RivalGenerator';
import { PooledMissile } from '../combat/ObjectPools';
import { ProgressionStore, UPGRADE_MAX_LEVEL, getUpgradeCost } from '../storage/ProgressionStore';
import {
  AircraftId,
  CaptureZoneState,
  EraFilter,
  GameModeId,
  LoadoutId,
  MapId,
  MapLandmarkInfo,
  MapSizeId,
  PilotScoreEntry,
  RepairRingState,
  SoloRingState,
  UpgradeLevels,
  WeatherId
} from '../types/game';
import {
  CAMPAIGN_MISSIONS,
  SPECIAL_MISSIONS,
  getDailySortie,
  getNextMission,
  isMissionUnlocked
} from '../game/Campaign';
import { WEATHER_LIST } from '../world/Weather';
import { CityClusterSpec, MAP_LIST, MAP_SIZE_OPTIONS, getMapSizeKm } from '../world/WorldMap';

export interface HudCallbacks {
  onMapChange: (mapId: MapId) => void;
  onMapSizeChange: (sizeId: MapSizeId) => void;
  onWeatherChange: (weatherId: WeatherId) => void;
  onRosterConfigChange: () => void;
  onRerollRivals: () => void;
  onStartDaily: () => void;
  onStartCampaignMission: (id: string) => void;
  onStartArcade: () => void;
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
  gearDown: boolean;
  ecmActive: boolean;
  ecmCooldown: number;
  samWarning: { position: THREE.Vector3; name: string } | null;
  samSites: Array<{ x: number; z: number; active: boolean }>;
  campaignLabel: string | null;
  arcadeScore: number;
  arcadeCombo: number;
  arcadeBest: number;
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
  private readonly mapLabelsEl = document.getElementById('map-labels') as HTMLDivElement | null;

  private readonly menuScreenEl = document.getElementById('menu-screen')!;
  private readonly hudRootEl = document.getElementById('hud-root')!;
  private readonly endScreenEl = document.getElementById('end-screen')!;

  private toastTimer = 0;
  private readonly projVec = new THREE.Vector3();
  private readonly labelVec = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpDelta = new THREE.Vector3();
  private cityLabelSource: CityClusterSpec[] | null = null;
  private cityLabelNodes: Array<{ el: HTMLDivElement; city: CityClusterSpec }> = [];
  private labelCandidates: Array<{
    el: HTMLDivElement;
    sx: number;
    sy: number;
    alpha: number;
    priority: number;
    width: number;
    height: number;
  }> = [];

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
    if (scoreSummary.includes('ARCADE')) {
      titleEl.textContent = 'ARCADE BLITZ — COMPLETE';
    } else if (scoreSummary.includes('MISSION COMPLETE')) {
      titleEl.textContent = 'GRAND TOUR — MISSION COMPLETE';
    } else if (scoreSummary.includes('MISSION FAILED')) {
      titleEl.textContent = 'GRAND TOUR — MISSION FAILED';
    } else if (scoreSummary.includes('DAILY')) {
      titleEl.textContent = won ? 'DAILY SORTIE — COMPLETE' : 'DAILY SORTIE — FAILED';
    } else {
      titleEl.textContent = won ? 'AIR SUPERIORITY — VICTORY' : 'SORTIE COMPLETE — DEFEAT';
    }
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
    const campaignDone = CAMPAIGN_MISSIONS.filter((m) => save.campaign.completed.includes(m.id)).length;
    document.getElementById('pilot-career')!.textContent =
      `${save.totalWins}W/${save.matchesPlayed}M • ${save.totalKills} KILLS • TOUR ${campaignDone}/16 • LANDINGS ${save.landings}`;

    // 1. Theater / Map Selector
    const mapGrid = document.getElementById('map-selector')!;
    mapGrid.innerHTML = MAP_LIST.map((m) => {
      const km = getMapSizeKm(m.id, save.selectedMapSize);
      const title = m.name.replace(/\([^)]*\)/, `(${km}×${km} km)`);
      return `
      <button class="sel-card ${save.selectedMap === m.id ? 'selected' : ''}" data-map="${m.id}">
        <div class="sel-title">${title}</div>
        <div class="sel-sub">${m.subtitle}</div>
      </button>`;
    }).join('');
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
      { id: 'special', label: 'HELI / SPACE / SPECIAL' }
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

    const weatherRow = document.getElementById('weather-pills');
    if (weatherRow) {
      weatherRow.innerHTML = WEATHER_LIST.map(
        (w) =>
          `<button class="pill-btn ${save.selectedWeather === w.id ? 'selected' : ''}" data-weather="${w.id}" title="${w.desc}">${w.name}</button>`
      ).join('');
      weatherRow.querySelectorAll<HTMLButtonElement>('[data-weather]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.weather as WeatherId;
          this.store.setSelectedWeather(id);
          this.callbacks.onWeatherChange(id);
          this.renderHangar();
        });
      });
    }

    const sizeRow = document.getElementById('size-pills');
    if (sizeRow) {
      sizeRow.innerHTML = MAP_SIZE_OPTIONS.map(
        (option) =>
          `<button class="pill-btn ${save.selectedMapSize === option.id ? 'selected' : ''}" data-map-size="${option.id}" title="${option.desc}">${option.name}</button>`
      ).join('');
      sizeRow.querySelectorAll<HTMLButtonElement>('[data-map-size]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.mapSize as MapSizeId;
          this.store.setSelectedMapSize(id);
          this.callbacks.onMapSizeChange(id);
          this.renderHangar();
        });
      });
    }

    this.renderTour();
    this.renderArcadePanel();

    // 4. Aircraft Fleet Selector (35 Blender Models)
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

    const loadoutRow = document.getElementById('loadout-selector');
    if (loadoutRow) {
      loadoutRow.innerHTML = LOADOUT_LIST.map(
        (loadout) =>
          `<button class="pill-btn ${save.selectedLoadout === loadout.id ? 'selected' : ''}" data-loadout="${loadout.id}" title="${loadout.desc}">${loadout.name}</button>`
      ).join('');
      loadoutRow.querySelectorAll<HTMLButtonElement>('[data-loadout]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.store.setSelectedLoadout(btn.dataset.loadout as LoadoutId);
          this.renderHangar();
        });
      });
    }
    const loadoutDesc = document.getElementById('loadout-desc');
    if (loadoutDesc) {
      loadoutDesc.textContent =
        LOADOUT_LIST.find((loadout) => loadout.id === save.selectedLoadout)?.desc ?? '';
    }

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
    const dayNightOpt = document.getElementById('opt-daynight') as HTMLInputElement | null;
    if (dayNightOpt) dayNightOpt.checked = save.dayNightCycle;
  }

  private renderArcadePanel(): void {
    const panel = document.getElementById('arcade-panel');
    if (!panel) return;
    const save = this.store.get();
    const arcadeKm = getMapSizeKm('italy', 'standard');
    panel.innerHTML = `
      <div class="arcade-hero">
        <div class="tour-kicker">STANDALONE MOBILE MODE</div>
        <h2 class="arcade-title">ARCADE BLITZ</h2>
        <p class="arcade-copy">90 second score attack. Instant action, auto-level, auto-target and aim assist. Four easy hostiles, no SAM, no weather, no setup.</p>
        <div class="arcade-facts">
          <span>ITALY ${arcadeKm}×${arcadeKm}</span><span>4 HOSTILES</span><span>AUTO-AIM</span><span>NO SAM</span>
        </div>
        <div class="arcade-best">BEST SCORE <strong>${save.bestArcadeScore || '—'}</strong></div>
        <div class="arcade-actions">
          <button class="btn-primary" data-start-arcade>PLAY ARCADE</button>
          <a class="btn-secondary small-btn arcade-link" href="./arcade.html" target="_blank" rel="noopener">OPEN STANDALONE</a>
        </div>
        <div class="arcade-controls">Touch: left stick • AB boost • GUN fire • MSL missile • FLR flares • TGT target</div>
      </div>`;
    panel.querySelector<HTMLButtonElement>('[data-start-arcade]')?.addEventListener('click', () => {
      this.callbacks.onStartArcade();
    });
  }

  private renderTour(): void {
    const save = this.store.get();
    const daily = getDailySortie();
    const dailyWeather = WEATHER_LIST.find((w) => w.id === daily.weather) ?? WEATHER_LIST[0];
    const dailyEl = document.getElementById('daily-card');
    if (dailyEl) {
      dailyEl.innerHTML = `
        <div class="tour-kicker">DAILY SORTIE • ${daily.dateKey}</div>
        <div class="tour-title">${daily.title}</div>
        <div class="tour-meta">${daily.mapId.toUpperCase()} • ${daily.mode.replace('_', ' ').toUpperCase()} • ${dailyWeather.name}</div>
        <div class="tour-meta">BEST ${save.daily.bestScore || '—'} • STREAK ${save.daily.streak}</div>
        <button class="btn-primary small-btn" data-daily>FLY TODAY'S SORTIE</button>`;
      dailyEl.querySelector<HTMLButtonElement>('[data-daily]')?.addEventListener('click', () => {
        this.store.setSelectedMap(daily.mapId);
        this.store.setSelectedMode(daily.mode);
        this.store.setSelectedWeather(daily.weather);
        this.callbacks.onStartDaily();
      });
    }

    const progress = save.campaign;
    const next = getNextMission(progress);
    const campaignDone = CAMPAIGN_MISSIONS.filter((m) => progress.completed.includes(m.id)).length;
    const progressEl = document.getElementById('tour-progress');
    if (progressEl) {
      progressEl.textContent = `${campaignDone} / ${CAMPAIGN_MISSIONS.length} MISSIONS COMPLETE${
        next ? ` • NEXT: ${next.title}` : ' • GRAND TOUR COMPLETE'
      }`;
    }

    const specialEl = document.getElementById('special-missions');
    if (specialEl) {
      specialEl.innerHTML = SPECIAL_MISSIONS.map((mission, idx) => {
        const complete = progress.completed.includes(mission.id);
        const aircraft = mission.requiredAircraft ? AIRCRAFT_CATALOG[mission.requiredAircraft].shortName : '';
        const loadout = mission.requiredLoadout ? mission.requiredLoadout.toUpperCase() : '';
        return `
          <button class="tour-card ${complete ? 'complete' : 'available'}" data-special="${mission.id}">
            <span class="tour-no">S${idx + 1}</span>
            <span class="tour-body">
              <span class="tour-title">${mission.title}</span>
              <span class="tour-meta">${aircraft} • ${loadout} • ${mission.mapId.toUpperCase()} • ${mission.weather.toUpperCase()}</span>
              <span class="tour-brief">${mission.brief}</span>
            </span>
            <span class="tour-status">${complete ? '✓ COMPLETE' : 'AVAILABLE'}</span>
          </button>`;
      }).join('');
      specialEl.querySelectorAll<HTMLButtonElement>('[data-special]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.callbacks.onStartCampaignMission(btn.dataset.special!);
        });
      });
    }

    const grid = document.getElementById('campaign-missions');
    if (!grid) return;
    grid.innerHTML = CAMPAIGN_MISSIONS.map((mission) => {
      const complete = progress.completed.includes(mission.id);
      const unlocked = isMissionUnlocked(mission, progress);
      const status = complete ? '✓ COMPLETE' : unlocked ? 'AVAILABLE' : 'LOCKED';
      return `
        <button class="tour-card ${complete ? 'complete' : unlocked ? 'available' : 'locked'}"
          data-mission="${mission.id}" ${unlocked ? '' : 'disabled'}>
          <span class="tour-no">${String(mission.index + 1).padStart(2, '0')}</span>
          <span class="tour-body">
            <span class="tour-title">${mission.title}</span>
            <span class="tour-meta">${mission.mapId.toUpperCase()} • ${mission.mode.replace('_', ' ').toUpperCase()} • ${mission.weather.toUpperCase()}</span>
            <span class="tour-brief">${mission.brief}</span>
          </span>
          <span class="tour-status">${status}</span>
        </button>`;
    }).join('');
    grid.querySelectorAll<HTMLButtonElement>('[data-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onStartCampaignMission(btn.dataset.mission!);
      });
    });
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

    if (snap.mode === 'arcade') {
      this.scoreboardPillEl.innerHTML = `<span class="team-tag blue">SCORE <strong>${String(snap.arcadeScore).padStart(5, '0')}</strong></span><span class="match-timer">x${snap.arcadeCombo} COMBO • ${timeStr}</span>`;
    } else if (snap.mode === 'solo_run') {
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

    document.getElementById('btn-gear')?.classList.toggle('active', snap.gearDown);
    const ecmBtn = document.getElementById('btn-ecm');
    if (ecmBtn) {
      ecmBtn.classList.toggle('active', snap.ecmActive);
      ecmBtn.classList.toggle('cooling', !snap.ecmActive && snap.ecmCooldown > 0);
    }

    if (!player.alive) {
      this.showToast(`AIRCRAFT LOST — RESPAWNING IN ${Math.ceil(player.respawnTimer)}s`, 'warn', 0.25);
    }

    this.updateTargetAvionics(camera, player, leadPointWorld, activeSoloRing);
    this.updateRwr(player, incomingMissile, snap.samWarning);
    this.updateNavBeacon(player, landmarks, snap.cities, activeSoloRing);
    this.updateCityLabels(camera, player, snap.cities, snap.mapHalfSize);
    this.renderRadar(
      player,
      fighters,
      rings,
      zones,
      soloRings,
      activeSoloRing,
      landmarks,
      missiles,
      snap.mode === 'ace_duel',
      snap.mapHalfSize,
      snap.samSites,
      snap.cities
    );
  }

  private syncCityLabels(cities: CityClusterSpec[]): void {
    if (!this.mapLabelsEl || this.cityLabelSource === cities) return;
    this.cityLabelSource = cities;
    this.mapLabelsEl.replaceChildren();
    this.cityLabelNodes = cities.map((city) => {
      const el = document.createElement('div');
      el.className = `map-city-label tier-${city.tier ?? 'city'}`;
      el.textContent = city.name;
      this.mapLabelsEl!.appendChild(el);
      return { el, city };
    });
  }

  /** Project dozens/hundreds of city names as tiny, decluttered screen labels. */
  private updateCityLabels(
    camera: THREE.PerspectiveCamera,
    player: Fighter,
    cities: CityClusterSpec[],
    mapHalfSize: number
  ): void {
    if (!this.mapLabelsEl) return;
    this.syncCityLabels(cities);
    if (this.cityLabelNodes.length === 0) return;

    const w = window.visualViewport?.width ?? window.innerWidth;
    const h = window.visualViewport?.height ?? window.innerHeight;
    const maxDist = Math.max(30000, Math.min(165000, mapHalfSize * 0.72));
    const candidates = this.labelCandidates;
    candidates.length = 0;

    for (const node of this.cityLabelNodes) {
      const city = node.city;
      const dx = city.x - player.position.x;
      const dz = city.z - player.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > maxDist) continue;
      this.labelVec.set(city.x, city.labelY ?? 0, city.z);
      this.labelVec.project(camera);
      if (this.labelVec.z > 1 || this.labelVec.z < -1) continue;
      const sx = (this.labelVec.x * 0.5 + 0.5) * w;
      const sy = (-this.labelVec.y * 0.5 + 0.5) * h;
      if (sx < 8 || sx > w - 8 || sy < 26 || sy > h - 20) continue;
      const fade = THREE.MathUtils.clamp((maxDist - dist) / (maxDist * 0.34), 0, 1);
      if (fade <= 0.03) continue;
      const tier = city.tier ?? 'city';
      const priority = (tier === 'major' ? 3 : tier === 'city' ? 2 : 1) * 1_000_000 - dist;
      candidates.push({
        el: node.el,
        sx,
        sy,
        alpha: fade,
        priority,
        width: city.name.length * 5.1 + 12,
        height: 12
      });
    }

    candidates.sort((a, b) => b.priority - a.priority);
    const placed: Array<[number, number, number, number]> = [];
    const shown = new Set<HTMLDivElement>();
    for (const cand of candidates.slice(0, 180)) {
      const box: [number, number, number, number] = [cand.sx, cand.sy - 6, cand.width, cand.height];
      let overlaps = false;
      for (const other of placed) {
        if (
          box[0] < other[0] + other[2] &&
          box[0] + box[2] > other[0] &&
          box[1] < other[1] + other[3] &&
          box[1] + box[3] > other[1]
        ) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;
      placed.push(box);
      shown.add(cand.el);
      cand.el.style.transform = `translate3d(${cand.sx.toFixed(1)}px, ${cand.sy.toFixed(1)}px, 0) translateY(-50%)`;
      cand.el.style.opacity = cand.alpha.toFixed(2);
      cand.el.style.display = 'block';
    }
    for (const node of this.cityLabelNodes) {
      if (!shown.has(node.el) && node.el.style.display !== 'none') {
        node.el.style.display = 'none';
      }
    }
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

  private updateRwr(
    player: Fighter,
    incoming: PooledMissile | null,
    samWarning: { position: THREE.Vector3; name: string } | null
  ): void {
    const threat = incoming ? incoming.position : samWarning?.position ?? null;
    if (!player.alive || !threat) {
      this.rwrBannerEl.classList.add('hidden');
      this.rwrChevronEl.classList.add('hidden');
      return;
    }

    const dist = Math.round(threat.distanceTo(player.position));
    this.rwrBannerEl.classList.remove('hidden');
    this.rwrBannerEl.textContent = incoming
      ? `INCOMING MISSILE — ${dist}M`
      : `SAM RADAR — ${samWarning?.name ?? 'THREAT'} • ${dist}M`;

    player.getForward(this.tmpForward);
    player.getRight(this.tmpRight);
    this.tmpDelta.subVectors(threat, player.position).normalize();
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
    mapHalfSize: number,
    samSites: Array<{ x: number; z: number; active: boolean }>,
    cities: CityClusterSpec[]
  ): void {
    const ctx = this.radarCtx;
    const size = this.radarCanvas.width;
    const half = size * 0.5;
    const radarRange = Math.max(6000, Math.min(170000, mapHalfSize * 0.55));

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

    // City markers (subtle dots for all cities inside radar range)
    for (const c of cities) {
      const dcx = c.x - player.position.x;
      const dcz = c.z - player.position.z;
      if (dcx * dcx + dcz * dcz > radarRange * radarRange) continue;
      const [cx, cy] = project(c.x, c.z);
      const dot = c.tier === 'major' ? 1.8 : 1.1;
      ctx.fillStyle = c.tier === 'major' ? 'rgba(160, 228, 255, 0.55)' : 'rgba(150, 210, 235, 0.34)';
      ctx.fillRect(cx - dot * 0.5, cy - dot * 0.5, dot, dot);
    }

    // Map Landmarks (subtle cyan square + short city code)
    ctx.font = '7px monospace';
    for (const lm of landmarks) {
      const [lx, ly] = project(lm.x, lm.z);
      ctx.fillStyle = 'rgba(148, 220, 255, 0.75)';
      ctx.fillRect(lx - 1.5, ly - 1.5, 3, 3);
      ctx.fillStyle = 'rgba(186, 236, 255, 0.65)';
      ctx.fillText(lm.name.slice(0, 4), lx + 3, ly + 2);
    }

    // SAM belt: red diamonds, dimmed when destroyed.
    for (const site of samSites) {
      const [sx, sy] = project(site.x, site.z);
      ctx.strokeStyle = site.active ? 'rgba(255, 93, 74, 0.9)' : 'rgba(120, 110, 105, 0.4)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 4);
      ctx.lineTo(sx + 4, sy);
      ctx.lineTo(sx, sy + 4);
      ctx.lineTo(sx - 4, sy);
      ctx.closePath();
      ctx.stroke();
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
