import * as THREE from 'three';
import { Fighter } from '../aircraft/Fighter';
import { PilotScoreEntry, RepairRingState, UpgradeLevels } from '../types/game';
import { PooledMissile } from '../combat/ObjectPools';
import { ProgressionStore, UPGRADE_MAX_LEVEL, getUpgradeCost } from '../storage/ProgressionStore';

/**
 * High-Contrast Military Visor Avionics HUD, 2D Heading-Up Radar,
 * Hangar Upgrade Screen, and Post-Match Scoreboard Controller.
 */
export class HudController {
  // Top bar elements
  private readonly blueScoreEl = document.getElementById('score-blue')!;
  private readonly redScoreEl = document.getElementById('score-red')!;
  private readonly timerEl = document.getElementById('match-timer')!;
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

  // Target, Lead Indicator, Lock Ring, Off-screen Arrow, RWR
  private readonly targetBoxEl = document.getElementById('target-box')!;
  private readonly targetNameEl = document.getElementById('target-name')!;
  private readonly targetDistEl = document.getElementById('target-dist')!;
  private readonly targetHpEl = document.getElementById('target-hp-fill')!;
  private readonly lockRingEl = document.getElementById('lock-ring')!;
  private readonly lockTextEl = document.getElementById('lock-text')!;
  private readonly leadEl = document.getElementById('lead-indicator')!;
  private readonly offscreenArrowEl = document.getElementById('offscreen-arrow')!;
  private readonly rwrBannerEl = document.getElementById('rwr-banner')!;
  private readonly rwrChevronEl = document.getElementById('rwr-chevron')!;
  private readonly statusToastEl = document.getElementById('status-toast')!;

  // Action button dynamic badges
  private readonly btnMissileEl = document.getElementById('btn-missile')!;
  private readonly missileCountEl = document.getElementById('missile-count')!;
  private readonly btnFlareEl = document.getElementById('btn-flare')!;
  private readonly flareCountEl = document.getElementById('flare-count')!;
  private readonly btnCannonEl = document.getElementById('btn-cannon')!;

  // 2D Circular Heading-Up Radar
  private readonly radarCanvas = document.getElementById('radar-canvas') as HTMLCanvasElement;
  private readonly radarCtx: CanvasRenderingContext2D;

  // Screens
  private readonly menuScreenEl = document.getElementById('menu-screen')!;
  private readonly hudRootEl = document.getElementById('hud-root')!;
  private readonly endScreenEl = document.getElementById('end-screen')!;

  private toastTimer = 0;
  private readonly projVec = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpDelta = new THREE.Vector3();

  constructor(private readonly store: ProgressionStore) {
    this.radarCtx = this.radarCanvas.getContext('2d')!;
  }

  public showMenu(): void {
    this.menuScreenEl.classList.remove('hidden');
    this.hudRootEl.classList.add('hidden');
    this.endScreenEl.classList.add('hidden');
    this.renderHangarUpgrades();
  }

  public showHud(): void {
    this.menuScreenEl.classList.add('hidden');
    this.hudRootEl.classList.remove('hidden');
    this.endScreenEl.classList.add('hidden');
  }

  public showEndScreen(
    won: boolean,
    blueScore: number,
    redScore: number,
    entries: PilotScoreEntry[],
    rewards: { earnedCredits: number; earnedXp: number }
  ): void {
    this.hudRootEl.classList.add('hidden');
    this.endScreenEl.classList.remove('hidden');

    const titleEl = document.getElementById('end-title')!;
    titleEl.textContent = won ? 'AIR SUPERIORITY — VICTORY' : 'MISSION FAILED — DEFEAT';
    titleEl.className = won ? 'end-title victory' : 'end-title defeat';

    document.getElementById('end-score')!.textContent = `BLUE ${blueScore}  —  ${redScore} RED`;
    document.getElementById('end-rewards')!.textContent = `+${rewards.earnedCredits} CR  |  +${rewards.earnedXp} XP`;

    const sorted = [...entries].sort((a, b) => b.kills * 100 + b.damage - (a.kills * 100 + a.damage));
    const mvpId = sorted[0]?.id;

    const tbody = document.getElementById('scoreboard-body')!;
    tbody.innerHTML = sorted
      .map(
        (e) => `
      <tr class="${e.isPlayer ? 'row-player' : ''} team-${e.team}">
        <td>${e.callsign}${e.id === mvpId ? ' <span class="mvp-tag">MVP</span>' : ''}</td>
        <td>${e.team.toUpperCase()}</td>
        <td>${e.kills}</td>
        <td>${e.assists}</td>
        <td>${e.deaths}</td>
        <td>${e.damage}</td>
      </tr>`
      )
      .join('');
  }

  public renderHangarUpgrades(): void {
    const save = this.store.get();
    document.getElementById('pilot-rank')!.textContent = `RANK ${this.store.getPilotRank()}`;
    document.getElementById('pilot-credits')!.textContent = `${save.credits} CR`;
    document.getElementById('pilot-career')!.textContent = `${save.totalWins}W / ${save.matchesPlayed}M • ${save.totalKills} KILLS`;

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

    // Wire upgrade clicks
    grid.querySelectorAll<HTMLButtonElement>('[data-upgrade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.upgrade as keyof UpgradeLevels;
        if (this.store.purchaseUpgrade(k)) {
          this.renderHangarUpgrades();
        }
      });
    });

    (document.getElementById('opt-autolevel') as HTMLInputElement).checked = save.autoLevel;
    (document.getElementById('opt-invert') as HTMLInputElement).checked = save.invertPitch;
    (document.getElementById('opt-mute') as HTMLInputElement).checked = save.muted;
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
    while (this.killFeedEl.children.length > 4) {
      this.killFeedEl.lastChild?.remove();
    }
    window.setTimeout(() => item.remove(), 5000);
  }

  public update(
    dt: number,
    camera: THREE.PerspectiveCamera,
    player: Fighter,
    fighters: Fighter[],
    rings: RepairRingState[],
    missiles: PooledMissile[],
    incomingMissile: PooledMissile | null,
    leadPointWorld: THREE.Vector3 | null,
    blueScore: number,
    redScore: number,
    matchTimeLeft: number
  ): void {
    // Toast decay
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.statusToastEl.classList.remove('visible');
      }
    }

    // Score & Timer
    this.blueScoreEl.textContent = String(blueScore).padStart(2, '0');
    this.redScoreEl.textContent = String(redScore).padStart(2, '0');
    const mins = Math.floor(Math.max(0, matchTimeLeft) / 60);
    const secs = Math.floor(Math.max(0, matchTimeLeft) % 60);
    this.timerEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    // HP bar
    const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
    this.hpFillEl.style.width = `${hpPct.toFixed(1)}%`;
    this.hpFillEl.classList.toggle('low', hpPct < 35);
    this.hpTextEl.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;

    // Speed (m/s -> knots approx * 1.944) & Corner Speed indicator
    const knots = Math.round(player.speed * 1.944);
    this.speedValEl.textContent = `${knots}`;
    const inCorner = player.isAtCornerSpeed();
    this.speedBadgeEl.classList.toggle('active', inCorner);

    // Altitude
    this.altValEl.textContent = `${Math.max(0, Math.round(player.position.y))}`;

    // Afterburner Fuel & Cannon Heat bars
    this.abFillEl.style.height = `${player.afterburnerFuel.toFixed(0)}%`;
    this.heatFillEl.style.width = `${(player.cannonHeat * 100).toFixed(0)}%`;
    this.heatFillEl.classList.toggle('overheat', player.cannonOverheated);
    this.btnCannonEl.classList.toggle('overheated', player.cannonOverheated);

    // Artificial Horizon Roll Cue
    player.getRight(this.tmpRight);
    const bankAngleRad = Math.asin(THREE.MathUtils.clamp(this.tmpRight.y, -1, 1));
    this.horizonEl.style.transform = `translate(-50%, -50%) rotate(${(-bankAngleRad * 57.3).toFixed(1)}deg)`;

    // Missile & Flare Button States
    this.missileCountEl.textContent = String(player.missiles);
    const missileReady = player.missiles > 0 && player.lockProgress >= 0.99;
    this.btnMissileEl.classList.toggle('locked', missileReady);

    this.flareCountEl.textContent = String(player.flares);
    this.btnFlareEl.classList.toggle('alert', incomingMissile !== null && player.flares > 0);
    this.btnFlareEl.classList.toggle('cooling', player.flareCooldown > 0 || player.flares <= 0);

    // Respawn message
    if (!player.alive) {
      this.showToast(`AIRCRAFT LOST — RESPAWNING IN ${Math.ceil(player.respawnTimer)}s`, 'warn', 0.25);
    }

    // Target Box, Lock Ring, Lead Indicator, Off-Screen Arrow
    this.updateTargetAvionics(camera, player, leadPointWorld);

    // RWR Incoming Missile Directional Warning
    this.updateRwr(player, incomingMissile);

    // Heading-Up 2D Circular Radar
    this.renderRadar(player, fighters, rings, missiles);
  }

  private updateTargetAvionics(
    camera: THREE.PerspectiveCamera,
    player: Fighter,
    leadPointWorld: THREE.Vector3 | null
  ): void {
    const target = player.lockedTarget;
    if (!player.alive || !target || !target.alive) {
      this.targetBoxEl.classList.add('hidden');
      this.lockRingEl.classList.add('hidden');
      this.leadEl.classList.add('hidden');
      this.offscreenArrowEl.classList.add('hidden');
      return;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    const dist = Math.round(player.position.distanceTo(target.position));

    // Project target 3D world position to NDC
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
      this.targetNameEl.textContent = target.callsign;
      this.targetDistEl.textContent = `${dist}M`;
      this.targetHpEl.style.width = `${Math.max(0, (target.hp / target.maxHp) * 100).toFixed(0)}%`;

      // Animated Missile Lock-On Ring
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
      // Off-screen Perimeter Indicator Arrow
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
      const rx = w * 0.42;
      const ry = h * 0.38;
      const px = cx + Math.cos(angle) * rx;
      const py = cy + Math.sin(angle) * ry;
      this.offscreenArrowEl.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) rotate(${(angle * 57.3 + 90).toFixed(1)}deg)`;
    }

    // Dynamic Cannon Lead Indicator Circle (within 920m cannon range)
    if (leadPointWorld && dist < 920) {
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

    // Relative horizontal bearing chevron around center reticle
    player.getForward(this.tmpForward);
    player.getRight(this.tmpRight);
    this.tmpDelta.subVectors(incoming.position, player.position).normalize();
    const relX = this.tmpDelta.dot(this.tmpRight);
    const relZ = this.tmpDelta.dot(this.tmpForward);
    const angleRad = Math.atan2(relX, relZ);

    this.rwrChevronEl.classList.remove('hidden');
    this.rwrChevronEl.style.transform = `translate(-50%, -50%) rotate(${(angleRad * 57.3).toFixed(1)}deg)`;
  }

  /** Draws 2D circular heading-up tactical radar rotated relative to the player's nose */
  private renderRadar(
    player: Fighter,
    fighters: Fighter[],
    rings: RepairRingState[],
    missiles: PooledMissile[]
  ): void {
    const ctx = this.radarCtx;
    const size = this.radarCanvas.width;
    const half = size * 0.5;
    const radarRange = 1450;

    ctx.clearRect(0, 0, size, size);

    // Circular visor backing
    ctx.fillStyle = 'rgba(4, 20, 30, 0.72)';
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.fill();

    // Concentric range rings & crosshairs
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

    // Forward FOV wedge
    ctx.fillStyle = 'rgba(0, 229, 255, 0.10)';
    ctx.beginPath();
    ctx.moveTo(half, half);
    ctx.arc(half, half, half - 2, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    // Heading basis (heading-up rotation)
    player.getForward(this.tmpForward);
    const heading = Math.atan2(this.tmpForward.x, -this.tmpForward.z);
    const cosH = Math.cos(heading);
    const sinH = Math.sin(heading);

    const projectToRadar = (wx: number, wz: number): [number, number] => {
      const dx = wx - player.position.x;
      const dz = wz - player.position.z;
      // Rotate world delta into player heading-up coordinates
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

    // Active Repair Rings (hollow green circles)
    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i];
      if (!ring.active) continue;
      const [rx, ry] = projectToRadar(ring.position.x, ring.position.z);
      ctx.strokeStyle = '#39ff88';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(rx, ry, 3.6, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Fighters
    for (let i = 0; i < fighters.length; i++) {
      const f = fighters[i];
      if (!f.alive || f.isPlayer) continue;
      const [fx, fy] = projectToRadar(f.position.x, f.position.z);
      const isTarget = f === player.lockedTarget;

      ctx.fillStyle = f.team === 'blue' ? '#00e5ff' : '#ff3b5c';
      if (isTarget) {
        // Highlighted selected target diamond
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
        ctx.arc(fx, fy, 3.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Active Missiles (pulsing amber dots)
    ctx.fillStyle = '#ffbe0b';
    for (let i = 0; i < missiles.length; i++) {
      const m = missiles[i];
      if (!m.active) continue;
      const [mx, my] = projectToRadar(m.position.x, m.position.z);
      ctx.fillRect(mx - 1.5, my - 1.5, 3, 3);
    }

    // Player chevron in center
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
