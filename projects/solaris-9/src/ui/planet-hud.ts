import { cinemaScore } from '../audio/cinema-score';
import type { ProgressStore } from '../core/progress-store';
import { SOLARIS_BIOMES, type BiomeId, type BotanicalScanSpot } from '../data/biomes-data';
import { LENTICULAR_CARDS } from '../data/lore-cards';
import { getLocale, t } from '../i18n';
import type { PlatformBridge } from '../platform/native-bridge';
import type { DioramaStageModule } from '../render/diorama-sets';
import type { PlanetGlobeModule } from '../render/planet-globe';
import type { StageEngine } from '../render/stage-engine';

export class PlanetHud {
  private readonly root = document.createElement('div');
  private readonly panel = document.createElement('div');
  private mode: 'globe' | 'diorama' = 'globe';
  private activeBiomeId: BiomeId = 'greenhouse-04';

  constructor(
    private readonly engine: StageEngine,
    private readonly globe: PlanetGlobeModule,
    private readonly diorama: DioramaStageModule,
    private readonly progress: ProgressStore,
    private readonly bridge: PlatformBridge,
    private readonly showToast: (msg: string) => void
  ) {
    this.root.style.cssText = 'flex:1;display:flex;flex-direction:column;justify-content:flex-end;min-height:0;';
    this.panel.className = 'hud-panel glass-bar interactive';
    this.root.appendChild(this.panel);
    this.render();
  }

  getElement(): HTMLElement {
    return this.root;
  }

  enterBiome(id: BiomeId): void {
    this.bridge.hapticImpact('medium');
    this.activeBiomeId = id;
    this.mode = 'diorama';
    this.diorama.setBiome(id);
    this.engine.setModule(this.diorama);
    cinemaScore.playFloraChime(587.33);
    this.render();
  }

  returnToGlobe(): void {
    this.bridge.hapticImpact('light');
    this.mode = 'globe';
    this.engine.setModule(this.globe);
    this.render();
  }

  handleScanSpot(spot: BotanicalScanSpot): void {
    cinemaScore.playFloraChime(spot.frequencyHz);
    this.bridge.hapticImpact('success');
    if (spot.unlocksCardId) {
      const newlyUnlocked = this.progress.recordFloraScan(spot.id, spot.unlocksCardId);
      const loc = getLocale();
      const card = LENTICULAR_CARDS.find((c) => c.id === spot.unlocksCardId);
      if (newlyUnlocked && card) {
        this.showToast(`${t().planet.unlockedCardToast} ${card.title[loc]}`);
      } else {
        this.showToast(`${spot.name[loc]} (${spot.speciesCode})`);
      }
      this.render();
    }
  }

  render(): void {
    const dict = t();
    const loc = getLocale();
    const state = this.progress.getState();
    const totalSpots = SOLARIS_BIOMES.reduce((sum, b) => sum + b.scanSpots.length, 0);
    const biome = SOLARIS_BIOMES.find((b) => b.id === this.activeBiomeId)!;

    if (this.mode === 'globe') {
      this.panel.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div>
            <strong style="font-size:14px;color:var(--accent-flora);">${dict.planet.title}</strong>
            <div style="font-size:11px;color:var(--text-muted);">${dict.planet.scanPrompt}</div>
          </div>
          <span style="font-size:11px;font-weight:700;color:var(--accent-brass);">${state.scannedFloraIds.length}/${totalSpots}</span>
        </div>
        <div class="chip-row" data-role="biomes"></div>
      `;
    } else {
      this.panel.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div>
            <span style="font-size:10px;font-weight:800;color:${biome.accentColor};letter-spacing:0.08em;">${biome.act}</span>
            <strong style="font-size:15px;margin-left:6px;">${biome.title[loc]}</strong>
            <div style="font-size:11px;color:var(--text-muted);">${biome.subtitle[loc]}</div>
          </div>
          <button class="pill-btn" data-role="back-globe">${dict.planet.backToGlobe}</button>
        </div>
        <div style="font-size:11px;color:var(--text-primary);line-height:1.35;">${biome.storyBeat[loc]}</div>
        <div class="chip-row" data-role="spots"></div>
        <div class="chip-row" data-role="biomes"></div>
      `;

      const backBtn = this.panel.querySelector('[data-role="back-globe"]') as HTMLButtonElement;
      backBtn.onclick = () => this.returnToGlobe();

      const spotsRow = this.panel.querySelector('[data-role="spots"]')!;
      for (const spot of biome.scanSpots) {
        const scanned = state.scannedFloraIds.includes(spot.id);
        const btn = document.createElement('button');
        btn.className = `chip ${scanned ? 'active' : ''}`;
        btn.textContent = `${scanned ? '✓' : '◎'} ${spot.name[loc]}`;
        btn.onclick = () => this.handleScanSpot(spot);
        spotsRow.appendChild(btn);
      }
    }

    const biomesRow = this.panel.querySelector('[data-role="biomes"]')!;
    for (const b of SOLARIS_BIOMES) {
      const btn = document.createElement('button');
      btn.className = `chip brass ${this.mode === 'diorama' && b.id === this.activeBiomeId ? 'active' : ''}`;
      btn.textContent = `${b.act} · ${b.title[loc]}`;
      btn.onclick = () => this.enterBiome(b.id);
      biomesRow.appendChild(btn);
    }
  }
}
