/**
 * Syncro Roller Cup — Main UI Controller & App Bootstrap
 * Connects SyncroEngine, RinkRenderer, ArenaAudio, and iOS Portrait DOM views.
 */

import { COMPETITIONS, ELEMENTS, FIGURES, ROLE_META, UPGRADES } from './data.js';
import { SyncroEngine } from './engine.js';
import {
  FANTA_ATHLETES,
  FANTA_ATHLETE_SLOTS,
  FANTA_BONUS_TABLE,
  FANTA_BUDGET,
  FANTA_COMPETITION_TYPES,
  FANTA_MATCHDAYS,
  FANTA_TEAMS,
  FANTA_TEAM_SLOTS,
  getRealRinkSquadPreset,
} from './fantaroller-data.js';
import { FantaRollerEngine, scoreRosterForMatchday, scoreRosterSeason } from './fantaroller.js';
import { RinkRenderer } from './renderer.js';
import { ArenaAudio } from './audio.js';

const $ = (id) => document.getElementById(id);

class SyncroApp {
  constructor() {
    this.engine = new SyncroEngine();
    this.fanta = new FantaRollerEngine();
    this.audio = new ArenaAudio();
    this.renderer = new RinkRenderer($('rinkCanvas'));

    this.activeView = 'view-hub';
    this.activeTab = 'tour';
    this.fantaSubTab = 'market';
    this.fantaFilter = 'all';
    this.fantaSearch = '';
    this.fantaToastTimer = null;
    this.inspectedSkaterId = null;
    this.rafId = null;
    this.lastFrame = 0;
    this.tileEls = new Map(); // skaterId -> cached DOM nodes for 60fps updates

    this._bindEvents();
    this._wireEngineEvents();
    this._registerServiceWorker();
    this._checkIncomingFriendLink();
    this.renderHub();
    this.showView('view-hub');
  }

  _checkIncomingFriendLink() {
    try {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('fanta');
      if (code) {
        const res = this.fanta.importFriendCode(code);
        if (res.ok) {
          this.activeTab = 'fanta';
          this.fantaSubTab = 'league';
          document.querySelectorAll('.nav-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === 'fanta'));
          document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-fanta'));
          this._setFantaSubTab('league');
          this._showFantaToast(`Sfida ricevuta! "${res.friend.manager}" aggiunto alla tua Lega!`);
        }
      }
    } catch (_e) {
      // ignore malformed query string
    }
  }

  _registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  showView(viewId) {
    this.activeView = viewId;
    document.querySelectorAll('.view').forEach((el) => {
      el.classList.toggle('active', el.id === viewId);
    });
    if (viewId === 'view-live') {
      requestAnimationFrame(() => this.renderer.resize());
    }
  }

  // -------------------------------------------------------------------------
  // Event Binding (Zero-latency pointer interactions for iOS portrait)
  // -------------------------------------------------------------------------

  _bindEvents() {
    // Unlock WebAudio on first user gesture (required by iOS Safari)
    const unlockOnce = () => {
      this.audio.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('resize', () => {
      if (this.activeView === 'view-live') this.renderer.resize();
    });

    // Bottom Hub Tabs
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playTap();
        this.activeTab = btn.dataset.tab;
        document.querySelectorAll('.nav-tab').forEach((b) => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.tab-panel').forEach((p) => {
          p.classList.toggle('active', p.id === `tab-${this.activeTab}`);
        });
        $('hubScroll').scrollTop = 0;
        this.renderHub();
      });
    });

    // Mute toggles
    const toggleMute = () => {
      const muted = this.audio.toggleMute();
      const ico = muted ? '🔇' : '🔊';
      $('btnHubMute').textContent = ico;
      $('btnLiveMute').textContent = ico;
      if (!muted && this.activeView === 'view-live' && this.engine.round && !this.engine.round.paused) {
        this.audio.startMusic(this.engine.round.bpm);
      }
    };
    $('btnHubMute').addEventListener('click', toggleMute);
    $('btnLiveMute').addEventListener('click', toggleMute);

    // Squad Recovery & Season Reset
    $('btnRecoverAll').addEventListener('click', () => {
      const res = this.engine.recoverSquad(100);
      if (res.ok) {
        this.audio.playCoachSuccess('balance', 2);
        this.renderHub();
      } else {
        this.audio.playCoachWrong();
      }
    });

    $('btnResetSeason').addEventListener('click', () => {
      if (window.confirm('Reset your entire season progress and return to Regional Open?')) {
        this.engine.resetCampaign(true);
        this.renderHub();
      }
    });

    // Skater detail sheet close
    $('btnCloseSkater').addEventListener('click', () => this.closeSkaterModal());
    $('skaterModal').addEventListener('click', (e) => {
      if (e.target === $('skaterModal')) this.closeSkaterModal();
    });

    // FantaRoller Controls
    document.querySelectorAll('#fantaSegControl .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playTap();
        this._setFantaSubTab(btn.dataset.sub);
        this.renderFanta();
      });
    });

    document.querySelectorAll('#fantaFilterChips .fchip').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playTap();
        this.fantaFilter = btn.dataset.filter;
        document.querySelectorAll('#fantaFilterChips .fchip').forEach((b) => b.classList.toggle('active', b === btn));
        this.renderFanta();
      });
    });

    $('inputFantaSearch').addEventListener('input', (e) => {
      this.fantaSearch = String(e.target.value || '').trim().toLowerCase();
      this.renderFanta();
    });

    $('btnFantaAuto').addEventListener('click', () => {
      const res = this.fanta.autoDraft();
      this.audio.playCoachSuccess('push', 3);
      this._showFantaToast(`Auto-Draft completato! Spesi ${res.spent}/${FANTA_BUDGET} cr (${res.left} cr liberi).`);
      this.renderFanta();
    });

    $('btnFantaSwap').addEventListener('click', () => {
      if (this.fanta.swapStarterBench()) {
        this.audio.playTap();
        this._showFantaToast('Squadra Titolare e Riserva scambiate!');
        this.renderFanta();
      } else {
        this._showFantaToast('Seleziona 2 squadre per scambiare Titolare e Riserva.', true);
      }
    });

    $('btnFantaRename').addEventListener('click', () => {
      const next = window.prompt('Nome della tua FantaSquadra:', this.fanta.managerName);
      if (next && next.trim()) {
        this.fanta.setManagerName(next.trim());
        this.renderFanta();
      }
    });

    $('btnFantaShare').addEventListener('click', async () => {
      if (!this.fanta.isComplete()) {
        this._showFantaToast('Completa prima la rosa (2 Club + 6 Atlete) o premi ⚡ Auto-Draft!', true);
        return;
      }
      const code = this.fanta.encodeShareCode();
      const baseUrl = `${window.location.origin}${window.location.pathname}`;
      const shareUrl = `${baseUrl}?fanta=${code}`;
      const shareText = `Sfida la mia squadra "${this.fanta.managerName}" su FantaRoller!`;
      if (navigator.share) {
        try {
          await navigator.share({ title: 'FantaRoller — Syncro Roller Cup', text: shareText, url: shareUrl });
          this._showFantaToast('Link FantaRoller condiviso!');
          return;
        } catch (_e) {
          // fall back to clipboard
        }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(shareUrl);
          this._showFantaToast('Link sfida copiato negli appunti! Invialo su WhatsApp.');
          return;
        } catch (_e) {
          // fall back to prompt
        }
      }
      window.prompt('Copia questo link per sfidare gli amici:', shareUrl);
    });

    $('btnImportFriend').addEventListener('click', () => {
      const input = $('inputFriendCode');
      const res = this.fanta.importFriendCode(input.value);
      if (res.ok) {
        input.value = '';
        this.audio.playCoachSuccess('balance', 2);
        this._showFantaToast(`"${res.friend.manager}" aggiunto alla tua Classifica Lega!`);
        this.renderFanta();
      } else {
        this.audio.playCoachWrong();
        this._showFantaToast(res.reason, true);
      }
    });

    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = getRealRinkSquadPreset(btn.dataset.preset);
        if (!preset) return;
        const res = this.engine.applyRealSquadPreset(preset);
        if (res.ok) {
          this.audio.playSyncPulse();
          this._showFantaToast(`Roster reale "${res.teamName}" (16 atlete) schierato per il World Tour!`);
          this.renderHub();
        }
      });
    });

    // Program Builder Buttons
    $('btnProgramBack').addEventListener('click', () => {
      this.audio.playTap();
      this.showView('view-hub');
      this.renderHub();
    });
    $('btnStartRound').addEventListener('click', () => {
      this.audio.playTap();
      this.launchLiveRound();
    });

    // Live Arena Coaching Actions (use pointerdown for snappy iOS touch response!)
    $('btnActionPush').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.coachSkater('push');
    });
    $('btnActionBalance').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.coachSkater('balance');
    });
    $('btnSyncPulse').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.triggerSyncPulse();
    });

    // Direct Tap on Rink Canvas selects the tapped skater!
    $('rinkCanvas').addEventListener('pointerdown', (e) => {
      if (!this.engine.round || this.engine.round.finished) return;
      const hit = this.renderer.hitTestSkater(e.clientX, e.clientY, this.engine.round.skaters);
      if (hit) {
        this.audio.playTap();
        this.engine.selectSkater(hit.id);
      }
    });

    // Pause / Resume / Quit Live Round
    $('btnLivePause').addEventListener('click', () => {
      if (!this.engine.round) return;
      this.engine.round.paused = true;
      this.audio.stopMusic();
      $('pauseModal').classList.remove('hidden');
    });
    $('btnResumeRound').addEventListener('click', () => {
      if (!this.engine.round) return;
      this.engine.round.paused = false;
      $('pauseModal').classList.add('hidden');
      this.lastFrame = performance.now();
      this.audio.startMusic(this.engine.round.bpm);
    });
    $('btnQuitComp').addEventListener('click', () => {
      this._stopLoop();
      this.audio.stopMusic();
      $('pauseModal').classList.add('hidden');
      this.engine.round = null;
      this.showView('view-hub');
      this.renderHub();
    });

    // Round Scorecard -> Next Round or Podium
    $('btnNextRound').addEventListener('click', () => {
      this.audio.playTap();
      if (this.engine.activeComp && this.engine.activeComp.finished) {
        this.renderPodium();
        this.showView('view-podium');
      } else {
        this.renderProgramBuilder();
        this.showView('view-program');
      }
    });

    // Podium -> Hub
    $('btnPodiumDone').addEventListener('click', () => {
      this.audio.playTap();
      this.showView('view-hub');
      this.renderHub();
    });

    // Optional Desktop Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      if (this.activeView !== 'view-live' || !this.engine.round || this.engine.round.paused) return;
      if (e.key === 'p' || e.key === 'P' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        this.engine.coachSkater('push');
      } else if (e.key === 'b' || e.key === 'B' || e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        this.engine.coachSkater('balance');
      } else if (e.key === ' ') {
        e.preventDefault();
        this.engine.triggerSyncPulse();
      }
    });
  }

  _wireEngineEvents() {
    this.engine.on((type, payload) => {
      if (type === 'alertSpawn') {
        this.audio.playAlert(payload.need);
      } else if (type === 'coachResult') {
        if (payload.outcome === 'correct') {
          this.audio.playCoachSuccess(payload.action, payload.combo);
        } else if (payload.outcome === 'wrong') {
          this.audio.playCoachWrong();
        } else {
          this.audio.playTap();
        }
      } else if (type === 'syncPulse') {
        this.audio.playSyncPulse();
      } else if (type === 'roundFinish') {
        this._stopLoop();
        this.audio.stopMusic();
        this.audio.playRoundFinish();
        this.renderRoundResult(payload.summary);
        this.showView('view-round-result');
      } else if (type === 'competitionFinish') {
        if (payload.worldCupWon) {
          setTimeout(() => this.audio.playWorldCupFanfare(), 350);
        }
      }
    });
  }

  // -------------------------------------------------------------------------
  // VIEW 1: HUB (Tour / Squad 16 / Lab)
  // -------------------------------------------------------------------------

  renderHub() {
    const e = this.engine;
    $('hubTeamName').textContent = e.teamName;
    $('hubFunds').textContent = `$${e.funds}`;
    $('heroStageChip').textContent = `Tier ${e.unlockedTier} / ${COMPETITIONS.length}`;
    $('heroOvrChip').textContent = `OVR ${e.getSquadOverall()}`;
    $('heroEnergyChip').textContent = `⚡ ${e.getAverageEnergy()}%`;
    $('worldCupChampionBanner').classList.toggle('hidden', !e.worldCupWon);

    // 1. Render 5 Competitions Ladder
    const compList = $('compList');
    compList.innerHTML = '';
    for (const c of COMPETITIONS) {
      const locked = c.tier > e.unlockedTier;
      const medal = e.medals[c.id];
      const best = e.bestScores[c.id];
      const isWC = c.id === 'world_cup';

      let emblemHTML = `<span>${c.flag}</span>`;
      if (medal) {
        emblemHTML = `<img src="./assets/renders/medal_${medal}.png" alt="${medal} medal">`;
      } else if (isWC) {
        emblemHTML = `<img src="./assets/renders/trophy_worldcup.png" alt="World Cup Trophy">`;
      }

      const card = document.createElement('div');
      card.className = `comp-card${isWC ? ' world-cup' : ''}${locked ? ' locked' : ''}`;
      card.innerHTML = `
        <div class="comp-emblem">${emblemHTML}</div>
        <div class="comp-body">
          <div class="comp-top">
            <span class="comp-name">${c.name}</span>
            ${best ? `<span class="tag-mini fresh">Best ${best.toFixed(1)}</span>` : ''}
          </div>
          <div class="comp-venue">${c.venue} · ${c.rounds} Rounds</div>
          <div class="comp-targets">
            <span>🥉 ${c.bronze}</span>
            <span>🥈 ${c.silver}</span>
            <span>🥇 ${c.gold}</span>
            <span style="color:var(--gold)">$${c.prizeGold}</span>
          </div>
        </div>
        <div class="comp-cta">
          ${locked
            ? `<span class="chip">🔒 Locked</span>`
            : `<button type="button" class="btn-primary sm" data-enter="${c.id}">${medal ? 'Replay' : 'Enter →'}</button>`}
        </div>
      `;
      compList.appendChild(card);
    }

    compList.querySelectorAll('[data-enter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playTap();
        const res = this.engine.startCompetition(btn.dataset.enter);
        if (res.ok) {
          this.renderProgramBuilder();
          this.showView('view-program');
        }
      });
    });

    // 2. Render Squad 16 Roster
    $('squadAvgEnergy').textContent = `${e.getAverageEnergy()}%`;
    $('squadOvr').textContent = `${e.getSquadOverall()}`;
    const btnRec = $('btnRecoverAll');
    btnRec.disabled = e.getAverageEnergy() >= 99 || e.funds < 100;

    const roster = $('squadRoster');
    roster.innerHTML = '';
    for (const g of e.squad) {
      const rm = ROLE_META[g.role];
      const st = e.getEffectiveStats(g);
      const ovr = Math.round((st.drive + st.balance + st.sync + st.stamina) / 4);
      const low = g.energy < 60;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'girl-card';
      btn.innerHTML = `
        <img src="./assets/renders/${rm.sprite}.png" alt="${g.name}">
        <div class="girl-meta">
          <div class="girl-head">
            <span class="girl-num" style="color:${rm.color}">#${g.num}</span>
            <span>${g.shortName}</span>
          </div>
          <div class="girl-role">${rm.label} · OVR ${ovr} · Lv${g.level}</div>
          <div class="mini-bar${low ? ' low' : ''}"><div style="width:${g.energy}%"></div></div>
        </div>
      `;
      btn.addEventListener('click', () => {
        this.audio.playTap();
        this.openSkaterModal(g.id);
      });
      roster.appendChild(btn);
    }

    // 3. Render Lab Upgrades
    const upList = $('upgradeList');
    upList.innerHTML = '';
    for (const u of UPGRADES) {
      const lvl = e.upgrades[u.id] || 0;
      const maxed = lvl >= u.maxLevel;
      const cost = e.getUpgradeCost(u.id);
      const dots = Array.from({ length: u.maxLevel }, (_, i) => `<span class="lvl-dot${i < lvl ? ' on' : ''}"></span>`).join('');
      const card = document.createElement('div');
      card.className = 'upgrade-card';
      card.innerHTML = `
        <div class="upgrade-ico">${u.icon}</div>
        <div class="upgrade-body">
          <strong>${u.name}</strong>
          <p>${u.desc}</p>
          <div class="lvl-dots">${dots}</div>
        </div>
        <button type="button" class="btn-primary sm" data-buy="${u.id}" ${maxed || e.funds < cost ? 'disabled' : ''}>
          ${maxed ? 'MAX' : `$${cost}`}
        </button>
      `;
      upList.appendChild(card);
    }

    upList.querySelectorAll('[data-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = this.engine.buyUpgrade(btn.dataset.buy);
        if (res.ok) {
          this.audio.playCoachSuccess('push', 3);
          this.renderHub();
        } else {
          this.audio.playCoachWrong();
        }
      });
    });

    // 4. Render FantaRoller Tab
    this.renderFanta();
  }

  _setFantaSubTab(sub) {
    this.fantaSubTab = sub;
    document.querySelectorAll('#fantaSegControl .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.sub === sub);
    });
    document.querySelectorAll('.fanta-sub').forEach((p) => {
      p.classList.toggle('active', p.id === `fanta-sub-${sub}`);
    });
  }

  _showFantaToast(text, isErr = false) {
    const el = $('fantaToast');
    if (!el) return;
    el.textContent = text;
    el.className = `fanta-toast${isErr ? ' err' : ''}`;
    if (this.fantaToastTimer) clearTimeout(this.fantaToastTimer);
    this.fantaToastTimer = setTimeout(() => el.classList.add('hidden'), 3600);
  }

  renderFanta() {
    const f = this.fanta;
    const season = scoreRosterSeason(f.getMyRoster());
    $('fantaManagerName').textContent = f.managerName;
    $('fantaCredits').textContent = `${f.getCreditsLeft()} cr`;
    $('fantaSlotSummary').textContent = `Club ${f.teams.length}/${FANTA_TEAM_SLOTS} · Atlete ${f.athletes.length}/${FANTA_ATHLETE_SLOTS}`;
    $('fantaSeasonTotal').textContent = `${season.grandTotal.toFixed(1)} pt`;

    // 1. My Lineup Card
    const lineupEl = $('fantaMyLineup');
    const teamPills = f.teams.length
      ? f.teams.map((tid, idx) => {
          const t = FANTA_TEAMS.find((x) => x.id === tid);
          return `<button type="button" class="lineup-pill${idx === 0 ? ' starter' : ''}" data-rm-team="${tid}">
            ${idx === 0 ? '★ TIT:' : 'SUB:'} ${t.flag} ${t.name} ✕
          </button>`;
        }).join('')
      : `<span class="muted-sm">Scegli 2 squadre Sincro (1 Titolare + 1 Riserva)</span>`;

    const athPills = f.athletes.length
      ? f.athletes.map((aid) => {
          const a = FANTA_ATHLETES.find((x) => x.id === aid);
          const isCap = f.captainId === aid;
          return `<button type="button" class="lineup-pill${isCap ? ' cap' : ''}" data-cap="${aid}" title="Tocca per nominare Capitana">
            ${isCap ? '👑 ' : ''}${a.flag} ${a.shortName}
          </button>`;
        }).join('')
      : `<span class="muted-sm">Scegli 6 pattinatrici reali (tocca una per nominarla Capitana ×1.5)</span>`;

    lineupEl.innerHTML = `
      <div class="lineup-row">${teamPills}</div>
      <div class="lineup-row">${athPills}</div>
    `;
    lineupEl.querySelectorAll('[data-rm-team]').forEach((b) => {
      b.addEventListener('click', () => {
        f.toggleTeam(b.dataset.rmTeam);
        this.audio.playTap();
        this.renderFanta();
      });
    });
    lineupEl.querySelectorAll('[data-cap]').forEach((b) => {
      b.addEventListener('click', () => {
        f.setCaptain(b.dataset.cap);
        this.audio.playCoachSuccess('balance', 1);
        this._showFantaToast('👑 Nuova Capitana nominata (bonus ×1.5)!');
        this.renderFanta();
      });
    });

    // 2. Team Market
    const tmEl = $('fantaTeamMarket');
    tmEl.innerHTML = '';
    for (const t of FANTA_TEAMS) {
      const idx = f.teams.indexOf(t.id);
      const owned = idx >= 0;
      const canBuy = !owned && f.teams.length < FANTA_TEAM_SLOTS && f.getCreditsLeft() >= t.price;
      const row = document.createElement('div');
      row.className = `market-item${owned ? ' owned' : ''}`;
      row.innerHTML = `
        <img src="./assets/renders/${t.sprite}.png" alt="${t.name}">
        <div class="market-body">
          <div class="market-head">
            <span>${t.flag} ${t.name}</span>
            ${owned ? `<span class="tag-mini fresh">${idx === 0 ? 'TITOLARE' : 'RISERVA'}</span>` : ''}
          </div>
          <div class="market-sub">${t.honors}</div>
        </div>
        <div class="market-right">
          <span class="price-tag">${t.price}cr</span>
          <button type="button" class="${owned ? 'btn-danger' : 'btn-primary'} sm" data-buy-team="${t.id}" ${!owned && !canBuy ? 'disabled' : ''}>
            ${owned ? 'Vendi' : 'Compra'}
          </button>
        </div>
      `;
      tmEl.appendChild(row);
    }
    tmEl.querySelectorAll('[data-buy-team]').forEach((b) => {
      b.addEventListener('click', () => {
        const res = f.toggleTeam(b.dataset.buyTeam);
        if (res.ok) {
          this.audio.playTap();
          this.renderFanta();
        } else {
          this.audio.playCoachWrong();
          this._showFantaToast(res.reason, true);
        }
      });
    });

    // 3. Athlete Market (with club/role filter + live search across all 71 real Senior skaters!)
    const amEl = $('fantaAthleteMarket');
    amEl.innerHTML = '';
    const q = this.fantaSearch;
    const filtered = FANTA_ATHLETES.filter((a) => {
      if (this.fantaFilter === 'jolly' && a.role !== 'jolly') return false;
      if (this.fantaFilter !== 'all' && this.fantaFilter !== 'jolly' && a.clubId !== this.fantaFilter) return false;
      if (q) {
        const clubObj = FANTA_TEAMS.find((t) => t.id === a.clubId);
        const hay = `${a.name} ${a.specialty} ${a.nation} ${clubObj ? clubObj.name : ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const headingEl = $('fantaAthHeading');
    if (headingEl) {
      headingEl.textContent = `2. Pattinatrici Reali (${filtered.length}/${FANTA_ATHLETES.length})`;
    }
    if (!filtered.length) {
      amEl.innerHTML = `<div class="muted-sm" style="padding:10px;text-align:center">Nessuna pattinatrice trovata per "${q}".</div>`;
    }
    for (const a of filtered) {
      const owned = f.athletes.includes(a.id);
      const isCap = f.captainId === a.id;
      const clubObj = FANTA_TEAMS.find((t) => t.id === a.clubId);
      const clubLabel = clubObj ? clubObj.name : a.specialty;
      const row = document.createElement('div');
      row.className = `market-item${owned ? ' owned' : ''}`;
      row.innerHTML = `
        <img src="./assets/renders/${a.sprite}.png" alt="${a.name}">
        <div class="market-body">
          <div class="market-head">
            <span>${a.flag} ${a.name}</span>
            ${isCap ? `<span class="tag-mini push">👑 ×1.5</span>` : ''}
          </div>
          <div class="market-sub">${clubLabel} · ${a.role === 'jolly' ? 'Jolly Individuale' : a.role.toUpperCase()}</div>
        </div>
        <div class="market-right">
          <span class="price-tag">${a.price}cr</span>
          <button type="button" class="${owned ? 'btn-danger' : 'btn-secondary'} sm" data-buy-ath="${a.id}">
            ${owned ? 'Vendi' : '+ Rosa'}
          </button>
        </div>
      `;
      amEl.appendChild(row);
    }
    amEl.querySelectorAll('[data-buy-ath]').forEach((b) => {
      b.addEventListener('click', () => {
        const res = f.toggleAthlete(b.dataset.buyAth);
        if (res.ok) {
          this.audio.playTap();
          this.renderFanta();
        } else {
          this.audio.playCoachWrong();
          this._showFantaToast(res.reason, true);
        }
      });
    });

    // 4. Matchdays Sub-Tab (Italiani / Europei / Mondiali filter + RollArt Breakdown)
    const renderCompFilterBar = (containerId) => {
      const bar = $(containerId);
      if (!bar) return;
      bar.innerHTML = '';
      for (const ct of FANTA_COMPETITION_TYPES) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `fchip${f.competitionFilter === ct.id ? ' active' : ''}`;
        btn.textContent = ct.label;
        btn.addEventListener('click', () => {
          this.audio.playTap();
          f.competitionFilter = ct.id;
          // Auto-select first matching matchday if current isn't in the chosen championship
          const visible = ct.id === 'all'
            ? FANTA_MATCHDAYS
            : FANTA_MATCHDAYS.filter((m) => m.competition === ct.id);
          if (visible.length && !visible.some((m) => m.id === f.selectedMatchdayId)) {
            f.selectedMatchdayId = visible[visible.length - 1].id;
          }
          f.save();
          this.renderFanta();
        });
        bar.appendChild(btn);
      }
    };
    renderCompFilterBar('fantaCompFilterMd');
    renderCompFilterBar('fantaCompFilterLeague');

    const visibleMatchdays = f.competitionFilter === 'all'
      ? FANTA_MATCHDAYS
      : FANTA_MATCHDAYS.filter((m) => m.competition === f.competitionFilter);

    const mdPills = $('fantaMatchdayPills');
    mdPills.innerHTML = '';
    for (const md of visibleMatchdays) {
      const active = f.selectedMatchdayId === md.id;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `md-pill${active ? ' active' : ''}`;
      b.innerHTML = `<strong>G${md.round} · ${md.name}</strong><span>${md.location} · ${md.date}</span>`;
      b.addEventListener('click', () => {
        this.audio.playTap();
        f.selectedMatchdayId = md.id;
        f.save();
        this.renderFanta();
      });
      mdPills.appendChild(b);
    }

    const activeMd = visibleMatchdays.find((m) => m.id === f.selectedMatchdayId) || visibleMatchdays[0] || FANTA_MATCHDAYS[0];
    const myRes = scoreRosterForMatchday(f.getMyRoster(), activeMd);
    const bonusMap = new Map(FANTA_BONUS_TABLE.map((b) => [b.id, b]));
    const fmtEvents = (evIds) => (evIds || []).map((id) => {
      const b = bonusMap.get(id);
      if (!b) return '';
      return `<span class="bonus-chip${b.pts < 0 ? ' neg' : ''}">${b.label.split(' ')[0]} ${b.pts > 0 ? '+' : ''}${b.pts}</span>`;
    }).join('');

    const officialRows = Object.entries(activeMd.teamResults)
      .sort((a, b) => a[1].rank - b[1].rank)
      .map(([tid, r]) => {
        const tm = FANTA_TEAMS.find((t) => t.id === tid);
        return `<div class="bd-row">
          <span>#${r.rank} ${tm ? `${tm.flag} ${tm.name}` : tid} ${fmtEvents(r.events)}</span>
          <strong>${r.score.toFixed(2)}</strong>
        </div>`;
      }).join('');

    const athScoreRows = myRes.athleteRows.map((ar) => `
      <div class="bd-row${ar.isCaptain ? ' bonus' : ''}">
        <span>${ar.isCaptain ? '👑 ' : ''}${ar.flag} ${ar.name} ${fmtEvents(ar.events)}</span>
        <strong>+${ar.pts.toFixed(1)}</strong>
      </div>
    `).join('');

    $('fantaMatchdayDetail').innerHTML = `
      <div class="score-breakdown">
        <div class="preview-row" style="margin-bottom:6px">
          <strong>Pagella ${f.managerName}</strong>
          <strong class="gold-txt" style="font-size:18px">${myRes.total.toFixed(1)} pt</strong>
        </div>
        <p class="muted-sm" style="margin:0 0 8px">${activeMd.note}</p>
        ${myRes.starterTeam
          ? `<div class="bd-row bonus">
               <span>${myRes.autoSubUsed ? '🔄 Sub Panchina: ' : '★ Club: '}${myRes.starterTeam.name} (#${myRes.starterTeam.rank}) ${fmtEvents(myRes.starterTeam.events)}</span>
               <strong>+${myRes.starterTeam.pts.toFixed(1)}</strong>
             </div>`
          : `<div class="bd-row"><span class="muted-sm">Nessun club schierato in questa tappa (usa ⚡ Auto-Draft!)</span><strong>0.0</strong></div>`}
        ${myRes.benchTeam
          ? `<div class="bd-row"><span>🪑 Riserva (25%): ${myRes.benchTeam.name}</span><strong>+${myRes.benchTeam.pts.toFixed(1)}</strong></div>`
          : ''}
        ${athScoreRows}
      </div>

      <div class="score-breakdown">
        <h3 style="margin:0 0 6px;font-size:13px">Risultati Ufficiali RollArt — ${activeMd.name}</h3>
        ${officialRows}
      </div>

      <div class="guide-card">
        <h3>Tabella Bonus &amp; Malus FantaRoller</h3>
        <div style="display:flex;flex-wrap:wrap;gap:5px">
          ${FANTA_BONUS_TABLE.map((b) => `<span class="bonus-chip${b.pts < 0 ? ' neg' : ''}">${b.label} (${b.pts > 0 ? '+' : ''}${b.pts})</span>`).join('')}
        </div>
      </div>
    `;

    // 5. League Standings Sub-Tab (filtered by All / Italiani / Europei / Mondiali)
    const activeCt = FANTA_COMPETITION_TYPES.find((c) => c.id === f.competitionFilter) || FANTA_COMPETITION_TYPES[0];
    const leagueHeading = $('fantaLeagueHeading');
    if (leagueHeading) {
      leagueHeading.textContent = `Classifica Fanta-Lega — ${activeCt.flag} ${activeCt.short} (${visibleMatchdays.length} Giornate)`;
    }
    const table = f.getLeagueStandings(f.competitionFilter);
    $('fantaLeagueTable').innerHTML = table.map((row, idx) => `
      <div class="stand-row${row.isMe ? ' me' : ''}">
        <span>#${idx + 1} ${row.isMe ? '⭐ ' : row.isFriend ? '🤝 ' : ''}${row.manager}</span>
        <strong>${row.grandTotal.toFixed(1)} pt</strong>
      </div>
    `).join('');
  }

  openSkaterModal(skaterId) {
    this.inspectedSkaterId = skaterId;
    const g = this.engine.squad.find((s) => s.id === skaterId);
    if (!g) return;
    const rm = ROLE_META[g.role];
    const st = this.engine.getEffectiveStats(g);

    $('sheetSprite').src = `./assets/renders/${rm.sprite}.png`;
    $('sheetNum').textContent = `#${g.num}`;
    $('sheetName').textContent = g.name;
    $('sheetRoleTrait').textContent = `${rm.label} · ${g.trait}`;
    $('sheetEnergy').textContent = `Energy: ${g.energy}% · Morale: ${g.morale}% · Level ${g.level}`;

    $('sheetStats').innerHTML = `
      <div class="cstat"><strong style="color:var(--amber)">${st.drive}</strong><span>Drive</span></div>
      <div class="cstat"><strong style="color:var(--cyan)">${st.balance}</strong><span>Balance</span></div>
      <div class="cstat"><strong style="color:var(--gold)">${st.sync}</strong><span>Sync</span></div>
      <div class="cstat"><strong style="color:var(--good)">${st.stamina}</strong><span>Stamina</span></div>
    `;

    const drills = [
      { key: 'drive',   label: '⚡ Push Sprint (+3)' },
      { key: 'balance', label: '⚖️ Edge Drill (+3)' },
      { key: 'sync',    label: '✨ Beat Sync (+3)' },
      { key: 'stamina', label: '💗 Cardio Lap (+3)' },
    ];
    const drillBox = $('sheetDrills');
    drillBox.innerHTML = '';
    for (const d of drills) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-secondary sm';
      btn.textContent = d.label;
      btn.disabled = this.engine.funds < 75 || g[d.key] >= 99;
      btn.addEventListener('click', () => {
        const res = this.engine.trainSkater(g.id, d.key, 75);
        if (res.ok) {
          this.audio.playCoachSuccess('balance', 2);
          this.openSkaterModal(g.id);
          this.renderHub();
        }
      });
      drillBox.appendChild(btn);
    }

    $('skaterModal').classList.remove('hidden');
  }

  closeSkaterModal() {
    $('skaterModal').classList.add('hidden');
    this.inspectedSkaterId = null;
  }

  // -------------------------------------------------------------------------
  // VIEW 2: ROUND PROGRAM BUILDER
  // -------------------------------------------------------------------------

  renderProgramBuilder() {
    const ac = this.engine.activeComp;
    if (!ac) return;
    const c = ac.comp;

    $('progCompName').textContent = c.name;
    $('progRoundTag').textContent = `Round ${ac.currentRound} of ${ac.totalRounds}`;
    $('progScorePill').textContent = `${ac.totalScore.toFixed(1)} pts`;
    $('progTargets').innerHTML = `
      <span>🥉 Bronze ${c.bronze}</span>
      <span>🥈 Silver ${c.silver}</span>
      <span style="color:var(--gold)">🥇 Gold ${c.gold}</span>
    `;

    // Figures 2x3 Grid
    const figGrid = $('figureGrid');
    figGrid.innerHTML = '';
    for (const f of FIGURES) {
      const selected = ac.selectedFigureId === f.id;
      const fresh = !ac.usedFigures.includes(f.id);
      const stars = '★'.repeat(f.difficulty);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `choice-card${selected ? ' selected' : ''}`;
      card.innerHTML = `
        <div class="choice-top">
          <span class="choice-name">${f.icon} ${f.name}</span>
          <span class="choice-pts">${f.basePoints}pt</span>
        </div>
        <div class="choice-meta">
          <span class="tag-mini">${f.tag} ${stars}</span>
          ${fresh ? `<span class="tag-mini fresh">FRESH +3</span>` : `<span class="tag-mini">Used</span>`}
        </div>
        <div class="choice-desc">${f.desc}</div>
      `;
      card.addEventListener('click', () => {
        this.audio.playTap();
        this.engine.selectProgram(f.id, null);
        this.renderProgramBuilder();
      });
      figGrid.appendChild(card);
    }

    // Elements 2x3 Grid
    const elGrid = $('elementGrid');
    elGrid.innerHTML = '';
    for (const el of ELEMENTS) {
      const selected = ac.selectedElementId === el.id;
      const badgeCls = el.badge.includes('PUSH') ? 'push' : (el.badge.includes('EDGE') || el.badge === 'SPIN' ? 'bal' : '');
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `choice-card${selected ? ' selected' : ''}`;
      card.innerHTML = `
        <div class="choice-top">
          <span class="choice-name">${el.name}</span>
          <span class="choice-pts">+${el.bonusPoints}pt</span>
        </div>
        <div class="choice-meta">
          <span class="tag-mini ${badgeCls}">${el.badge}</span>
          <span class="tag-mini">Risk ${Math.round(el.riskMult * 100)}%</span>
        </div>
        <div class="choice-desc">${el.desc}</div>
      `;
      card.addEventListener('click', () => {
        this.audio.playTap();
        this.engine.selectProgram(null, el.id);
        this.renderProgramBuilder();
      });
      elGrid.appendChild(card);
    }

    // Live Program Preview Strip
    const prev = this.engine.getProgramPreview();
    $('programPreview').innerHTML = `
      <div class="preview-row">
        <strong>${prev.figure.name} + ${prev.element.name}</strong>
        <span style="color:var(--gold);font-weight:900">Base ~${prev.estBase} pts</span>
      </div>
      <div class="preview-row muted-sm" style="margin-top:3px">
        <span>Tempo: ${prev.bpm} BPM</span>
        <span>Fatigue: -${prev.staminaCost}% Energy (Avg ${this.engine.getAverageEnergy()}%)</span>
      </div>
      ${prev.synergy ? `<div class="synergy-pill">✦ SYNERGY COMBO: ${prev.synergy.name} (+${prev.synergy.bonus} pts)!</div>` : ''}
    `;

    $('btnStartRound').innerHTML = `<span>SKATE ROUND ${ac.currentRound}</span><span class="arrow">→</span>`;
  }

  // -------------------------------------------------------------------------
  // VIEW 3: LIVE ARENA (16 Girls Rink + 4x4 Coach Deck + Push/Balance)
  // -------------------------------------------------------------------------

  launchLiveRound() {
    const res = this.engine.startRound();
    if (!res.ok) return;
    const r = res.round;

    this.renderer.clearTrails();
    this._buildDeck16(r.skaters);
    $('liveTitle').textContent = `R${r.roundNum} · ${r.figure.name}`;
    $('pauseModal').classList.add('hidden');

    this.showView('view-live');
    this.audio.startMusic(r.bpm);

    this._stopLoop();
    this.lastFrame = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
      this.lastFrame = now;
      if (this.engine.round && !this.engine.round.finished) {
        this.engine.tick(dt);
        if (this.engine.round && !this.engine.round.finished) {
          this.renderer.render(this.engine.round, this.engine.activeComp.comp.tint, dt);
          this._updateLiveHUD(this.engine.round);
        }
      }
      if (this.activeView === 'view-live') {
        this.rafId = requestAnimationFrame(loop);
      }
    };
    this.rafId = requestAnimationFrame(loop);
  }

  _stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _buildDeck16(skaters) {
    const deck = $('deck16');
    deck.innerHTML = '';
    this.tileEls.clear();
    for (const s of skaters) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sk-tile';
      btn.innerHTML = `
        <div class="sk-tile-top">
          <span><span class="sk-dot" style="background:${s.color}"></span>${s.num}</span>
          <span class="sk-badge hidden"></span>
        </div>
        <div class="sk-tile-name">${s.shortName}</div>
        <div class="sk-timer-bar hidden"><div class="sk-timer-fill" style="width:100%"></div></div>
      `;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.audio.playTap();
        this.engine.selectSkater(s.id);
      });
      deck.appendChild(btn);
      this.tileEls.set(s.id, {
        btn,
        badge: btn.querySelector('.sk-badge'),
        timerBar: btn.querySelector('.sk-timer-bar'),
        timerFill: btn.querySelector('.sk-timer-fill'),
      });
    }
  }

  _updateLiveHUD(r) {
    const rem = Math.max(0, r.duration - r.elapsed);
    $('liveClock').textContent = `${rem.toFixed(1)}s`;
    $('liveCombo').textContent = `COMBO ×${r.combo}`;
    $('liveGoe').textContent = `+${r.goePoints.toFixed(1)}`;
    const syncRound = Math.round(r.syncPct);
    $('liveSyncVal').textContent = `${syncRound}%`;
    $('liveSyncFill').style.width = `${syncRound}%`;

    // Update Selected Skater Diagnostics Strip
    const sel = this.engine.getSelectedSkater();
    if (sel) {
      $('diagNum').textContent = `#${sel.num}`;
      $('diagName').textContent = sel.shortName;
      const stEl = $('diagState');
      if (sel.need === 'push') {
        stEl.textContent = '⚡ LAG — PUSH!';
        stEl.className = 'diag-state push';
      } else if (sel.need === 'balance') {
        stEl.textContent = '⚖️ WOBBLE — BAL!';
        stEl.className = 'diag-state balance';
      } else {
        stEl.textContent = '✓ STEADY';
        stEl.className = 'diag-state steady';
      }
      // Subtle glow highlight on matching coach button when inspecting an alerting skater
      $('btnActionPush').classList.toggle('recommended', sel.need === 'push');
      $('btnActionBalance').classList.toggle('recommended', sel.need === 'balance');
    }

    const msgEl = $('coachMsg');
    msgEl.textContent = r.lastCoachMsg;
    msgEl.className = `coach-msg ${r.lastCoachTone}`;

    // Sync Pulse Button Meter
    const pct = Math.round(r.pulseCharge);
    $('pulseFill').style.height = `${pct}%`;
    $('pulsePct').textContent = pct >= 100 ? 'GO!' : `${pct}%`;
    const pulseBtn = $('btnSyncPulse');
    pulseBtn.disabled = pct < 100;
    pulseBtn.classList.toggle('ready', pct >= 100);

    // Update all 16 Skater Tiles in-place (zero allocations!)
    for (const s of r.skaters) {
      const refs = this.tileEls.get(s.id);
      if (!refs) continue;
      let cls = 'sk-tile';
      if (s.id === r.selectedSkaterId) cls += ' selected';
      if (s.need === 'push') cls += ' need-push';
      else if (s.need === 'balance') cls += ' need-balance';
      else if (s.feedbackType === 'good' || s.feedbackType === 'pulse') cls += ' fb-good';
      else if (s.feedbackType === 'bad') cls += ' fb-bad';
      if (refs.btn.className !== cls) refs.btn.className = cls;

      if (s.need) {
        refs.badge.textContent = s.need === 'push' ? '⚡PSH' : '⚖️BAL';
        refs.badge.className = `sk-badge ${s.need}`;
        const leftPct = Math.max(0, Math.round((1 - s.needTimer / s.needWindow) * 100));
        refs.timerBar.classList.remove('hidden');
        refs.timerFill.style.width = `${leftPct}%`;
      } else {
        refs.badge.className = 'sk-badge hidden';
        refs.timerBar.classList.add('hidden');
      }
    }
  }

  // -------------------------------------------------------------------------
  // VIEW 4: ROUND JUDGES SCORECARD
  // -------------------------------------------------------------------------

  renderRoundResult(sum) {
    const ac = this.engine.activeComp;
    $('resRoundChip').textContent = `ROUND ${sum.roundNum} OF ${ac.totalRounds} COMPLETE`;
    $('resProgramTitle').textContent = `${sum.figureName} · ${sum.elementName}`;
    $('resRoundTotal').textContent = sum.roundTotal.toFixed(1);

    $('resBreakdown').innerHTML = `
      <div class="bd-row"><span>Technical Figure &amp; Element</span><strong>${sum.technical.toFixed(1)}</strong></div>
      <div class="bd-row"><span>Artistry &amp; Sync (${sum.avgSync}%)</span><strong>${sum.presentation.toFixed(1)}</strong></div>
      <div class="bd-row bonus"><span>Coaching GOE (Push/Balance/Pulse)</span><strong>+${sum.goePts.toFixed(1)}</strong></div>
      ${sum.synergyPts > 0 ? `<div class="bd-row bonus"><span>✦ Synergy: ${sum.synergyName}</span><strong>+${sum.synergyPts.toFixed(1)}</strong></div>` : ''}
      ${sum.varietyPts > 0 ? `<div class="bd-row bonus"><span>Fresh Choreography Bonus</span><strong>+${sum.varietyPts.toFixed(1)}</strong></div>` : ''}
      <div class="bd-row deduct"><span>Deductions (Miscues / Misses)</span><strong>-${sum.deductions.toFixed(1)}</strong></div>
    `;

    $('resCoachStats').innerHTML = `
      <div class="cstat"><strong style="color:var(--amber)">${sum.correctPush}</strong><span>⚡ Push</span></div>
      <div class="cstat"><strong style="color:var(--cyan)">${sum.correctBalance}</strong><span>⚖️ Balance</span></div>
      <div class="cstat"><strong style="color:var(--gold)">×${sum.maxCombo}</strong><span>Max Combo</span></div>
      <div class="cstat"><strong style="color:var(--bad)">${sum.wrongCues + sum.missedAlerts}</strong><span>Errors</span></div>
    `;

    const rows = [
      { name: `${this.engine.teamName} (You)`, score: ac.totalScore, me: true },
      ...ac.rivalsProgress.map((rv) => ({ name: rv.name, score: rv.score, me: false })),
    ].sort((a, b) => b.score - a.score);

    $('resStandings').innerHTML = rows.map((row, idx) => `
      <div class="stand-row${row.me ? ' me' : ''}">
        <span>#${idx + 1} ${row.name}</span>
        <strong>${row.score.toFixed(1)} pts</strong>
      </div>
    `).join('');

    $('btnNextRoundLabel').textContent = ac.finished
      ? 'VIEW PODIUM CEREMONY'
      : `BUILD ROUND ${ac.currentRound} PROGRAM`;
  }

  // -------------------------------------------------------------------------
  // VIEW 5: PODIUM & WORLD CUP CEREMONY
  // -------------------------------------------------------------------------

  renderPodium() {
    const ac = this.engine.activeComp;
    if (!ac) return;
    const c = ac.comp;
    const isWC = c.id === 'world_cup';

    $('podiumEventChip').textContent = `${c.name.toUpperCase()} · ${c.venue.toUpperCase()}`;
    $('podiumScore').textContent = `${ac.totalScore.toFixed(1)} pts`;
    $('podiumPrize').textContent = `+$${ac.prizeEarned}`;

    const img = $('podiumImg');
    if (isWC && ac.medal === 'gold') {
      img.src = './assets/renders/trophy_worldcup.png';
      $('podiumHeadline').textContent = 'WORLD CUP CHAMPIONS!';
      $('podiumSub').textContent = 'All 16 girls raise the World Skate Syncro Roller Cup!';
    } else if (ac.medal === 'gold') {
      img.src = './assets/renders/medal_gold.png';
      $('podiumHeadline').textContent = 'GOLD MEDAL!';
      $('podiumSub').textContent = 'Flawless synchronized precision on the hardwood!';
    } else if (ac.medal === 'silver') {
      img.src = './assets/renders/medal_silver.png';
      $('podiumHeadline').textContent = 'SILVER MEDAL!';
      $('podiumSub').textContent = 'Strong podium finish — you qualify for the next tier!';
    } else if (ac.medal === 'bronze') {
      img.src = './assets/renders/medal_bronze.png';
      $('podiumHeadline').textContent = 'BRONZE MEDAL!';
      $('podiumSub').textContent = 'Podium secured! Upgrade your squad to chase Gold.';
    } else {
      img.src = './assets/renders/skate_emblem.png';
      $('podiumHeadline').textContent = '4TH PLACE';
      $('podiumSub').textContent = 'So close! Train your 16 girls and try a higher synergy combo.';
    }

    $('podiumRounds').innerHTML = ac.roundHistory.map((h) => `
      <div class="bd-row">
        <span>R${h.roundNum}: ${h.figureName} + ${h.elementName}</span>
        <strong>${h.roundTotal.toFixed(1)}</strong>
      </div>
    `).join('');

    const unlockEl = $('podiumUnlock');
    const nextComp = COMPETITIONS.find((x) => x.tier === c.tier + 1);
    if (ac.medal && nextComp) {
      unlockEl.textContent = `🔓 QUALIFIED FOR TIER ${nextComp.tier}: ${nextComp.name} (${nextComp.venue})!`;
      unlockEl.classList.remove('hidden');
    } else if (isWC && ac.medal === 'gold') {
      unlockEl.textContent = '🏆 WORLD SKATE SYNCHRONIZED ROLLER CHAMPIONS!';
      unlockEl.classList.remove('hidden');
    } else {
      unlockEl.classList.add('hidden');
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__syncroApp = new SyncroApp();
});
