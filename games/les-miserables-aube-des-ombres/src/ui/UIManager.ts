import { ASPECTS, ASPECT_LIST } from '../data/aspects';
import { CHAPTERS, CHAPTER_MAP } from '../data/chapters';
import { CUTSCENE_LIST } from '../data/cutscenes';
import { HEROES, HERO_LIST } from '../data/heroes';
import { LETTERS } from '../data/letters';
import type {
  ChapterId,
  DamageNumber,
  HeroId,
  HudSnapshot,
  HubSpotId,
  UpgradeId,
} from '../data/types';
import { HUB_SPOT_LIST, UPGRADES, UPGRADE_LIST } from '../data/upgrades';
import { getLang, loc, setLang, t } from '../i18n';
import type { Game } from '../game/Game';
import { resolveEnding } from '../game/endings';

type PanelKind = HubSpotId | 'pause' | 'tutorial';

function esc(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function onOff(value: boolean): string {
  return value ? t('on') : t('off');
}

export class UIManager {
  private readonly root: HTMLElement;
  private readonly game: Game;
  private snap: HudSnapshot | null = null;
  private activePanel: PanelKind | null = null;
  private panelOrigin: HudSnapshot['mode'] = 'title';
  private titleKey = '';
  private hudKey = '';
  private cutsceneKey = '';
  private endingKey = '';
  private bannerTimer = 0;
  private lastModalFocus: HTMLElement | null = null;
  private tutorialAutoChecked = false;

  onInstallClick: (() => void) | null = null;
  canInstall = false;

  private readonly titleEl: HTMLDivElement;
  private readonly hudEl: HTMLDivElement;
  private readonly touchEl: HTMLDivElement;
  private readonly cutsceneEl: HTMLDivElement;
  private readonly endingEl: HTMLDivElement;
  private readonly modalEl: HTMLDivElement;
  private readonly dmgLayerEl: HTMLDivElement;
  private readonly bannerEl: HTMLDivElement;

  constructor(root: HTMLElement, game: Game) {
    this.root = root;
    this.game = game;
    this.titleEl = this.make('div', 'lm-title hidden');
    this.hudEl = this.make('div', 'lm-hud hidden');
    this.touchEl = this.make('div', 'lm-touch hidden');
    this.cutsceneEl = this.make('div', 'lm-cutscene hidden');
    this.endingEl = this.make('div', 'lm-ending hidden');
    this.modalEl = this.make('div', 'lm-modal-backdrop hidden');
    this.dmgLayerEl = this.make('div', 'lm-dmg-layer');
    this.bannerEl = this.make('div', 'lm-banner');
    this.modalEl.setAttribute('aria-live', 'off');
    this.root.append(this.titleEl, this.hudEl, this.touchEl, this.cutsceneEl, this.endingEl, this.dmgLayerEl, this.bannerEl, this.modalEl);
    if ((window.matchMedia?.('(pointer: coarse)').matches ?? false) && (navigator.maxTouchPoints ?? 0) > 0) {
      root.classList.add('has-touch');
    }
    this.setupTouch();
    root.addEventListener('click', (event) => void this.onClick(event));
    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    window.addEventListener('lm-langchange', () => this.refreshLanguage());
    game.onHudUpdate = (snap) => this.onHud(snap);
    game.onBanner = (text, tone) => this.showBanner(text, tone);
    game.onDamageNumber = (ev) => this.spawnDamage(ev);
    game.onOpenSpot = (spot) => this.openPanel(spot);
    game.emitHud();
  }

  private make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
    const el = document.createElement(tag);
    el.className = className;
    return el;
  }

  setInstallAvailable(available: boolean): void {
    this.canInstall = available;
    this.titleKey = '';
    if (this.snap) this.onHud(this.snap);
  }

  /* ------------------------------------------------------------ snapshots */

  private onHud(snap: HudSnapshot): void {
    this.snap = snap;
    const inGame = snap.mode === 'hub' || snap.mode === 'chapter';
    this.titleEl.classList.toggle('hidden', snap.mode !== 'title');
    this.hudEl.classList.toggle('hidden', !inGame);
    this.touchEl.classList.toggle('hidden', !inGame);
    this.touchEl.classList.toggle('hub-mode', snap.mode === 'hub');
    this.cutsceneEl.classList.toggle('hidden', snap.mode !== 'cutscene' || !snap.cutscene);
    this.endingEl.classList.toggle('hidden', snap.mode !== 'ending' || !snap.ending);
    this.bannerEl.classList.toggle('hidden', snap.mode === 'cutscene' || snap.mode === 'ending');

    if (snap.mode === 'title') {
      const key = `title:${snap.lang}:${this.game.state.hasProgress()}:${this.canInstall}:${snap.coOp}:${this.game.state.data.settings.music || this.game.state.data.settings.sfx}`;
      if (key !== this.titleKey) {
        this.titleKey = key;
        this.renderTitle();
      }
    } else if (snap.mode === 'cutscene' && snap.cutscene) {
      const cs = snap.cutscene;
      const key = `cs:${cs.id}:${cs.index}:${snap.lang}:${Boolean(cs.choice)}`;
      if (key !== this.cutsceneKey) {
        this.cutsceneKey = key;
        this.cutsceneEl.innerHTML = this.renderCutsceneHtml(cs);
      }
    } else if (snap.mode === 'ending' && snap.ending) {
      const key = `end:${snap.ending.id}:${snap.lang}`;
      if (key !== this.endingKey) {
        this.endingKey = key;
        this.endingEl.innerHTML = this.renderEndingHtml(snap.ending);
      }
    } else if (inGame) {
      const key = `hud:${snap.mode}:${snap.chapterId}:${snap.lang}:${snap.coOp}:${snap.players.length}`;
      if (key !== this.hudKey) {
        this.hudKey = key;
        this.buildHud(snap);
      }
      this.updateHud(snap);
      if (!this.tutorialAutoChecked && snap.mode === 'hub' && !this.game.state.data.tutorialSeen && !this.activePanel) {
        this.tutorialAutoChecked = true;
        this.openPanel('tutorial');
      }
      if (snap.mode === 'chapter') this.tutorialAutoChecked = true;
    }
  }

  private refreshLanguage(): void {
    this.titleKey = '';
    this.hudKey = '';
    this.cutsceneKey = '';
    this.endingKey = '';
    if (this.activePanel) this.renderPanel();
    this.game.emitHud();
  }

  private filmHref(): string {
    const prefix = window.location.pathname.includes('/dist/') ? '../../../' : '../../';
    return `${prefix}projects/les-miserables-film/`;
  }

  /* ------------------------------------------------------------ title */

  private renderTitle(): void {
    const state = this.game.state;
    const soundOn = state.data.settings.music || state.data.settings.sfx;
    this.titleEl.innerHTML = `<div class="title-vignette"></div>
      <div class="title-frame">
        <div class="title-candle" aria-hidden="true"><span class="flame"></span><span class="wax"></span></div>
        <p class="title-kicker">Victor Hugo · 1862 · Paris</p>
        <h1>${esc(t('appName'))}</h1>
        <p class="title-sub">${esc(t('appSubtitle'))}</p>
        <p class="title-tag">${esc(t('tagline'))}</p>
        <p class="title-blurb">${esc(t('introBlurb'))}</p>
        <div class="title-actions">
          <button class="lm-btn primary" type="button" data-action="new-game">${esc(t('newGame'))} <span>→</span></button>
          ${state.hasProgress() ? `<button class="lm-btn" type="button" data-action="continue">${esc(t('continueGame'))}</button>` : ''}
        </div>
        <div class="title-secondary">
          <button type="button" data-action="open-panel" data-panel="chapitres">${esc(t('chapters'))}</button>
          <button type="button" data-action="open-panel" data-panel="theatre">${esc(t('theatre'))}</button>
          <button type="button" data-action="toggle-coop">${esc(t('coOp'))}: ${state.data.coOp ? esc(t('on')) : esc(t('off'))}</button>
          <button type="button" data-action="lang">${esc(t('language'))}</button>
          <button type="button" data-action="sound">${soundOn ? '♪' : '🔇'} ${esc(soundOn ? t('soundOn') : t('soundOff'))}</button>
          ${this.canInstall ? `<button type="button" data-action="install">${esc(t('install'))}</button>` : ''}
        </div>
        <p class="title-foot">${esc(t('inspiredBy'))}</p>
        <a class="title-film" href="${this.filmHref()}" target="_blank" rel="noopener">${esc(t('linkFilm'))} ↗</a>
      </div>`;
  }

  /* ------------------------------------------------------------ HUD */

  private buildHud(snap: HudSnapshot): void {
    const isHub = snap.mode === 'hub';
    this.hudEl.classList.toggle('is-hub', isHub);
    const dock = isHub
      ? `<div class="hub-dock" id="hub-dock">${HUB_SPOT_LIST.map(
          (spot) =>
            `<button class="dock-btn" type="button" data-spot="${spot.id}"><b>${spot.icon}</b><span>${esc(loc(spot.name))}</span></button>`,
        ).join('')}<button class="dock-btn" type="button" data-action="toggle-coop"><b>⚭</b><span>${esc(t('coOp'))}: ${snap.coOp ? esc(t('on')) : esc(t('off'))}</span></button></div>`
      : '';
    this.hudEl.innerHTML = `
      <div class="hud-top">
        <div class="hud-badge">
          <small id="hud-small"></small>
          <b id="hud-title"></b>
          <span id="hud-place"></span>
        </div>
        <div class="hud-center">
          <div class="aube-meter" title="${esc(t('jardinAubeHint'))}">
            <span class="aube-symbol">☼</span>
            <div class="aube-track"><div class="aube-fill" id="hud-aube-fill"></div></div>
            <b id="hud-aube-val">0</b>
          </div>
          <div class="wave-pill" id="hud-wave"></div>
        </div>
        <div class="hud-actions">
          <button class="icon-btn" type="button" data-action="lang" aria-label="${esc(t('language'))}">${snap.lang === 'it' ? 'EN' : 'IT'}</button>
          <button class="icon-btn" type="button" data-action="sound" aria-label="${esc(t('soundOn'))}">${this.game.state.data.settings.music || this.game.state.data.settings.sfx ? '♪' : '🔇'}</button>
          <button class="icon-btn" type="button" data-action="open-panel" data-panel="pause" aria-label="${esc(t('pause'))}">☰</button>
        </div>
      </div>
      <p class="hud-objective" id="hud-objective"></p>
      <div class="boss-bar hidden" id="hud-boss">
        <div class="boss-head"><span id="hud-boss-name"></span><small id="hud-boss-weak"></small></div>
        <div class="boss-track"><div class="boss-fill" id="hud-boss-fill"></div></div>
      </div>
      <div class="hud-players" id="hud-players">
        ${snap.players
          .map(
            (p) => `<div class="player-card" data-player="${p.index}">
              <div class="player-head"><span class="player-tag">${esc(p.index === 0 ? t('hudPlayer1') : t('hudPlayer2'))}</span><b data-f="name"></b><span class="player-hp" data-f="hp"></span></div>
              <div class="hp-track"><div class="hp-fill" data-f="hpfill"></div></div>
              <div class="aspect-row">${ASPECT_LIST.map(
                (a) => `<span class="aspect-chip" data-chipl="${a.id}"><i>${a.symbol}</i>${esc(loc(a.name))}</span>`,
              ).join('')}</div>
              <div class="ability-row">
                <span class="ability-pill" data-abl="dash">≋ ${esc(t('hudDash'))}</span>
                <span class="ability-pill" data-abl="special">✧ ${esc(t('hudSpecial'))}</span>
              </div>
            </div>`,
          )
          .join('')}
      </div>
      <div class="hud-prompt hidden" id="hud-prompt"></div>
      ${dock}`;
  }

  private updateHud(snap: HudSnapshot): void {
    const isHub = snap.mode === 'hub';
    const q = <T extends HTMLElement>(sel: string): T | null => this.hudEl.querySelector<T>(sel);
    const small = q('#hud-small');
    const title = q('#hud-title');
    const place = q('#hud-place');
    const objective = q('#hud-objective');
    if (isHub) {
      if (small) small.textContent = t('hubSubtitle');
      if (title) title.textContent = t('hubTitle');
      if (place) place.textContent = '';
      if (objective) objective.textContent = t('hubWalkHint');
    } else {
      const chapter = snap.chapterId ? CHAPTER_MAP[snap.chapterId] : null;
      if (small) small.textContent = t('hudChapter', { n: snap.chapterNumber });
      if (title) title.textContent = snap.chapterTitle;
      if (place) place.textContent = chapter ? loc(chapter.place) : '';
      if (objective) objective.textContent = snap.objective;
    }
    const aubeVal = isHub ? this.game.state.totalAube() : snap.aube;
    const aubeFill = q('#hud-aube-fill');
    const aubeLabel = q('#hud-aube-val');
    if (aubeLabel) aubeLabel.textContent = String(aubeVal);
    if (aubeFill) aubeFill.style.width = `${Math.min(100, (aubeVal / (isHub ? 400 : 100)) * 100)}%`;

    const wave = q('#hud-wave');
    if (wave) {
      if (isHub) {
        wave.textContent = `${t('eclats')}: ${snap.eclats}`;
      } else if (snap.boss) {
        wave.textContent = t('hudBossWave');
      } else {
        const waveNumber = Math.max(1, Math.min(snap.wave, Math.max(1, snap.waveTotal)));
        const waveText = t('hudWave', { n: waveNumber, total: snap.waveTotal });
        wave.textContent = `${waveText} · ${t('hudEnemies', { n: snap.enemiesLeft })}`;
      }
    }

    const boss = q('#hud-boss');
    if (boss) {
      if (snap.boss) {
        boss.classList.remove('hidden');
        const name = q('#hud-boss-name');
        const weak = q('#hud-boss-weak');
        const fill = q('#hud-boss-fill');
        if (name) name.textContent = `${snap.boss.name} — ${snap.boss.title}`;
        if (weak) weak.textContent = t('hudBossWeak', { aspect: loc(ASPECTS[snap.boss.weakness].name) });
        if (fill) {
          fill.style.width = `${Math.max(0, (snap.boss.hp / snap.boss.maxHp) * 100)}%`;
          fill.style.background = ASPECTS[snap.boss.weakness].cssColor;
        }
      } else {
        boss.classList.add('hidden');
      }
    }

    for (const p of snap.players) {
      const card = this.hudEl.querySelector<HTMLElement>(`.player-card[data-player="${p.index}"]`);
      if (!card) continue;
      const name = card.querySelector<HTMLElement>('[data-f="name"]');
      const hp = card.querySelector<HTMLElement>('[data-f="hp"]');
      const hpFill = card.querySelector<HTMLElement>('[data-f="hpfill"]');
      if (name) name.textContent = p.name;
      if (hp) hp.textContent = `${p.downTimer > 0 ? t('hudRevive') : `${p.hp}/${p.maxHp}`}`;
      if (hpFill) {
        hpFill.style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
        hpFill.classList.toggle('low', p.hp / p.maxHp < 0.3);
      }
      card.querySelectorAll<HTMLElement>('.aspect-chip').forEach((chip) => {
        const active = chip.dataset.chipl === p.aspect;
        chip.classList.toggle('active', active);
        const def = ASPECTS[chip.dataset.chipl as keyof typeof ASPECTS];
        if (def) chip.style.color = active ? def.cssColor : '';
      });
      const dash = card.querySelector<HTMLElement>('[data-abl="dash"]');
      const special = card.querySelector<HTMLElement>('[data-abl="special"]');
      if (dash) dash.classList.toggle('cooling', p.dashCooldown > 0.05);
      if (special) {
        special.classList.toggle('cooling', p.specialCooldown > 0.05);
        special.textContent = p.specialCooldown > 0.05 ? `✧ ${t('hudSpecial')} ${p.specialCooldown.toFixed(1)}s` : `✧ ${t('hudSpecial')}`;
      }
      card.classList.toggle('is-down', p.downTimer > 0);
    }

    const prompt = q('#hud-prompt');
    if (prompt) {
      if (snap.prompt) {
        prompt.classList.remove('hidden');
        prompt.innerHTML = `<kbd>E</kbd><span>${esc(snap.prompt)}</span>`;
      } else {
        prompt.classList.add('hidden');
        prompt.innerHTML = '';
      }
    }
    this.hudEl.querySelectorAll<HTMLButtonElement>('.dock-btn[data-spot]').forEach((btn) => {
      btn.classList.toggle('active', snap.prompt !== null && snap.prompt.includes(this.spotName(btn.dataset.spot as HubSpotId)));
    });
    this.syncTouchLabels(snap);
  }

  private spotName(id: HubSpotId): string {
    const def = HUB_SPOT_LIST.find((spot) => spot.id === id);
    return def ? loc(def.name) : id;
  }

  private syncTouchLabels(snap: HudSnapshot): void {
    const p1 = snap.players[0];
    const aspectBtn = this.touchEl.querySelector<HTMLElement>('[data-touch="aspect"]');
    if (aspectBtn && p1) {
      const def = ASPECTS[p1.aspect];
      aspectBtn.textContent = def.symbol;
      aspectBtn.style.color = def.cssColor;
      aspectBtn.setAttribute('aria-label', `${t('touchAspect')}: ${loc(def.name)}`);
    }
  }

  /* ------------------------------------------------------------ cutscene & ending */

  private renderCutsceneHtml(cs: NonNullable<HudSnapshot['cutscene']>): string {
    const choice = cs.choice
      ? `<div class="cs-choice"><p class="cs-choice-prompt">${esc(cs.choice.prompt)}</p><div class="cs-choice-options">${cs.choice.options
          .map(
            (option, index) =>
              `<button class="lm-btn ${index === 0 ? 'primary' : ''}" type="button" data-choice="${esc(option.id)}">${esc(option.label)}</button>`,
          )
          .join('')}</div></div>`
      : '';
    return `<div class="cs-mood-${cs.mood}">
      <div class="cs-bar top"></div>
      <div class="cs-bar bottom"></div>
      <div class="cs-topline">
        <span class="cs-group">${esc(cs.title)}</span>
        <span class="cs-count">${esc(t('cutsceneSlideOf', { n: cs.index, total: cs.total }))}</span>
      </div>
      <div class="cs-line" aria-hidden="true"></div>
      <div class="cs-content">
        ${cs.slideTitle ? `<p class="cs-slide-title">${esc(cs.slideTitle)}</p>` : ''}
        ${cs.speaker ? `<p class="cs-speaker">${esc(cs.speaker)}</p>` : ''}
        <p class="cs-text">${esc(cs.text)}</p>
        ${choice}
        <div class="cs-controls">
          ${cs.choice ? '' : `<button class="lm-btn primary" type="button" data-action="cutscene-next">${esc(t('cutsceneNext'))} <span>→</span></button>`}
          ${cs.canSkip ? `<button class="lm-btn ghost" type="button" data-action="cutscene-skip">${esc(t('cutsceneSkip'))}</button>` : ''}
        </div>
      </div>
      <p class="cs-auto">${esc(t('cutsceneAuto'))}</p>
    </div>`;
  }

  private renderEndingHtml(ending: NonNullable<HudSnapshot['ending']>): string {
    return `<div class="ending-vignette"></div>
      <div class="ending-card">
        <p class="eyebrow">${esc(t('endingKicker'))}</p>
        <h1>${esc(ending.title)}</h1>
        <h2>${esc(ending.subtitle)}</h2>
        <p class="ending-body">${esc(ending.body)}</p>
        <div class="ending-epilogue"><h3>${esc(t('epilogue'))}</h3>${ending.epilogue
          .map((line) => `<p>${esc(line)}</p>`)
          .join('')}</div>
        <h3 class="ending-stats-title">${esc(t('endingStatsTitle'))}</h3>
        <div class="ending-stats">${ending.stats
          .map((stat) => `<div class="ending-stat"><b>${esc(stat.value)}</b><span>${esc(stat.label)}</span></div>`)
          .join('')}</div>
        <div class="ending-actions">
          <button class="lm-btn primary" type="button" data-action="ending-home">${esc(t('endingBackHome'))}</button>
          <button class="lm-btn" type="button" data-action="open-panel" data-panel="theatre">${esc(t('endingTheatre'))}</button>
          <button class="lm-btn ghost" type="button" data-action="ending-new">${esc(t('endingNewStory'))} ↺</button>
        </div>
        <p class="ending-credits">${esc(t('creditsBody'))}</p>
      </div>`;
  }

  /* ------------------------------------------------------------ modal panels */

  openPanel(panel: PanelKind): void {
    if (this.game.mode === 'cutscene' || this.game.mode === 'ending') {
      if (panel !== 'theatre') return;
    }
    if (!this.activePanel) {
      this.panelOrigin = this.snap?.mode ?? 'title';
      this.lastModalFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    this.activePanel = panel;
    if (this.game.mode === 'chapter' || this.game.mode === 'hub') this.game.setPaused(true);
    this.renderPanel();
    this.modalEl.classList.remove('hidden');
    requestAnimationFrame(() => {
      const first = this.modalEl.querySelector<HTMLElement>('button:not([disabled]), [href]');
      first?.focus({ preventScroll: true });
    });
  }

  closePanel(resume = true): void {
    if (!this.activePanel) return;
    this.activePanel = null;
    this.modalEl.classList.add('hidden');
    this.modalEl.innerHTML = '';
    if (resume && (this.game.mode === 'chapter' || this.game.mode === 'hub')) this.game.setPaused(false);
    const prev = this.lastModalFocus;
    this.lastModalFocus = null;
    if (prev && prev.isConnected) prev.focus({ preventScroll: true });
  }

  private renderPanel(): void {
    if (!this.activePanel) return;
    const panel = this.activePanel;
    let eyebrow = t('settings');
    let title = '';
    let lead = '';
    let body = '';
    const state = this.game.state;
    if (panel === 'pause') {
      title = t('pause');
      lead = t('hubSubtitle');
      const settings: Array<{ key: 'music' | 'sfx' | 'screenShake' | 'damageNumbers' | 'showHints'; label: string }> = [
        { key: 'music', label: t('music') },
        { key: 'sfx', label: t('sfx') },
        { key: 'screenShake', label: t('screenShake') },
        { key: 'damageNumbers', label: t('damageNumbers') },
        { key: 'showHints', label: t('showHints') },
      ];
      body = `<div class="menu-grid">
          ${settings
            .map(
              (item) =>
                `<button class="menu-item" type="button" data-action="toggle-setting" data-key="${item.key}"><b>${esc(item.label)}: ${esc(onOff(state.data.settings[item.key]))}</b></button>`,
            )
            .join('')}
          <button class="menu-item" type="button" data-action="lang"><b>${esc(t('language'))}</b><small>${esc(getLang() === 'it' ? 'Italiano → English' : 'English → Italiano')}</small></button>
          <button class="menu-item" type="button" data-action="open-panel" data-panel="tutorial"><b>${esc(t('tutorialTitle'))}</b><small>${esc(t('tutorialMove'))}</small></button>
        </div>
        <div class="modal-actions">
          ${this.game.mode === 'chapter' ? `<button class="lm-btn" type="button" data-action="restart-chapter">${esc(t('restartChapter'))}</button><button class="lm-btn" type="button" data-action="to-hub">${esc(t('backToHub'))}</button>` : ''}
          <button class="lm-btn" type="button" data-action="to-title">${esc(t('backToTitle'))}</button>
          <button class="lm-btn primary" type="button" data-action="close-panel">${esc(t('resume'))}</button>
        </div>
        <div class="modal-footer"><button class="text-btn danger" type="button" data-action="reset-all">${esc(t('resetSave'))}</button></div>`;
    } else if (panel === 'tutorial') {
      eyebrow = t('help');
      title = t('tutorialTitle');
      lead = t('tutorialMove');
      const rows = [
        ['WASD', t('tutorialMove')],
        ['⚔', t('tutorialAttack')],
        ['≋', t('tutorialDash')],
        ['✧', t('tutorialSpecial')],
        ['✹ ◈ ❖', t('tutorialAspect')],
        ['E', t('tutorialInfuse')],
        ['F', t('tutorialInteract')],
        ['2P', t('tutorialCoop')],
      ];
      body = `<div class="tutorial-rows">${rows
        .map(([key, text]) => `<div class="help-row"><kbd>${esc(key)}</kbd><span>${esc(text)}</span></div>`)
        .join('')}</div>
        <div class="modal-actions"><button class="lm-btn primary" type="button" data-action="tutorial-done">${esc(t('gotItStart'))}</button></div>`;
    } else if (panel === 'atelier') {
      eyebrow = t('hubTitle');
      title = t('atelierTitle');
      lead = `${t('atelierLead')} · ${t('eclats')}: ${state.data.eclats}`;
      body = `<div class="upgrade-grid">${UPGRADE_LIST.map((upgrade) => {
        const level = state.data.upgrades[upgrade.id];
        const maxed = level >= upgrade.maxLevel;
        const cost = state.upgradeCost(upgrade.id);
        const pips = Array.from({ length: upgrade.maxLevel }, (_, i) => `<i class="${i < level ? 'on' : ''}"></i>`).join('');
        return `<article class="upgrade-card ${maxed ? 'maxed' : ''}">
          <div class="upgrade-head"><h3>${esc(loc(upgrade.name))}</h3><span class="pips">${pips}</span></div>
          <p>${esc(loc(upgrade.desc))}</p>
          <button class="lm-btn ${maxed ? 'ghost' : state.data.eclats >= cost ? 'primary' : ''}" type="button" data-action="buy-upgrade" data-upgrade="${upgrade.id}" ${maxed ? 'disabled' : ''}>
            ${maxed ? esc(t('maxed')) : esc(t('buy', { cost }))}
          </button>
        </article>`;
      }).join('')}</div>`;
    } else if (panel === 'compagnons') {
      eyebrow = t('hubTitle');
      title = t('compagnonsTitle');
      lead = t('compagnonsLead');
      const slots: Array<{ slot: 1 | 2; selected: HeroId }> = [
        { slot: 1, selected: state.data.selectedHeroP1 },
        { slot: 2, selected: state.data.selectedHeroP2 },
      ];
      body = `<div class="coop-row"><button class="lm-btn ${state.data.coOp ? 'primary' : ''}" type="button" data-action="toggle-coop">${esc(t('coOp'))}: ${esc(onOff(state.data.coOp))}</button><small>${esc(t('coOpHint'))}</small></div>
        <div class="hero-slots">${slots
          .map(
            ({ slot, selected }) => `<section class="hero-slot"><h3>${esc(slot === 1 ? t('slotP1') : t('slotP2'))}</h3><div class="hero-grid">${HERO_LIST.map((hero) => {
              const unlocked = state.data.unlockedHeroes.includes(hero.id);
              const active = selected === hero.id;
              const unlockChapter = hero.unlock !== 'start' && !unlocked ? CHAPTER_MAP[hero.unlock] : null;
              return `<button class="hero-card ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}" type="button" data-action="select-hero" data-slot="${slot}" data-hero="${hero.id}">
                <span class="hero-sigil" style="color:${'#' + hero.color.toString(16).padStart(6, '0')}">✦</span>
                <b>${esc(loc(hero.name))}</b>
                <small>${esc(loc(hero.epithet))} · ${esc(loc(hero.weapon))}</small>
                <p>${esc(unlocked ? loc(hero.blurb) : t('unlockedAt', { chapter: unlockChapter ? loc(unlockChapter.title) : '' }))}</p>
              </button>`;
            }).join('')}</div></section>`,
          )
          .join('')}</div>`;
    } else if (panel === 'chapitres') {
      eyebrow = t('hubTitle');
      title = t('chapterSelectTitle');
      lead = t('chapterSelectLead');
      body = `<div class="chapter-list">${CHAPTERS.map((chapter) => {
        const unlocked = state.isChapterUnlocked(chapter.id);
        const complete = state.data.completedChapters.includes(chapter.id);
        const best = state.data.chapterAube[chapter.id] ?? 0;
        const prev = CHAPTERS[chapter.number - 2];
        return `<article class="chapter-row ${unlocked ? '' : 'locked'} ${complete ? 'done' : ''}">
          <span class="chapter-num">${String(chapter.number).padStart(2, '0')}</span>
          <div class="chapter-info">
            <h3>${esc(loc(chapter.title))}</h3>
            <small>${esc(loc(chapter.subtitle))} · ${esc(loc(chapter.place))}</small>
            <p>${esc(loc(chapter.objective))}</p>
            ${complete ? `<em>${esc(t('chapterCompleted'))} · ${esc(t('chapterBestAube', { n: best }))}</em>` : unlocked ? '' : `<em>${esc(t('chapterLockedHint', { chapter: prev ? loc(prev.title) : '' }))}</em>`}
          </div>
          <button class="lm-btn ${unlocked ? 'primary' : 'ghost'}" type="button" data-action="start-chapter" data-chapter="${chapter.id}" ${unlocked ? '' : 'disabled'}>${esc(unlocked ? t('chapterStart') : t('chapterLocked'))}</button>
        </article>`;
      }).join('')}</div>`;
    } else if (panel === 'bibliotheque') {
      eyebrow = t('hubTitle');
      title = t('bibliothequeTitle');
      lead = t('bibliothequeLead', { found: state.data.letters.length, total: LETTERS.length });
      body = `<div class="letter-grid">${LETTERS.map((letter) => {
        const found = state.data.letters.includes(letter.id);
        const chapter = CHAPTER_MAP[letter.chapter];
        return `<article class="letter-card ${found ? '' : 'locked'}">
          <h3>${found ? `✉ ${esc(loc(letter.title))}` : `✉ ${esc(t('letterLocked'))}`}</h3>
          <small>${esc(loc(chapter.title))}</small>
          <p>${found ? esc(loc(letter.body)) : esc(t('letterLockedHint', { chapter: loc(chapter.title) }))}</p>
        </article>`;
      }).join('')}</div>`;
    } else if (panel === 'theatre') {
      eyebrow = t('hubTitle');
      title = t('theatreTitle');
      lead = t('theatreLead');
      const groups = new Map<string, typeof CUTSCENE_LIST>();
      for (const cs of CUTSCENE_LIST) {
        const key = cs.group.it;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(cs);
      }
      const sections = [...groups.entries()]
        .map(
          ([, list]) => `<section class="theatre-group"><h3>${esc(loc(list[0].group))}</h3>${list
            .map((cs) => {
              const seen = state.hasSeenCutscene(cs.id);
              return `<div class="theatre-row ${seen ? '' : 'locked'}">
                <div><b>${seen ? esc(loc(cs.title)) : esc(t('theatreLocked'))}</b><small>${esc(loc(cs.group))}</small></div>
                <button class="lm-btn ${seen ? '' : 'ghost'}" type="button" data-action="replay-cutscene" data-cutscene="${cs.id}" ${seen ? '' : 'disabled'}>${esc(seen ? t('theatrePlay') : t('theatreLocked'))}</button>
              </div>`;
            })
            .join('')}</section>`,
        )
        .join('');
      const endingSeen = state.data.endings.length > 0;
      const endingTitle = loc(resolveEnding({
        aubeTotal: state.totalAube(),
        mercyJavert: state.data.mercyJavert,
        letters: state.data.letters.length,
      }).title);
      body = `<div class="theatre-list">${sections}
        <section class="theatre-group"><h3>${esc(t('endingKicker'))}</h3><div class="theatre-row ${endingSeen ? '' : 'locked'}">
          <div><b>${endingSeen ? esc(endingTitle) : esc(t('theatreLocked'))}</b><small>${esc(t('endingKicker'))}</small></div>
          <button class="lm-btn ${endingSeen ? '' : 'ghost'}" type="button" data-action="replay-cutscene" data-cutscene="ending" ${endingSeen ? '' : 'disabled'}>${esc(endingSeen ? t('theatrePlay') : t('theatreLocked'))}</button>
        </div></section>
      </div>`;
    } else if (panel === 'jardin') {
      eyebrow = t('hubTitle');
      title = t('jardinTitle');
      lead = t('jardinLead');
      const total = state.totalAube();
      const rescued = CHAPTERS.flatMap((chapter) =>
        chapter.civilians
          .filter((civ) => state.data.rescued.includes(civ.id))
          .map((civ) => ({ civ, chapter })),
      );
      const mercyValue =
        state.data.mercyJavert === true ? t('mercySpared') : state.data.mercyJavert === false ? t('mercyBound') : t('mercyUnknown');
      body = `<div class="jardin-top">
          <div class="jardin-stat"><span>${esc(t('jardinAube'))}</span><b>${total}</b></div>
          <div class="jardin-bar"><div style="width:${Math.min(100, (total / 400) * 100)}%"></div></div>
          <p>${esc(t('jardinAubeHint'))}</p>
          <p class="jardin-meta">${esc(t('jardinLetters', { found: state.data.letters.length, total: LETTERS.length }))} · ${esc(t('jardinMercy', { value: mercyValue }))}</p>
        </div>
        <h3 class="section-label">${esc(t('jardinRescued'))} · ${rescued.length}</h3>
        ${
          rescued.length
            ? `<div class="rescued-grid">${rescued
                .map(
                  ({ civ, chapter }) =>
                    `<div class="rescued-card"><b>${esc(loc(civ.name))}</b><small>${esc(loc(civ.role))} · ${esc(loc(chapter.title))}</small></div>`,
                )
                .join('')}</div>`
            : `<p class="empty-note">${esc(t('jardinEmpty'))}</p>`
        }`;
    }
    this.modalEl.innerHTML = `<div class="lm-modal" role="dialog" aria-modal="true" aria-labelledby="lm-modal-title">
      <header class="modal-head"><div><p class="eyebrow">${esc(eyebrow)}</p><h2 id="lm-modal-title">${esc(title)}</h2></div><button class="icon-btn" type="button" data-action="close-panel" aria-label="${esc(t('close'))}">✕</button></header>
      <p class="modal-lead">${esc(lead)}</p>
      <div class="modal-body">${body}</div>
    </div>`;
  }

  /* ------------------------------------------------------------ events */

  private async onClick(event: Event): Promise<void> {
    const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(
      '[data-action], [data-spot], [data-choice]',
    );
    if (!target) return;
    const action = target.dataset.action;
    try {
      if (target.dataset.choice) {
        this.game.chooseCutsceneChoice(target.dataset.choice);
        return;
      }
      if (target.dataset.spot) {
        this.closePanel(false);
        this.game.openHubSpot(target.dataset.spot as HubSpotId);
        return;
      }
      switch (action) {
        case 'new-game':
          this.closePanel(false);
          this.tutorialAutoChecked = false;
          this.game.newGame();
          break;
        case 'continue':
          this.closePanel(false);
          this.game.continueGame();
          break;
        case 'ending-home':
          this.game.enterHub();
          break;
        case 'ending-new':
          this.closePanel(false);
          this.tutorialAutoChecked = false;
          this.game.newGame();
          break;
        case 'install':
          this.onInstallClick?.();
          break;
        case 'lang':
          setLang(getLang() === 'it' ? 'en' : 'it');
          break;
        case 'sound': {
          const state = this.game.state;
          const next = !(state.data.settings.music || state.data.settings.sfx);
          this.game.setSetting('music', next);
          this.game.setSetting('sfx', next);
          this.titleKey = '';
          this.hudKey = '';
          this.showBanner(next ? t('soundOn') : t('soundOff'), 'info');
          this.game.emitHud();
          break;
        }
        case 'toggle-coop':
          this.game.toggleCoOp();
          if (this.activePanel) this.renderPanel();
          this.titleKey = '';
          this.hudKey = '';
          this.game.emitHud();
          break;
        case 'open-panel': {
          const panel = target.dataset.panel as PanelKind | undefined;
          if (panel) this.openPanel(panel);
          break;
        }
        case 'close-panel':
          this.closePanel();
          break;
        case 'toggle-setting': {
          const key = target.dataset.key as 'music' | 'sfx' | 'screenShake' | 'damageNumbers' | 'showHints';
          if (key) {
            const next = !this.game.state.data.settings[key];
            this.game.setSetting(key, next);
            this.renderPanel();
          }
          break;
        }
        case 'restart-chapter':
          this.closePanel(false);
          this.game.restartChapter();
          break;
        case 'to-hub':
          this.closePanel(false);
          this.game.backToHubFromChapter();
          break;
        case 'to-title':
          this.closePanel(false);
          this.game.returnToTitle();
          break;
        case 'reset-all':
          if (window.confirm(t('resetConfirm'))) {
            this.closePanel(false);
            this.game.resetAll();
          }
          break;
        case 'tutorial-done':
          this.game.markTutorialSeen();
          this.closePanel();
          break;
        case 'buy-upgrade': {
          const id = target.dataset.upgrade as UpgradeId;
          if (!id) break;
          const bought = this.game.buyUpgrade(id);
          this.renderPanel();
          this.showBanner(
            bought
              ? t('upgradeBought', { name: loc(UPGRADES[id].name), n: this.game.state.data.upgrades[id] })
              : t('notEnough'),
            bought ? 'hope' : 'hurt',
          );
          break;
        }
        case 'select-hero': {
          const slot = Number(target.dataset.slot) === 2 ? 2 : 1;
          const heroId = target.dataset.hero as HeroId;
          if (!heroId) break;
          if (this.game.selectHero(slot, heroId)) {
            this.renderPanel();
            this.showBanner(t('heroSelected', { name: loc(HEROES[heroId].name) }), 'hope');
          } else {
            const hero = HEROES[heroId];
            const chapter = hero.unlock !== 'start' ? CHAPTER_MAP[hero.unlock] : null;
            this.showBanner(
              t('heroLocked', { chapter: chapter ? loc(chapter.title) : '', name: loc(hero.name) }),
              'hurt',
            );
          }
          break;
        }
        case 'start-chapter': {
          const id = target.dataset.chapter as ChapterId | undefined;
          if (!id) break;
          this.closePanel(false);
          this.tutorialAutoChecked = true;
          this.game.startChapter(id);
          break;
        }
        case 'replay-cutscene': {
          const id = target.dataset.cutscene;
          if (!id) break;
          const origin = this.panelOrigin;
          this.closePanel(false);
          this.game.replayCutscene(id, origin === 'title' ? 'title' : 'hub');
          break;
        }
        case 'cutscene-next':
          this.game.advanceCutscene();
          break;
        case 'cutscene-skip':
          this.game.skipCutscene();
          break;
        default:
          break;
      }
    } catch (error) {
      console.error(error);
      this.showBanner(t('errorGeneric'), 'hurt');
    }
  }

  private onKeyDown(event: KeyboardEvent): void {
    const tag = (event.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const snap = this.snap;
    if (snap?.mode === 'cutscene' && snap.cutscene) {
      if (event.code === 'Space' || event.code === 'Enter') {
        event.preventDefault();
        if (!snap.cutscene.choice) this.game.advanceCutscene();
      } else if (event.code === 'Escape') {
        event.preventDefault();
        this.game.skipCutscene();
      }
      return;
    }
    if (event.code === 'Escape') {
      if (this.activePanel) {
        event.preventDefault();
        this.closePanel();
      } else if (snap && (snap.mode === 'hub' || snap.mode === 'chapter')) {
        event.preventDefault();
        this.openPanel('pause');
      }
      return;
    }
    if (event.code === 'Tab' && this.activePanel) {
      const focusables = Array.from(
        this.modalEl.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled])'),
      ).filter((el) => el.getClientRects().length > 0);
      if (focusables.length > 0) {
        event.preventDefault();
        const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const index = active ? focusables.indexOf(active) : -1;
        const next = event.shiftKey
          ? index <= 0
            ? focusables.length - 1
            : index - 1
          : index === -1 || index >= focusables.length - 1
            ? 0
            : index + 1;
        focusables[next].focus();
      }
    }
  }

  /* ------------------------------------------------------------ touch controls */

  private setupTouch(): void {
    this.touchEl.innerHTML = `
      <div class="touch-stick touch-move" aria-label="${esc(t('touchMove'))}"><div class="touch-knob"></div></div>
      <div class="touch-buttons">
        <button class="touch-btn touch-interact" type="button" data-touch="interact" aria-label="${esc(t('touchInteract'))}">✋<span>${esc(t('hudInteract'))}</span></button>
        <button class="touch-btn" type="button" data-touch="special" aria-label="${esc(t('touchSpecial'))}">✧<span>${esc(t('touchSpecial'))}</span></button>
        <button class="touch-btn" type="button" data-touch="dash" aria-label="${esc(t('touchDash'))}">≋<span>${esc(t('touchDash'))}</span></button>
        <button class="touch-btn touch-aspect" type="button" data-touch="aspect" aria-label="${esc(t('touchAspect'))}">✹<span>${esc(t('hudAspect'))}</span></button>
      </div>
      <div class="touch-stick touch-aim" aria-label="${esc(t('touchAim'))}"><div class="touch-knob"></div></div>`;
    const bindStick = (
      el: HTMLElement,
      onMove: (x: number, y: number) => void,
      onStart: () => void,
      onEnd: () => void,
    ): void => {
      const knob = el.querySelector<HTMLElement>('.touch-knob');
      let pointerId: number | null = null;
      const update = (event: PointerEvent): void => {
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = event.clientX - cx;
        const dy = event.clientY - cy;
        const radius = rect.width * 0.36;
        const dist = Math.hypot(dx, dy);
        const scale = dist > radius ? radius / dist : 1;
        const x = (dx * scale) / radius;
        const y = (dy * scale) / radius;
        if (knob) knob.style.transform = `translate(${x * radius}px, ${y * radius}px)`;
        onMove(x, y);
      };
      el.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        pointerId = event.pointerId;
        el.setPointerCapture(event.pointerId);
        onStart();
        update(event);
      });
      el.addEventListener('pointermove', (event) => {
        if (event.pointerId !== pointerId) return;
        update(event);
      });
      const stop = (event?: PointerEvent): void => {
        if (event && event.pointerId !== pointerId) return;
        pointerId = null;
        if (knob) knob.style.transform = 'translate(0, 0)';
        onEnd();
      };
      el.addEventListener('pointerup', stop);
      el.addEventListener('pointercancel', stop);
    };
    const moveEl = this.touchEl.querySelector<HTMLElement>('.touch-move');
    const aimEl = this.touchEl.querySelector<HTMLElement>('.touch-aim');
    if (moveEl) {
      bindStick(
        moveEl,
        (x, y) => {
          this.game.input.touchState.moveX = x;
          this.game.input.touchState.moveZ = y;
        },
        () => undefined,
        () => {
          this.game.input.touchState.moveX = 0;
          this.game.input.touchState.moveZ = 0;
        },
      );
    }
    if (aimEl) {
      bindStick(
        aimEl,
        (x, y) => {
          this.game.input.touchState.aimX = x;
          this.game.input.touchState.aimZ = y;
        },
        () => {
          this.game.input.touchState.attackPulse = true;
          this.game.input.touchState.attackHeld = true;
        },
        () => {
          this.game.input.touchState.aimX = 0;
          this.game.input.touchState.aimZ = 0;
          this.game.input.touchState.attackHeld = false;
        },
      );
    }
    this.touchEl.querySelectorAll<HTMLButtonElement>('.touch-btn[data-touch]').forEach((btn) => {
      btn.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        const kind = btn.dataset.touch;
        const ts = this.game.input.touchState;
        if (kind === 'interact') ts.interactPulse = true;
        else if (kind === 'dash') ts.dashPulse = true;
        else if (kind === 'special') ts.specialPulse = true;
        else if (kind === 'aspect') ts.cycleAspectPulse = true;
        btn.classList.add('pressed');
        window.setTimeout(() => btn.classList.remove('is-pressed'), 120);
      });
    });
  }

  /* ------------------------------------------------------------ banner & damage */

  showBanner(text: string, tone: 'info' | 'hope' | 'boss' | 'hurt' = 'info'): void {
    if (this.snap && (this.snap.mode === 'cutscene' || this.snap.mode === 'ending')) return;
    this.bannerEl.textContent = text;
    this.bannerEl.className = `lm-banner show tone-${tone}`;
    window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => {
      this.bannerEl.classList.remove('show');
    }, 2800);
  }

  private spawnDamage(ev: DamageNumber): void {
    const el = document.createElement('span');
    el.className = `lm-dmg kind-${ev.kind}`;
    el.textContent = ev.text;
    el.style.left = `${ev.x}px`;
    el.style.top = `${ev.y}px`;
    this.dmgLayerEl.appendChild(el);
    window.setTimeout(() => el.remove(), 800);
  }
}
