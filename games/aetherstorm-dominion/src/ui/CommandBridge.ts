import * as THREE from 'three';
import { COMMANDER_WARGEAR, FACTIONS, PRESET_PAINT_SCHEMES } from '../data/factions';
import { BIOME_MAPS } from '../data/maps';
import type { AIDifficulty, FactionId, MatchMode, VictoryCondition } from '../data/types';
import { STRINGS } from '../i18n/translations';
import { getDailyChallengeConfig, saveProfile, type PersistentProfile, type PlanetSector } from '../meta/MetaState';
import { AssetLoader } from '../render/AssetLoader';

export type MatchFormat = '1v1' | '2v2' | 'ffa4';

export interface MatchLaunchConfig {
  playerFaction: FactionId;
  enemyFaction: FactionId;
  mapId: string;
  difficulty: AIDifficulty;
  victory: VictoryCondition;
  format: MatchFormat;
  mode: MatchMode;
  seed: number;
  sectorId?: string;
}

export class CommandBridge {
  private readonly sceneEl: HTMLElement;
  private readonly uiEl: HTMLElement;
  private readonly profile: PersistentProfile;
  private readonly onLaunch: (cfg: MatchLaunchConfig) => void;

  private tab: 'skirmish' | 'campaign' | 'painter' | 'last_stand' = 'skirmish';
  private skPlayer: FactionId = 'covenant';
  private skEnemy: FactionId = 'void_choir';
  private skMap = BIOME_MAPS[0].id;
  private skDiff: AIDifficulty = 'veteran';
  private skVic: VictoryCondition = 'take_hold';
  private skFormat: MatchFormat = '1v1';

  private painterFaction: FactionId = 'covenant';
  private bgRenderer: THREE.WebGLRenderer | null = null;
  private bgRaf = 0;

  constructor(
    sceneEl: HTMLElement,
    uiEl: HTMLElement,
    profile: PersistentProfile,
    onLaunch: (cfg: MatchLaunchConfig) => void,
  ) {
    this.sceneEl = sceneEl;
    this.uiEl = uiEl;
    this.profile = profile;
    this.onLaunch = onLaunch;
    this.skPlayer = profile.campaignFaction;
  }

  private t(k: string): string {
    return STRINGS[this.profile.lang][k] ?? k;
  }

  mount(): void {
    this.mountBackgroundScene();
    this.render();
  }

  private mountBackgroundScene(): void {
    this.disposeBackground();
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    this.sceneEl.innerHTML = '';
    this.sceneEl.appendChild(renderer.domElement);
    this.bgRenderer = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090c14');
    const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(2.4, 2.0, 3.8);
    camera.lookAt(0, 1.0, 0);

    const sun = new THREE.DirectionalLight('#fbbf24', 2.4);
    sun.position.set(4, 6, 5);
    scene.add(sun, new THREE.AmbientLight('#38bdf8', 0.8));

    const loader = new AssetLoader();
    const activeFaction = this.tab === 'painter' ? this.painterFaction : this.skPlayer;
    const heroMap: Record<FactionId, string> = {
      covenant: 'models/factions/covenant/covenant_marshal.glb',
      void_choir: 'models/factions/void_choir/void_archon.glb',
      scrap_horde: 'models/factions/scrap_horde/scrap_warboss.glb',
      chronos: 'models/factions/chronos/chronos_sovereign.glb',
      seraphim: 'models/factions/seraphim/seraph_canoness.glb',
      corsairs: 'models/factions/corsairs/corsair_farseer.glb',
    };

    let modelGrp: THREE.Group | null = null;
    let mixer: THREE.AnimationMixer | null = null;

    void loader.spawnInstance(heroMap[activeFaction], this.profile.paintSchemes[activeFaction]).then(({ scene: grp, animations }) => {
      if (this.bgRenderer !== renderer) return;
      modelGrp = grp;
      grp.position.set(-0.9, 0, 0);
      scene.add(grp);
      if (animations.length) {
        mixer = new THREE.AnimationMixer(grp);
        mixer.clipAction(animations[0]).play();
      }
    });

    const clock = new THREE.Clock();
    const tick = () => {
      if (this.bgRenderer !== renderer) return;
      const dt = clock.getDelta();
      if (mixer) mixer.update(dt);
      if (modelGrp) modelGrp.rotation.y += dt * 0.55;
      renderer.render(scene, camera);
      this.bgRaf = requestAnimationFrame(tick);
    };
    tick();
  }

  private render(): void {
    const daily = getDailyChallengeConfig();
    this.uiEl.innerHTML = `
      <div class="bridge-wrap interactive">
        <header class="bridge-header">
          <div>
            <h1>${this.t('title')}</h1>
            <p>${this.t('subtitle')}</p>
          </div>
          <div class="bridge-top-actions">
            <button id="lang-btn">${this.profile.lang.toUpperCase()}</button>
            <a href="./?viewer=1" class="btn-link">🔧 ${this.t('inspector')}</a>
          </div>
        </header>

        <nav class="bridge-tabs">
          <button class="${this.tab === 'skirmish' ? 'active' : ''}" data-tab="skirmish">⚔ ${this.t('skirmish')}</button>
          <button class="${this.tab === 'campaign' ? 'active' : ''}" data-tab="campaign">🪐 ${this.t('campaign')}</button>
          <button class="${this.tab === 'last_stand' ? 'active' : ''}" data-tab="last_stand">🛡 Last Stand</button>
          <button class="${this.tab === 'painter' ? 'active' : ''}" data-tab="painter">🎨 ${this.t('painter')}</button>
          <button id="btn-daily" class="btn-aether">⚡ ${this.t('daily')} (${daily.dateStr})</button>
        </nav>

        <main class="bridge-body" id="bridge-body"></main>
      </div>
    `;

    this.uiEl.querySelector('#lang-btn')!.addEventListener('click', () => {
      this.profile.lang = this.profile.lang === 'en' ? 'it' : 'en';
      saveProfile(this.profile);
      this.render();
    });

    this.uiEl.querySelectorAll('[data-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        this.tab = b.getAttribute('data-tab') as typeof this.tab;
        this.mountBackgroundScene();
        this.render();
      });
    });

    this.uiEl.querySelector('#btn-daily')!.addEventListener('click', () => {
      this.disposeBackground();
      this.onLaunch({
        playerFaction: daily.playerFaction,
        enemyFaction: daily.enemyFaction,
        mapId: daily.mapId,
        difficulty: 'warlord',
        victory: 'take_hold',
        format: '1v1',
        mode: 'skirmish',
        seed: daily.seed,
      });
    });

    const body = this.uiEl.querySelector('#bridge-body')!;
    if (this.tab === 'skirmish') this.renderSkirmish(body);
    else if (this.tab === 'campaign') this.renderCampaign(body);
    else if (this.tab === 'last_stand') this.renderLastStand(body);
    else this.renderPainter(body);
  }

  private renderSkirmish(body: Element): void {
    const fList = Object.values(FACTIONS);
    body.innerHTML = `
      <div class="panel-grid">
        <div class="card">
          <h3>${this.t('skirmish')} (6 Factions · 1v1 / 2v2 / 4P FFA)</h3>
          <label>${this.t('faction')}
            <select id="sk-p">${fList.map((f) => `<option value="${f.id}" ${f.id === this.skPlayer ? 'selected' : ''}>${f.name} — ${f.tagline}</option>`).join('')}</select>
          </label>
          <p class="hint">${FACTIONS[this.skPlayer].uniqueMechanic}</p>
          <label>${this.t('enemy')}
            <select id="sk-e">${fList.map((f) => `<option value="${f.id}" ${f.id === this.skEnemy ? 'selected' : ''}>${f.name}</option>`).join('')}</select>
          </label>
          <label>${this.t('map')}
            <select id="sk-m">${BIOME_MAPS.map((m) => `<option value="${m.id}" ${m.id === this.skMap ? 'selected' : ''}>${m.name} — ${m.subtitle}</option>`).join('')}</select>
          </label>
          <div class="two-col">
            <label>Format
              <select id="sk-fmt">
                <option value="1v1" ${this.skFormat === '1v1' ? 'selected' : ''}>1 vs 1</option>
                <option value="2v2" ${this.skFormat === '2v2' ? 'selected' : ''}>2 vs 2 (Allied AI)</option>
                <option value="ffa4" ${this.skFormat === 'ffa4' ? 'selected' : ''}>4-Player FFA</option>
              </select>
            </label>
            <label>${this.t('difficulty')}
              <select id="sk-d">
                <option value="scout" ${this.skDiff === 'scout' ? 'selected' : ''}>Scout</option>
                <option value="veteran" ${this.skDiff === 'veteran' ? 'selected' : ''}>Veteran</option>
                <option value="warlord" ${this.skDiff === 'warlord' ? 'selected' : ''}>Warlord</option>
                <option value="aether_lord" ${this.skDiff === 'aether_lord' ? 'selected' : ''}>Aether-Lord</option>
              </select>
            </label>
          </div>
          <label>${this.t('victoryCond')}
            <select id="sk-v">
              <option value="take_hold" ${this.skVic === 'take_hold' ? 'selected' : ''}>Take & Hold</option>
              <option value="annihilate" ${this.skVic === 'annihilate' ? 'selected' : ''}>Annihilate</option>
              <option value="assassinate" ${this.skVic === 'assassinate' ? 'selected' : ''}>Assassinate HQ</option>
            </select>
          </label>
          <button id="sk-go" class="btn-primary big">⚔ ${this.t('startBattle')}</button>
        </div>
        <div class="card">
          <h3>Commander Record</h3>
          <p>Wins: <b>${this.profile.wins}</b> · Losses: <b>${this.profile.losses}</b> · Sync-Kills: <b>${this.profile.totalSyncKills}</b></p>
          <p class="hint">${this.t('controlsHint')}</p>
          <div class="two-col" style="margin-top:12px">
            <button id="save-exp">Export Save JSON</button>
            <button id="save-imp">Import Save JSON</button>
          </div>
        </div>
      </div>
    `;

    (body.querySelector('#sk-p') as HTMLSelectElement).onchange = (e) => {
      this.skPlayer = (e.target as HTMLSelectElement).value as FactionId;
      this.mountBackgroundScene();
      this.render();
    };
    (body.querySelector('#sk-e') as HTMLSelectElement).onchange = (e) => {
      this.skEnemy = (e.target as HTMLSelectElement).value as FactionId;
    };
    (body.querySelector('#sk-m') as HTMLSelectElement).onchange = (e) => {
      this.skMap = (e.target as HTMLSelectElement).value;
    };
    (body.querySelector('#sk-fmt') as HTMLSelectElement).onchange = (e) => {
      this.skFormat = (e.target as HTMLSelectElement).value as MatchFormat;
    };
    (body.querySelector('#sk-d') as HTMLSelectElement).onchange = (e) => {
      this.skDiff = (e.target as HTMLSelectElement).value as AIDifficulty;
    };
    (body.querySelector('#sk-v') as HTMLSelectElement).onchange = (e) => {
      this.skVic = (e.target as HTMLSelectElement).value as VictoryCondition;
    };
    body.querySelector('#sk-go')!.addEventListener('click', () => {
      this.disposeBackground();
      this.onLaunch({
        playerFaction: this.skPlayer,
        enemyFaction: this.skEnemy,
        mapId: this.skMap,
        difficulty: this.skDiff,
        victory: this.skVic,
        format: this.skFormat,
        mode: 'skirmish',
        seed: Math.floor(Math.random() * 999999),
      });
    });

    body.querySelector('#save-exp')!.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(this.profile, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'aetherstorm-save.json';
      a.click();
    });
    body.querySelector('#save-imp')!.addEventListener('click', () => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'application/json';
      inp.onchange = () => {
        const f = inp.files?.[0];
        if (!f) return;
        void f.text().then((txt) => {
          Object.assign(this.profile, JSON.parse(txt));
          saveProfile(this.profile);
          this.render();
        });
      };
      inp.click();
    });
  }

  private renderLastStand(body: Element): void {
    const fList = Object.values(FACTIONS);
    body.innerHTML = `
      <div class="panel-grid">
        <div class="card">
          <h3>🛡 Last Stand — 8-Wave Survival</h3>
          <p class="hint">Command your Hero + Honor Guard against 8 escalating enemy waves! Survive all 8 waves to earn +3 Honour.</p>
          <label>${this.t('faction')}
            <select id="ls-p">${fList.map((f) => `<option value="${f.id}" ${f.id === this.skPlayer ? 'selected' : ''}>${f.name}</option>`).join('')}</select>
          </label>
          <label>${this.t('map')}
            <select id="ls-m">${BIOME_MAPS.map((m) => `<option value="${m.id}" ${m.id === this.skMap ? 'selected' : ''}>${m.name}</option>`).join('')}</select>
          </label>
          <button id="ls-go" class="btn-primary big">🛡 Deploy Last Stand</button>
        </div>
      </div>
    `;
    (body.querySelector('#ls-p') as HTMLSelectElement).onchange = (e) => {
      this.skPlayer = (e.target as HTMLSelectElement).value as FactionId;
      this.mountBackgroundScene();
    };
    (body.querySelector('#ls-m') as HTMLSelectElement).onchange = (e) => {
      this.skMap = (e.target as HTMLSelectElement).value;
    };
    body.querySelector('#ls-go')!.addEventListener('click', () => {
      this.disposeBackground();
      this.onLaunch({
        playerFaction: this.skPlayer,
        enemyFaction: this.skEnemy,
        mapId: this.skMap,
        difficulty: 'warlord',
        victory: 'annihilate',
        format: '1v1',
        mode: 'last_stand',
        seed: Math.floor(Math.random() * 999999),
      });
    });
  }

  private renderCampaign(body: Element): void {
    const pf = this.profile.campaignFaction;
    const ownedIds = new Set(this.profile.sectors.filter((s) => s.owner === pf).map((s) => s.id));
    const attackable = this.profile.sectors.filter(
      (s) => s.owner !== pf && s.links.some((l) => ownedIds.has(l)),
    );

    body.innerHTML = `
      <div class="panel-grid">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h3>Vespera-9 War Map · Turn ${this.profile.campaignTurn}</h3>
            <span>Honour: <b style="color:var(--gold)">★ ${this.profile.honour}</b> · Guard: <b>${this.profile.honorGuard.length}</b></span>
          </div>
          <div class="war-map">
            ${this.profile.sectors
              .map((sec) => {
                const col = this.profile.paintSchemes[sec.owner].emissive;
                const canAtk = attackable.some((a) => a.id === sec.id);
                return `<button class="sector-node ${canAtk ? 'attackable' : ''}" data-sec="${sec.id}" style="left:${sec.x}%;top:${sec.y}%;border-color:${col}">
                  <b>${sec.isStronghold ? '★ ' : ''}${sec.name}</b>
                  <small>${FACTIONS[sec.owner].name}</small>
                </button>`;
              })
              .join('')}
          </div>
        </div>
        <div class="card">
          <h3>${this.t('wargear')} (3D Socketed)</h3>
          <div class="wargear-list">
            ${COMMANDER_WARGEAR.map((w) => {
              const unlocked = this.profile.unlockedWargear.includes(w.id);
              const eq = this.profile.equippedWargear.includes(w.id);
              return `<div class="wg-row">
                <div><b>${w.name}</b><small>${w.bonusText}</small></div>
                ${
                  unlocked
                    ? `<button data-eq="${w.id}">${eq ? 'Equipped' : 'Equip'}</button>`
                    : `<button data-buy="${w.id}" ${this.profile.honour < w.costHonour ? 'disabled' : ''}>Unlock (${w.costHonour}★)</button>`
                }
              </div>`;
            }).join('')}
          </div>
        </div>
      </div>
    `;

    body.querySelectorAll('[data-sec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const secId = btn.getAttribute('data-sec')!;
        const sec: PlanetSector | undefined = attackable.find((a) => a.id === secId);
        if (!sec) return;
        this.disposeBackground();
        this.onLaunch({
          playerFaction: pf,
          enemyFaction: sec.owner,
          mapId: sec.mapId,
          difficulty: sec.isStronghold ? 'warlord' : 'veteran',
          victory: sec.isStronghold ? 'annihilate' : 'take_hold',
          format: '1v1',
          mode: sec.isStronghold ? 'stronghold' : 'skirmish',
          seed: this.profile.campaignTurn * 101 + sec.x,
          sectorId: sec.id,
        });
      });
    });

    body.querySelectorAll('[data-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-buy') as (typeof COMMANDER_WARGEAR)[number]['id'];
        const wg = COMMANDER_WARGEAR.find((w) => w.id === id);
        if (!wg || this.profile.honour < wg.costHonour) return;
        this.profile.honour -= wg.costHonour;
        this.profile.unlockedWargear.push(id);
        this.profile.equippedWargear.push(id);
        saveProfile(this.profile);
        this.render();
      });
    });

    body.querySelectorAll('[data-eq]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-eq') as (typeof COMMANDER_WARGEAR)[number]['id'];
        if (this.profile.equippedWargear.includes(id)) {
          this.profile.equippedWargear = this.profile.equippedWargear.filter((x) => x !== id);
        } else {
          this.profile.equippedWargear.push(id);
        }
        saveProfile(this.profile);
        this.render();
      });
    });
  }

  private renderPainter(body: Element): void {
    const scheme = this.profile.paintSchemes[this.painterFaction];
    body.innerHTML = `
      <div class="panel-grid">
        <div class="card">
          <h3>3D Army Painter Studio</h3>
          <label>${this.t('faction')}
            <select id="pt-f">${Object.values(FACTIONS).map((f) => `<option value="${f.id}" ${f.id === this.painterFaction ? 'selected' : ''}>${f.name}</option>`).join('')}</select>
          </label>
          <div class="two-col">
            <label>Primary <input type="color" id="c-pri" value="${scheme.primary}"></label>
            <label>Secondary <input type="color" id="c-sec" value="${scheme.secondary}"></label>
            <label>Metallic Trim <input type="color" id="c-trm" value="${scheme.trim}"></label>
            <label>Emissive Glow <input type="color" id="c-emi" value="${scheme.emissive}"></label>
          </div>
          <h4>Chapter Presets</h4>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            ${PRESET_PAINT_SCHEMES.map((p) => `<button data-preset="${p.id}">${p.name}</button>`).join('')}
          </div>
        </div>
      </div>
    `;

    (body.querySelector('#pt-f') as HTMLSelectElement).onchange = (e) => {
      this.painterFaction = (e.target as HTMLSelectElement).value as FactionId;
      this.mountBackgroundScene();
      this.render();
    };

    const bindColor = (sel: string, key: 'primary' | 'secondary' | 'trim' | 'emissive') => {
      (body.querySelector(sel) as HTMLInputElement).oninput = (e) => {
        scheme[key] = (e.target as HTMLInputElement).value;
        scheme.id = `${this.painterFaction}_custom_${Date.now()}`;
        saveProfile(this.profile);
        this.mountBackgroundScene();
      };
    };
    bindColor('#c-pri', 'primary');
    bindColor('#c-sec', 'secondary');
    bindColor('#c-trm', 'trim');
    bindColor('#c-emi', 'emissive');

    body.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = PRESET_PAINT_SCHEMES.find((p) => p.id === btn.getAttribute('data-preset'));
        if (!preset) return;
        this.profile.paintSchemes[this.painterFaction] = { ...preset, id: `${this.painterFaction}_${preset.id}` };
        saveProfile(this.profile);
        this.mountBackgroundScene();
        this.render();
      });
    });
  }

  disposeBackground(): void {
    cancelAnimationFrame(this.bgRaf);
    if (this.bgRenderer) {
      this.bgRenderer.dispose();
      this.bgRenderer = null;
    }
  }
}
