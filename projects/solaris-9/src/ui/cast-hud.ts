import { CAST_CHARACTERS, type CharacterId } from '../data/cast-data';
import { getLocale, t } from '../i18n';
import type { PlatformBridge } from '../platform/native-bridge';
import type {
  CharacterEmote,
  CharacterStageModule,
  LightingMood,
  ProjectedCallout,
  RenderPassMode,
} from '../render/character-stage';

export class CastHud {
  private readonly root = document.createElement('div');
  private readonly calloutLayer = document.createElement('div');
  private readonly panel = document.createElement('div');
  private selectedChar: CharacterId = 'bramble-7';
  private passMode: RenderPassMode = 'final';
  private mood: LightingMood = 'midnight';
  private emote: CharacterEmote = 'idle';

  constructor(
    private readonly stage: CharacterStageModule,
    private readonly bridge: PlatformBridge
  ) {
    this.root.style.cssText = 'position:relative;flex:1;display:flex;flex-direction:column;justify-content:flex-end;min-height:0;';
    this.calloutLayer.className = 'callout-layer';
    this.panel.className = 'hud-panel glass-bar interactive';
    this.root.append(this.calloutLayer, this.panel);
    this.render();
  }

  getElement(): HTMLElement {
    return this.root;
  }

  updateCallouts(pins: ProjectedCallout[]): void {
    const loc = getLocale();
    this.calloutLayer.innerHTML = '';
    for (const p of pins) {
      if (!p.visible) continue;
      const el = document.createElement('div');
      el.className = 'callout-pin';
      el.style.left = `${p.x.toFixed(1)}px`;
      el.style.top = `${p.y.toFixed(1)}px`;
      el.textContent = p.label[loc];
      this.calloutLayer.appendChild(el);
    }
  }

  render(): void {
    const dict = t();
    const loc = getLocale();
    const charSpec = CAST_CHARACTERS.find((c) => c.id === this.selectedChar)!;

    this.panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;">
        <div>
          <strong style="font-size:15px;color:${charSpec.accentColor}">${charSpec.name[loc]}</strong>
          <span style="font-size:11px;color:var(--text-muted);margin-left:6px;">${charSpec.role[loc]}</span>
        </div>
        <span style="font-size:10px;color:var(--text-muted);font-family:monospace;">${charSpec.polyCount} · ${charSpec.rigJoints} joints</span>
      </div>
      <div style="font-size:11px;color:var(--text-muted);line-height:1.35;">${charSpec.bio[loc]}</div>
      <div class="chip-row" data-role="chars"></div>
      <div class="chip-row" data-role="passes"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;">
        <div class="chip-row" data-role="moods" style="flex:1;"></div>
        <div class="chip-row" data-role="emotes"></div>
      </div>
    `;

    const charsRow = this.panel.querySelector('[data-role="chars"]')!;
    for (const c of CAST_CHARACTERS) {
      const btn = document.createElement('button');
      btn.className = `chip ${c.id === this.selectedChar ? 'active' : ''}`;
      btn.textContent = c.name[loc];
      btn.onclick = () => {
        this.bridge.hapticImpact('light');
        this.selectedChar = c.id;
        void this.stage.setCharacter(c.id);
        this.render();
      };
      charsRow.appendChild(btn);
    }

    const passesRow = this.panel.querySelector('[data-role="passes"]')!;
    const passes: RenderPassMode[] = ['final', 'clay', 'wireframe', 'uv', 'cutaway'];
    for (const p of passes) {
      const btn = document.createElement('button');
      btn.className = `chip brass ${p === this.passMode ? 'active' : ''}`;
      btn.textContent = dict.stage.passes[p];
      btn.onclick = () => {
        this.bridge.hapticImpact('medium');
        this.passMode = p;
        this.stage.setRenderPass(p);
        this.render();
      };
      passesRow.appendChild(btn);
    }

    const moodsRow = this.panel.querySelector('[data-role="moods"]')!;
    const moods: LightingMood[] = ['midnight', 'golden', 'alert', 'studio'];
    for (const m of moods) {
      const btn = document.createElement('button');
      btn.className = `chip ${m === this.mood ? 'active' : ''}`;
      btn.textContent = dict.stage.moods[m];
      btn.onclick = () => {
        this.bridge.hapticImpact('light');
        this.mood = m;
        this.stage.setLightingMood(m);
        this.render();
      };
      moodsRow.appendChild(btn);
    }

    const emotesRow = this.panel.querySelector('[data-role="emotes"]')!;
    const emotes: CharacterEmote[] = ['idle', 'happy', 'curious', 'alert'];
    for (const e of emotes) {
      const btn = document.createElement('button');
      btn.className = `chip ${e === this.emote ? 'active' : ''}`;
      btn.textContent = dict.stage.emoteNames[e];
      btn.onclick = () => {
        this.bridge.hapticImpact('light');
        this.emote = e;
        this.stage.setEmote(e);
        this.render();
      };
      emotesRow.appendChild(btn);
    }
  }
}
