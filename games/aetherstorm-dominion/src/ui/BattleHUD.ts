import { BUILDINGS, FACTIONS, UNITS } from '../data/factions';
import { STRINGS, type Lang } from '../i18n/translations';
import type { BattleInput } from '../input/BattleInput';
import { downloadBattleCardPng } from '../meta/BattleCard';
import type { ArmyPaintScheme } from '../data/types';
import { BattleRenderer } from '../render/BattleRenderer';
import { FOG_RES, SimWorld } from '../sim/SimWorld';
import { SoundEngine } from '../audio/SoundEngine';

export interface BattleHudHooks {
  onExitToMenu: (winnerId: number | null) => void;
}

export class BattleHUD {
  private readonly root: HTMLElement;
  private readonly world: SimWorld;
  private readonly playerId = 1;
  private readonly input: BattleInput;
  private readonly renderer: BattleRenderer;
  private readonly sound: SoundEngine;
  private readonly lang: Lang;
  private readonly schemes: Record<number, ArmyPaintScheme>;
  private readonly hooks: BattleHudHooks;
  private readonly seed?: number;

  simSpeed: 0 | 0.3 | 1 | 2 = 1;
  paused = false;
  private radialState: { sx: number; sy: number; wx: number; wz: number } | null = null;
  private victoryShown = false;
  private tutorialDismissed = false;

  private topBarEl!: HTMLElement;
  private railEl!: HTMLElement;
  private dockEl!: HTMLElement;
  private tutorialEl!: HTMLElement;
  private minimapCanvas!: HTMLCanvasElement;
  private radialEl!: HTMLElement;
  private modalEl!: HTMLElement;

  constructor(
    root: HTMLElement,
    world: SimWorld,
    input: BattleInput,
    renderer: BattleRenderer,
    sound: SoundEngine,
    lang: Lang,
    schemes: Record<number, ArmyPaintScheme>,
    hooks: BattleHudHooks,
    seed?: number,
  ) {
    this.root = root;
    this.world = world;
    this.input = input;
    this.renderer = renderer;
    this.sound = sound;
    this.lang = lang;
    this.schemes = schemes;
    this.hooks = hooks;
    this.seed = seed;

    this.mountDom();
  }

  private t(key: string): string {
    return STRINGS[this.lang][key] ?? key;
  }

  private mountDom(): void {
    this.root.innerHTML = `
      <div class="hud-top interactive" id="hud-top"></div>
      <div class="hud-tutorial interactive" id="hud-tutorial" style="display:none"></div>
      <div class="hud-rail interactive" id="hud-rail"></div>
      <canvas class="hud-minimap interactive" id="hud-minimap" width="128" height="128"></canvas>
      <div class="hud-dock interactive" id="hud-dock"></div>
      <div class="hud-radial interactive" id="hud-radial" style="display:none"></div>
      <div class="hud-modal interactive" id="hud-modal" style="display:none"></div>
    `;
    this.topBarEl = this.root.querySelector('#hud-top')!;
    this.tutorialEl = this.root.querySelector('#hud-tutorial')!;
    this.railEl = this.root.querySelector('#hud-rail')!;
    this.dockEl = this.root.querySelector('#hud-dock')!;
    this.minimapCanvas = this.root.querySelector('#hud-minimap') as HTMLCanvasElement;
    this.radialEl = this.root.querySelector('#hud-radial')!;
    this.modalEl = this.root.querySelector('#hud-modal')!;

    this.minimapCanvas.addEventListener('pointerdown', (e) => {
      const rect = this.minimapCanvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const nz = (e.clientY - rect.top) / rect.height - 0.5;
      this.renderer.camTarget.x = nx * this.world.map.width;
      this.renderer.camTarget.z = nz * this.world.map.height;
    });
  }

  openRadial(sx: number, sy: number, wx: number, wz: number): void {
    this.radialState = { sx, sy, wx, wz };
    this.radialEl.style.display = 'flex';
    this.radialEl.style.left = `${Math.max(70, Math.min(window.innerWidth - 70, sx))}px`;
    this.radialEl.style.top = `${Math.max(70, Math.min(window.innerHeight - 70, sy))}px`;
    const p = this.world.getPlayer(this.playerId);
    this.radialEl.innerHTML = `
      <button data-rad="attack">⚔ Attack-Move</button>
      <button data-rad="capture">⚑ Capture</button>
      <button data-rad="retreat">↩ Retreat</button>
      <button data-rad="drop">☄ ${FACTIONS[p.faction].dropAbilityName}</button>
      <button data-rad="hero">★ ${FACTIONS[p.faction].heroAbility.name}</button>
      <button data-rad="close">✕</button>
    `;
    this.radialEl.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.getAttribute('data-rad');
        const st = this.radialState;
        this.radialEl.style.display = 'none';
        this.radialState = null;
        if (!st) return;
        const ids = [...this.input.selectedSquadIds];
        if (act === 'attack' && ids.length) this.world.moveSquads(this.playerId, ids, st.wx, st.wz, true);
        if (act === 'capture' && ids.length) this.input.issueSmartOrder(st.wx, st.wz);
        if (act === 'retreat' && ids.length) this.world.retreatSquads(this.playerId, ids);
        if (act === 'drop') this.world.triggerDropAbility(this.playerId, st.wx, st.wz);
        if (act === 'hero') this.world.triggerHeroAbility(this.playerId, st.wx, st.wz);
      });
    });
  }

  togglePause(): void {
    if (this.victoryShown) return;
    this.paused = !this.paused;
    this.renderModal();
  }

  toggleSlowMo(): void {
    if (this.paused) return;
    this.simSpeed = this.simSpeed === 0.3 ? 1 : 0.3;
    this.render();
  }

  private renderModal(): void {
    if (this.victoryShown) return;
    if (!this.paused) {
      this.modalEl.style.display = 'none';
      return;
    }
    this.modalEl.style.display = 'flex';
    this.modalEl.innerHTML = `
      <div class="modal-card">
        <h2>${this.t('pause')}</h2>
        <p style="color:var(--muted);font-size:12px">${this.t('controlsHint')}</p>
        <div class="modal-actions">
          <button id="m-resume" class="btn-primary">${this.t('resume')}</button>
          <button id="m-slow">${this.t('slowmo')}: ${this.simSpeed === 0.3 ? 'ON' : 'OFF'}</button>
          <button id="m-mute">${this.sound.muted ? '🔇 Unmute' : '🔊 Mute'}</button>
          <button id="m-exit" class="btn-danger">${this.t('backMenu')}</button>
        </div>
      </div>
    `;
    this.modalEl.querySelector('#m-resume')!.addEventListener('click', () => this.togglePause());
    this.modalEl.querySelector('#m-slow')!.addEventListener('click', () => {
      this.simSpeed = this.simSpeed === 0.3 ? 1 : 0.3;
      this.renderModal();
    });
    this.modalEl.querySelector('#m-mute')!.addEventListener('click', () => {
      this.sound.muted = !this.sound.muted;
      this.renderModal();
    });
    this.modalEl.querySelector('#m-exit')!.addEventListener('click', () => this.hooks.onExitToMenu(null));
  }

  render(): void {
    const p = this.world.getPlayer(this.playerId);
    const holdPct = this.world.takeHoldLeader
      ? ` · ⚑ T${this.world.takeHoldLeader} ${Math.ceil(120 - this.world.takeHoldTimer)}s`
      : '';
    const wavePill = this.world.mode === 'last_stand' ? `<span class="pill warn">WAVE ${this.world.lastStandWave}/8</span>` : '';

    this.topBarEl.innerHTML = `
      <span class="pill req">⚙ ${Math.floor(p.req)}</span>
      <span class="pill pwr">⚡ ${Math.floor(p.pwr)}</span>
      ${p.faction === 'void_choir' ? `<span class="pill soul">✦ ${Math.floor(p.soul)}</span>` : ''}
      ${p.faction === 'seraphim' ? `<span class="pill" style="color:#fde047">☀ ${Math.floor(p.faith)}</span>` : ''}
      <span class="pill">👥 ${p.popUsed}/${p.popCap}</span>
      <span class="pill">T${p.techTier}${p.hasRelic ? ' ★RELIC' : ''}</span>
      ${wavePill}
      ${holdPct ? `<span class="pill warn">${holdPct}</span>` : ''}
      <div style="margin-left:auto;display:flex;gap:6px">
        <button id="hud-speed">${this.simSpeed === 0.3 ? '0.3x' : this.simSpeed === 2 ? '2x' : '1x'}</button>
        <button id="hud-pause">⏸</button>
      </div>
    `;
    this.topBarEl.querySelector('#hud-speed')!.addEventListener('click', () => {
      this.simSpeed = this.simSpeed === 1 ? 0.3 : this.simSpeed === 0.3 ? 2 : 1;
      this.render();
    });
    this.topBarEl.querySelector('#hud-pause')!.addEventListener('click', () => this.togglePause());

    // 60s First-Match Interactive Tutorial Banner
    if (!this.tutorialDismissed && this.world.elapsed < 60 && this.world.mode === 'skirmish') {
      const capDone = p.pointsCaptured > 0;
      const bldDone = this.world.buildings.filter((b) => b.playerId === this.playerId).length > 1;
      this.tutorialEl.style.display = 'flex';
      this.tutorialEl.innerHTML = `
        <span><b>60s Brief:</b> ${capDone ? '✅' : '1️⃣'} Capture Beacon · ${bldDone ? '✅' : '2️⃣'} Tap +Barracks & Place on Map · 3️⃣ Use Green Cover / +Reinforce</span>
        <button id="tut-x" style="padding:2px 6px;font-size:10px">✕</button>
      `;
      this.tutorialEl.querySelector('#tut-x')!.addEventListener('click', () => {
        this.tutorialDismissed = true;
        this.tutorialEl.style.display = 'none';
      });
    } else {
      this.tutorialEl.style.display = 'none';
    }

    // Squad Rail (Left Edge)
    const mySquads = this.world.squads.filter((s) => s.playerId === this.playerId);
    this.railEl.innerHTML = `
      <div class="rail-tools">
        <button id="sel-all">ALL (${mySquads.length})</button>
        <button id="sel-lasso" class="${this.input.lassoMode ? 'active' : ''}">LASSO</button>
      </div>
      ${mySquads
        .map((sq) => {
          const tpl = UNITS[sq.templateId];
          const sel = this.input.selectedSquadIds.has(sq.id);
          const hpSum = sq.members.reduce((a, m) => a + m.hp, 0);
          const maxSum = sq.members.reduce((a, m) => a + m.maxHp, 0) || 1;
          const hpPct = Math.round((hpSum / maxSum) * 100);
          const morPct = sq.maxMorale > 0 ? Math.round((sq.morale / sq.maxMorale) * 100) : 100;
          const normalCount = sq.members.filter((m) => !m.isAttachedHero).length;
          const canReinf = normalCount < tpl.maxSquadSize && tpl.reinforceReq > 0;
          return `
            <div class="sq-card ${sel ? 'selected' : ''} ${sq.broken ? 'broken' : ''}" data-sq="${sq.id}">
              <div class="sq-head">
                <span>${tpl.isHero || sq.hasAttachedHero ? '★ ' : ''}${tpl.name}</span>
                <span>${normalCount}/${tpl.maxSquadSize}</span>
              </div>
              <div class="bar"><div style="width:${hpPct}%;background:#22c55e"></div></div>
              ${sq.maxMorale > 0 ? `<div class="bar"><div style="width:${morPct}%;background:${sq.broken ? '#ef4444' : '#38bdf8'}"></div></div>` : ''}
              <div class="sq-foot">
                <span class="cov-${sq.cover}">${sq.broken ? this.t('broken') : sq.cover !== 'none' ? `🛡 ${sq.cover}` : sq.stance}</span>
                <div style="display:flex;gap:3px">
                  <button class="mini-btn" data-acov="${sq.id}" title="Auto-Cover" style="background:${sq.autoCover ? '#0369a1' : '#334155'}">🛡</button>
                  ${canReinf ? `<button class="mini-btn" data-areinf="${sq.id}" title="Auto-Reinforce" style="background:${sq.autoReinforce ? '#b45309' : '#334155'}">A</button>` : ''}
                  ${canReinf ? `<button class="mini-btn" data-reinf="${sq.id}">+${tpl.reinforceReq}</button>` : ''}
                </div>
              </div>
            </div>
          `;
        })
        .join('')}
    `;

    this.railEl.querySelector('#sel-all')?.addEventListener('click', () => {
      this.input.selectedSquadIds.clear();
      mySquads.forEach((s) => this.input.selectedSquadIds.add(s.id));
      this.render();
    });
    this.railEl.querySelector('#sel-lasso')?.addEventListener('click', () => {
      this.input.lassoMode = !this.input.lassoMode;
      this.render();
    });
    this.railEl.querySelectorAll('.sq-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        const id = Number(card.getAttribute('data-sq'));
        this.input.selectedSquadIds.clear();
        this.input.selectedSquadIds.add(id);
        const sq = mySquads.find((s) => s.id === id);
        if (sq) this.renderer.camTarget.set(sq.x, 0, sq.z);
        this.render();
      });
    });
    this.railEl.querySelectorAll('[data-reinf]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.world.reinforceSquad(this.playerId, Number(btn.getAttribute('data-reinf')));
        this.render();
      });
    });
    this.railEl.querySelectorAll('[data-areinf]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.world.toggleAutoReinforce(this.playerId, Number(btn.getAttribute('data-areinf')));
        this.render();
      });
    });
    this.railEl.querySelectorAll('[data-acov]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.world.toggleAutoCover(this.playerId, Number(btn.getAttribute('data-acov')));
        this.render();
      });
    });

    this.renderDock();
    this.drawMinimap();

    if (this.world.winnerId !== null && !this.victoryShown) {
      this.victoryShown = true;
      this.showVictoryModal();
    }
  }

  private renderDock(): void {
    const p = this.world.getPlayer(this.playerId);
    const fMeta = FACTIONS[p.faction];
    const hq = this.world.buildings.find((b) => b.playerId === this.playerId && BUILDINGS[b.templateId].role === 'hq');
    const barracks = this.world.buildings.find((b) => b.playerId === this.playerId && BUILDINGS[b.templateId].role === 'barracks' && b.buildProgress >= 1);

    const selected = this.world.squads.filter((s) => this.input.selectedSquadIds.has(s.id));
    const firstSel = selected[0];
    const ownPt = this.world.points.find((pt) => pt.ownerId === this.playerId && (!pt.hasListeningPost || pt.turretTier < 2));
    const hasHero = this.world.squads.some((s) => s.playerId === this.playerId && (UNITS[s.templateId].isHero || s.hasAttachedHero));
    const standaloneHero = this.world.squads.find((s) => s.playerId === this.playerId && UNITS[s.templateId].isHero);
    const attachableInf = this.world.squads.find((s) => s.playerId === this.playerId && !UNITS[s.templateId].isHero && !UNITS[s.templateId].isVehicle && !s.hasAttachedHero);

    let html = `<div class="dock-row">`;

    for (const uid of fMeta.unitIds) {
      const u = UNITS[uid];
      const producer = u.isHero || uid === fMeta.unitIds[0] ? hq : barracks ?? hq;
      const canTrain =
        producer &&
        BUILDINGS[producer.templateId].produces?.includes(uid) &&
        p.techTier >= u.tierRequired &&
        (!u.relicRequired || p.hasRelic);
      if (!canTrain) continue;
      html += `<button class="dock-btn" data-train="${uid}" data-bld="${producer.id}">
        <b>${u.isApex ? '★ ' : ''}${u.name}</b><small>${u.reqCost}⚙ ${u.pwrCost ? `${u.pwrCost}⚡` : ''}</small>
      </button>`;
    }

    // Ghost-placement Buildings
    const bIds = [!barracks ? fMeta.buildingIds[1] : null, fMeta.buildingIds[2], fMeta.buildingIds[3]].filter(Boolean) as string[];
    for (const bid of bIds) {
      const bt = BUILDINGS[bid];
      const armed = this.input.buildPendingTemplateId === bid;
      html += `<button class="dock-btn ${armed ? 'active' : ''}" data-ghost="${bid}">
        <b>+${bt.name}</b><small>${armed ? 'TAP MAP' : `${bt.reqCost}⚙ ${bt.pwrCost ? `${bt.pwrCost}⚡` : ''}`}</small>
      </button>`;
    }

    if (p.techTier < 3) {
      const r = p.techTier === 1 ? 180 : 280;
      const w = p.techTier === 1 ? 90 : 160;
      html += `<button class="dock-btn" id="dock-tech"><b>${this.t('techUp')} T${p.techTier + 1}</b><small>${r}⚙ ${w}⚡</small></button>`;
    }

    if (ownPt) {
      html += `<button class="dock-btn" data-post="${ownPt.id}"><b>${this.t('upgradePost')}</b><small>${ownPt.hasListeningPost ? '110⚙ 50⚡' : '90⚙'}</small></button>`;
    }

    html += `<button class="dock-btn ${this.input.dropPodArmed ? 'active' : ''}" id="dock-drop">
      <b>☄ ${fMeta.dropAbilityName}</b><small>${p.dropCooldown > 0 ? `${Math.ceil(p.dropCooldown)}s` : '140⚙'}</small>
    </button>`;

    if (hasHero) {
      html += `<button class="dock-btn ${this.input.heroAbilityArmed ? 'active' : ''}" id="dock-hskill">
        <b>★ ${fMeta.heroAbility.name}</b><small>${p.heroAbilityCooldown > 0 ? `${Math.ceil(p.heroAbilityCooldown)}s` : 'READY'}</small>
      </button>`;
    }

    if (standaloneHero && attachableInf) {
      html += `<button class="dock-btn" id="dock-attach"><b>🔗 Attach Hero</b><small>To ${UNITS[attachableInf.templateId].name}</small></button>`;
    }

    if (firstSel) {
      const tpl = UNITS[firstSel.templateId];
      if (firstSel.weaponUpgrade === 'none' && tpl.upgradeOptions?.length) {
        for (const up of tpl.upgradeOptions) {
          html += `<button class="dock-btn" data-upw="${up}" data-sq="${firstSel.id}"><b>+${up.toUpperCase()}</b><small>45⚙ 25⚡</small></button>`;
        }
      }
      html += `<button class="dock-btn ${this.input.attackMoveArmed ? 'active' : ''}" id="dock-amove"><b>⚔ A-Move</b><small>[A]</small></button>`;
      html += `<button class="dock-btn" id="dock-retreat"><b>↩ ${this.t('retreat')}</b><small>[X]</small></button>`;
    }

    html += `</div>`;
    this.dockEl.innerHTML = html;

    this.dockEl.querySelectorAll('[data-train]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.world.trainUnit(this.playerId, Number(btn.getAttribute('data-bld')), btn.getAttribute('data-train')!);
        this.render();
      });
    });

    this.dockEl.querySelectorAll('[data-ghost]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tid = btn.getAttribute('data-ghost')!;
        this.input.buildPendingTemplateId = this.input.buildPendingTemplateId === tid ? null : tid;
        this.renderer.setGhostPreview(Boolean(this.input.buildPendingTemplateId), this.renderer.camTarget.x, this.renderer.camTarget.z, true);
        this.render();
      });
    });

    this.dockEl.querySelector('#dock-tech')?.addEventListener('click', () => {
      this.world.upgradeTechTier(this.playerId);
      this.render();
    });

    this.dockEl.querySelectorAll('[data-post]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.world.upgradeListeningPost(this.playerId, Number(btn.getAttribute('data-post')));
        this.render();
      });
    });

    this.dockEl.querySelector('#dock-drop')?.addEventListener('click', () => {
      this.input.dropPodArmed = !this.input.dropPodArmed;
      this.render();
    });

    this.dockEl.querySelector('#dock-hskill')?.addEventListener('click', () => {
      this.input.heroAbilityArmed = !this.input.heroAbilityArmed;
      this.render();
    });

    this.dockEl.querySelector('#dock-attach')?.addEventListener('click', () => {
      if (standaloneHero && attachableInf) {
        this.world.attachHeroToSquad(this.playerId, standaloneHero.id, attachableInf.id);
        this.input.selectedSquadIds.clear();
        this.input.selectedSquadIds.add(attachableInf.id);
        this.render();
      }
    });

    this.dockEl.querySelectorAll('[data-upw]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.world.upgradeSquadWeapon(
          this.playerId,
          Number(btn.getAttribute('data-sq')),
          btn.getAttribute('data-upw') as 'flamer' | 'plasma' | 'railgun',
        );
        this.render();
      });
    });

    this.dockEl.querySelector('#dock-amove')?.addEventListener('click', () => {
      this.input.attackMoveArmed = !this.input.attackMoveArmed;
      this.render();
    });

    this.dockEl.querySelector('#dock-retreat')?.addEventListener('click', () => {
      this.world.retreatSquads(this.playerId, [...this.input.selectedSquadIds]);
      this.render();
    });
  }

  private drawMinimap(): void {
    const ctx = this.minimapCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    ctx.fillStyle = '#090c14';
    ctx.fillRect(0, 0, w, h);

    const mapX = (x: number) => ((x / this.world.map.width) + 0.5) * w;
    const mapZ = (z: number) => ((z / this.world.map.height) + 0.5) * h;

    for (const pt of this.world.points) {
      ctx.fillStyle = pt.ownerId ? (this.schemes[pt.ownerId] ?? this.schemes[1]).emissive : pt.isRelic ? '#a855f7' : '#94a3b8';
      ctx.beginPath();
      ctx.arc(mapX(pt.x), mapZ(pt.z), pt.isRelic ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const b of this.world.buildings) {
      ctx.fillStyle = (this.schemes[b.playerId] ?? this.schemes[1]).primary;
      ctx.fillRect(mapX(b.x) - 3, mapZ(b.z) - 3, 6, 6);
    }

    for (const sq of this.world.squads) {
      if (!this.world.areAllies(this.playerId, sq.playerId) && !this.world.isVisibleTo(this.playerId, sq.x, sq.z)) continue;
      ctx.fillStyle = this.world.areAllies(this.playerId, sq.playerId) ? '#38bdf8' : '#ef4444';
      ctx.beginPath();
      ctx.arc(mapX(sq.x), mapZ(sq.z), 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fog overlay on minimap
    const fog = this.world.fogByPlayer.get(this.playerId);
    if (fog) {
      const cw = w / FOG_RES;
      const ch = h / FOG_RES;
      for (let gz = 0; gz < FOG_RES; gz += 2) {
        for (let gx = 0; gx < FOG_RES; gx += 2) {
          const v = fog[gz * FOG_RES + gx];
          if (v < 2) {
            ctx.fillStyle = v === 0 ? 'rgba(6,9,17,0.72)' : 'rgba(6,9,17,0.35)';
            ctx.fillRect(gx * cw, gz * ch, cw * 2, ch * 2);
          }
        }
      }
    }

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(mapX(this.renderer.camTarget.x) - 14, mapZ(this.renderer.camTarget.z) - 10, 28, 20);
  }

  private showVictoryModal(): void {
    const won = this.world.winnerTeamId === this.world.getPlayer(this.playerId).teamId;
    const p1 = this.world.getPlayer(this.playerId);
    const p2 = this.world.players.find((pl) => !this.world.areAllies(this.playerId, pl.id)) ?? p1;
    this.modalEl.style.display = 'flex';
    this.modalEl.innerHTML = `
      <div class="modal-card">
        <h2 style="color:${won ? '#fbbf24' : '#ef4444'}">${won ? this.t('victory') : this.t('defeat')}</h2>
        <p>${FACTIONS[p1.faction].name} vs ${FACTIONS[p2.faction].name} · ${this.world.map.name}</p>
        <div class="stats-grid">
          <div><b>${p1.kills}</b><small>Kills</small></div>
          <div><b>${p1.syncKills}</b><small>Sync-Kills</small></div>
          <div><b>${p1.pointsCaptured}</b><small>Points</small></div>
          <div><b>${Math.floor(this.world.elapsed)}s</b><small>Time</small></div>
        </div>
        <div class="modal-actions">
          <button id="m-card" class="btn-primary">🖼 ${this.t('battleCard')}</button>
          <button id="m-done">${this.t('backMenu')}</button>
        </div>
      </div>
    `;
    this.modalEl.querySelector('#m-card')!.addEventListener('click', () => {
      downloadBattleCardPng({
        victory: won,
        playerFaction: p1.faction,
        enemyFaction: p2.faction,
        mapName: this.world.map.name,
        durationSec: this.world.elapsed,
        kills: p1.kills,
        losses: p1.losses,
        syncKills: p1.syncKills,
        pointsCaptured: p1.pointsCaptured,
        scheme: this.schemes[p1.id],
        seed: this.seed,
      });
    });
    this.modalEl.querySelector('#m-done')!.addEventListener('click', () => {
      this.hooks.onExitToMenu(this.world.winnerId);
    });
  }
}
