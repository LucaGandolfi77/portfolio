import { CAMPAIGN_SECTORS, type AiDifficulty, type CampaignSector, type WeatherMode } from '../data/campaign-1899.ts';
import type { FactionId } from '../data/factions.ts';
import { CARD_BY_ID, getDefaultDeck } from '../data/units.ts';
import { getLocale, onLocaleChange, setLocale, t } from '../i18n/index.ts';
import { nativeBridge } from '../platform/native-bridge.ts';
import type { WarTable3D } from '../render/war-table-3d.ts';
import { hashString, SeededRng } from '../sim/rng.ts';
import { SimWorld } from '../sim/sim-world.ts';
import type { MutatorId, SimConfig } from '../sim/types.ts';
import { renderArmoryDeck } from './armory-deck.ts';
import { BattleHud } from './battle-hud.ts';
import { renderCampaignMap } from './campaign-map.ts';
import { exportGazettePng } from './gazette-report.ts';
import { MAX_DECK_SIZE, MIN_DECK_SIZE, normalizeSave, type SaveProgress } from './save-progress.ts';
import { Tutorial } from './tutorial.ts';

export type NavTab = 'warmap' | 'skirmish' | 'armory' | 'survival' | 'dispatch';

export class AppShell {
  private readonly root: HTMLElement;
  private readonly table3d: WarTable3D;

  private activeTab: NavTab = 'warmap';
  /** Set while the button asking for motion access should be offered */
  private onTiltAllowed: (() => void) | null = null;
  private save: SaveProgress = normalizeSave(null);
  private selectedSectorId = CAMPAIGN_SECTORS[0].id;
  private armoryFaction: FactionId = 'coalition';
  private inspectedCardId = 'mark4_landship';

  private skirmishFaction: FactionId = 'coalition';
  private skirmishDifficulty: AiDifficulty = 'colonel';
  private skirmishWeather: WeatherMode = 'noon';

  activeWorld: SimWorld | null = null;
  activeHud: BattleHud | null = null;
  private lastLaunchArgs: { config: SimConfig; label: string; seedLabel: string; sectorId?: string } | null = null;

  constructor(root: HTMLElement, table3d: WarTable3D) {
    this.root = root;
    this.table3d = table3d;
    onLocaleChange(() => {
      if (!this.activeWorld) this.renderMenu();
    });
  }

  async init(): Promise<void> {
    this.save = normalizeSave(await nativeBridge.loadJson<unknown>('save_v1', null));
    this.renderMenu();
  }

  private async persist(): Promise<void> {
    await nativeBridge.saveJson('save_v1', this.save);
  }

  private getDailyInfo(): { dateStr: string; seed: number; mutator: MutatorId } {
    const dateStr = new Date().toISOString().slice(0, 10);
    const seed = hashString(`tripod-1899-${dateStr}`);
    const rng = new SeededRng(seed);
    const mutators: MutatorId[] = ['overdrive', 'brokenBridges', 'airArmada'];
    return { dateStr, seed, mutator: rng.pick(mutators) };
  }

  private resolveShowcaseMeshKey(cardId: string): string {
    const card = CARD_BY_ID[cardId];
    if (!card) return 'landship';
    if (card.meshKey === 'strike_howitzer') return 'mortar';
    if (card.meshKey === 'meteor_cylinder') return 'mite';
    if (card.meshKey === 'black_smoke') return 'red_weed';
    return card.meshKey;
  }

  private startMatch(config: SimConfig, label: string, seedLabel: string, sectorId?: string): void {
    this.table3d.setTurntableUnit(null);
    this.table3d.resetBattleVisuals();
    this.lastLaunchArgs = { config, label, seedLabel, sectorId };
    this.activeWorld = new SimWorld(config);
    void nativeBridge.setKeepAwake(true);

    const currentSector = sectorId ? CAMPAIGN_SECTORS.find((s) => s.id === sectorId) : undefined;
    const nextSector = currentSector
      ? CAMPAIGN_SECTORS.find((s) => s.index === currentSector.index + 1)
      : undefined;

    this.activeHud?.dispose();
    this.activeHud = new BattleHud(this.root, this.activeWorld, this.table3d, label, seedLabel, {
      onExit: () => this.exitMatch(),
      onReplay: () => {
        if (this.lastLaunchArgs) {
          this.startMatch(
            { ...this.lastLaunchArgs.config, seed: this.lastLaunchArgs.config.seed + 1 },
            this.lastLaunchArgs.label,
            this.lastLaunchArgs.seedLabel,
            this.lastLaunchArgs.sectorId,
          );
        }
      },
      onNextSector: nextSector
        ? () => {
            this.selectedSectorId = nextSector.id;
            this.launchSector(nextSector);
          }
        : undefined,
      tutorial: currentSector?.index === 1 && !this.save.tutorialDone ? new Tutorial() : undefined,
      onTutorialEnd: () => {
        this.save.tutorialDone = true;
        void this.persist();
      },
      onMatchFinished: (world) => {
        const res = world.result;
        if (!res) return;
        if (sectorId && res.winner === 'player') {
          this.save.starsBySector[sectorId] = Math.max(this.save.starsBySector[sectorId] ?? 0, res.stars);
        }
        if (world.config.mode === 'survival') {
          this.save.bestSurvivalWave = Math.max(this.save.bestSurvivalWave, res.survivalWave);
          this.save.bestSurvivalSec = Math.max(this.save.bestSurvivalSec, res.durationSec);
        }
        void this.persist();
      },
    });
  }

  private exitMatch(): void {
    this.activeHud?.dispose();
    this.activeHud = null;
    this.activeWorld = null;
    this.table3d.resetBattleVisuals();
    void nativeBridge.setKeepAwake(false);
    this.renderMenu();
  }

  private launchSector(sector: CampaignSector): void {
    const lang = getLocale();
    const playerFaction = sector.playerFaction;
    const enemyFaction: FactionId = playerFaction === 'coalition' ? 'martians' : 'coalition';
    const config: SimConfig = {
      seed: hashString(sector.id),
      mode: 'campaign',
      playerFaction,
      enemyFaction,
      playerDeck: this.save.decks[playerFaction],
      enemyDeck: sector.enemyDeck ?? getDefaultDeck(enemyFaction),
      aiDifficulty: sector.aiDifficulty,
      weather: sector.weather,
      bridgesStartBroken: sector.bridgesStartBroken,
      doubleOverdrive: sector.doubleOverdrive,
      bridgeRebuildSec: sector.bridgeRebuildSec,
      objective: sector.objective,
      reinforcements: sector.reinforcements,
    };
    this.startMatch(config, lang === 'it' ? sector.nameIt : sector.nameEn, `SECTOR #${sector.index}`, sector.id);
  }

  /** Shows a menu button that asks for motion access and calls `onAllowed` if the user agrees. */
  offerTilt(onAllowed: () => void): void {
    this.onTiltAllowed = onAllowed;
    if (!this.activeWorld) this.renderMenu();
  }

  renderMenu(): void {
    const dict = t();
    const lang = getLocale();

    if (this.activeTab === 'armory') {
      this.table3d.setTurntableUnit(this.resolveShowcaseMeshKey(this.inspectedCardId));
    } else {
      this.table3d.setTurntableUnit(null);
    }

    this.root.innerHTML = `
      <div class="shell">
        <header class="top-bar">
          <div class="brand">
            <span class="brand-crest">⚙</span>
            <div>
              <div class="brand-title">${dict.appTitle}</div>
              <div class="brand-sub">${dict.appSubtitle}</div>
            </div>
          </div>
          <div class="top-actions">
            ${this.onTiltAllowed ? `<button class="lang-btn" id="btn-tilt" title="${dict.enableTilt}" aria-label="${dict.enableTilt}">📱</button>` : ''}
            <button class="lang-btn" id="btn-lang">${lang.toUpperCase()}</button>
          </div>
        </header>

        <main class="shell-body ${this.activeTab === 'armory' ? 'is-armory' : ''}" id="shell-body"></main>

        <nav class="bottom-nav" aria-label="Primary Navigation">
          ${(['warmap', 'skirmish', 'armory', 'survival', 'dispatch'] as NavTab[])
            .map(
              (tab) => `
              <button class="nav-btn ${this.activeTab === tab ? 'is-active' : ''}" data-tab="${tab}">
                <span class="nav-ico">${tab === 'warmap' ? '🗺' : tab === 'skirmish' ? '⚔' : tab === 'armory' ? '🛡' : tab === 'survival' ? '🔥' : '📰'}</span>
                <span>${dict.nav[tab]}</span>
              </button>`,
            )
            .join('')}
        </nav>
      </div>
    `;

    this.root.querySelector('#btn-tilt')?.addEventListener('click', (ev) => {
      const btn = ev.currentTarget as HTMLElement;
      void nativeBridge.requestGyroPermission().then((granted) => {
        // iOS asks only once per visit, so the button has no further use either way
        btn.remove();
        if (granted) this.onTiltAllowed?.();
        this.onTiltAllowed = null;
      });
    });

    this.root.querySelector('#btn-lang')?.addEventListener('click', () => {
      setLocale(lang === 'en' ? 'it' : 'en');
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab as NavTab;
        this.renderMenu();
      });
    });

    const body = this.root.querySelector<HTMLElement>('#shell-body')!;
    if (this.activeTab === 'warmap') {
      renderCampaignMap(
        body,
        this.save.starsBySector,
        this.selectedSectorId,
        (sector) => {
          this.selectedSectorId = sector.id;
          this.renderMenu();
        },
        (sector) => this.launchSector(sector),
        this.save.tutorialDone
          ? () => {
              this.save.tutorialDone = false;
              this.launchSector(CAMPAIGN_SECTORS[0]);
            }
          : undefined,
      );
    } else if (this.activeTab === 'armory') {
      renderArmoryDeck(
        body,
        this.armoryFaction,
        this.save.decks[this.armoryFaction],
        this.inspectedCardId,
        (f) => {
          this.armoryFaction = f;
          this.inspectedCardId = this.save.decks[f][0] ?? getDefaultDeck(f)[0];
          this.renderMenu();
        },
        (cardId) => {
          const deck = this.save.decks[this.armoryFaction];
          if (deck.includes(cardId)) {
            if (deck.length > MIN_DECK_SIZE) {
              this.save.decks[this.armoryFaction] = deck.filter((id) => id !== cardId);
            }
          } else if (deck.length < MAX_DECK_SIZE) {
            this.save.decks[this.armoryFaction] = [...deck, cardId];
          }
          void this.persist();
          this.renderMenu();
        },
        (cardId) => {
          this.inspectedCardId = cardId;
          this.renderMenu();
        },
      );
    } else if (this.activeTab === 'skirmish') {
      this.renderSkirmish(body);
    } else if (this.activeTab === 'survival') {
      this.renderSurvival(body);
    } else {
      this.renderDispatch(body);
    }
  }

  private renderSkirmish(body: HTMLElement): void {
    const dict = t();
    body.innerHTML = `
      <div class="panel-card">
        <h2 class="panel-title">${dict.skirmish.title}</h2>
        <div class="form-group">
          <label>${dict.skirmish.factionLabel}</label>
          <div class="segmented-row">
            <button class="seg-btn ${this.skirmishFaction === 'coalition' ? 'active' : ''}" data-sk-fac="coalition">⚙ ${dict.factions.coalition.name}</button>
            <button class="seg-btn ${this.skirmishFaction === 'martians' ? 'active' : ''}" data-sk-fac="martians">🜂 ${dict.factions.martians.name}</button>
          </div>
        </div>

        <div class="form-group">
          <label>${dict.skirmish.difficultyLabel}</label>
          <div class="segmented-row">
            ${(['cadet', 'colonel', 'warmaster'] as AiDifficulty[])
              .map(
                (d) =>
                  `<button class="seg-btn ${this.skirmishDifficulty === d ? 'active' : ''}" data-sk-diff="${d}">${dict.skirmish.difficulties[d]}</button>`,
              )
              .join('')}
          </div>
        </div>

        <div class="form-group">
          <label>${dict.skirmish.weatherLabel}</label>
          <div class="segmented-row">
            ${(['noon', 'fog', 'dusk'] as WeatherMode[])
              .map(
                (w) =>
                  `<button class="seg-btn ${this.skirmishWeather === w ? 'active' : ''}" data-sk-weather="${w}">${dict.skirmish.weathers[w]}</button>`,
              )
              .join('')}
          </div>
        </div>

        <button class="btn-primary" id="btn-start-skirmish">${dict.skirmish.startBattle}</button>
      </div>
    `;

    body.querySelectorAll<HTMLButtonElement>('[data-sk-fac]').forEach((b) =>
      b.addEventListener('click', () => {
        this.skirmishFaction = b.dataset.skFac as FactionId;
        this.renderMenu();
      }),
    );
    body.querySelectorAll<HTMLButtonElement>('[data-sk-diff]').forEach((b) =>
      b.addEventListener('click', () => {
        this.skirmishDifficulty = b.dataset.skDiff as AiDifficulty;
        this.renderMenu();
      }),
    );
    body.querySelectorAll<HTMLButtonElement>('[data-sk-weather]').forEach((b) =>
      b.addEventListener('click', () => {
        this.skirmishWeather = b.dataset.skWeather as WeatherMode;
        this.renderMenu();
      }),
    );

    body.querySelector('#btn-start-skirmish')?.addEventListener('click', () => {
      const enemyFaction: FactionId = this.skirmishFaction === 'coalition' ? 'martians' : 'coalition';
      this.startMatch(
        {
          seed: Date.now() & 0xfffffff,
          mode: 'skirmish',
          playerFaction: this.skirmishFaction,
          enemyFaction,
          playerDeck: this.save.decks[this.skirmishFaction],
          enemyDeck: getDefaultDeck(enemyFaction),
          aiDifficulty: this.skirmishDifficulty,
          weather: this.skirmishWeather,
        },
        dict.skirmish.title,
        'SKIRMISH',
      );
    });
  }

  private renderSurvival(body: HTMLElement): void {
    const dict = t();
    body.innerHTML = `
      <div class="panel-card">
        <h2 class="panel-title">${dict.survival.title}</h2>
        <p class="panel-sub">${dict.survival.subtitle}</p>
        <div class="stat-grid">
          <div class="stat-box"><span>${dict.survival.bestWave}</span><strong>${this.save.bestSurvivalWave}</strong></div>
          <div class="stat-box"><span>${dict.survival.bestTime}</span><strong>${this.save.bestSurvivalSec}s</strong></div>
        </div>
        <button class="btn-primary" id="btn-start-survival">${dict.survival.startSurvival}</button>
      </div>
    `;
    body.querySelector('#btn-start-survival')?.addEventListener('click', () => {
      this.startMatch(
        {
          seed: Date.now() & 0xfffffff,
          mode: 'survival',
          playerFaction: 'coalition',
          enemyFaction: 'martians',
          playerDeck: this.save.decks.coalition,
          enemyDeck: getDefaultDeck('martians'),
          aiDifficulty: 'colonel',
          weather: 'fog',
        },
        dict.survival.title,
        'SURVIVAL',
      );
    });
  }

  private renderDispatch(body: HTMLElement): void {
    const dict = t();
    const info = this.getDailyInfo();
    const mutText =
      info.mutator === 'overdrive'
        ? dict.dispatch.mutators.overdrive
        : info.mutator === 'brokenBridges'
          ? dict.dispatch.mutators.brokenBridges
          : dict.dispatch.mutators.airArmada;

    body.innerHTML = `
      <div class="panel-card">
        <h2 class="panel-title">${dict.dispatch.title}</h2>
        <p class="panel-sub">${dict.dispatch.subtitle}</p>
        <div class="sector-brief">
          <div class="sector-brief-top">
            <span class="badge badge-brass">${dict.dispatch.seedLabel}: ${info.dateStr}</span>
          </div>
          <p><strong>${dict.dispatch.mutatorLabel}:</strong> ${mutText}</p>
        </div>
        <div class="result-actions">
          <button class="btn-primary" id="btn-start-daily">${dict.dispatch.launchDaily}</button>
          <button class="btn-secondary" id="btn-sample-gazette">📰 ${dict.dispatch.gazettePreview}</button>
        </div>
      </div>
    `;

    body.querySelector('#btn-start-daily')?.addEventListener('click', () => {
      this.startMatch(
        {
          seed: info.seed,
          mode: 'daily',
          playerFaction: 'coalition',
          enemyFaction: 'martians',
          playerDeck: this.save.decks.coalition,
          enemyDeck: getDefaultDeck('martians'),
          aiDifficulty: 'colonel',
          weather: 'dusk',
          mutator: info.mutator,
        },
        `${dict.dispatch.title} (${info.dateStr})`,
        info.dateStr,
      );
    });

    body.querySelector('#btn-sample-gazette')?.addEventListener('click', () => {
      void exportGazettePng(
        {
          winner: 'player',
          playerCrowns: 2,
          enemyCrowns: 0,
          stars: 3,
          durationSec: 164,
          unitsDeployed: 24,
          mvpCardId: 'mark4_landship',
          survivalWave: 1,
        },
        'coalition',
        'Westminster Bridge',
        info.dateStr,
      );
    });
  }
}
