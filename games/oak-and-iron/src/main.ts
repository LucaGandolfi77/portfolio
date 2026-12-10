import { AIController } from './ai/ai';
import { AGE_DEFS, FIXED_DT } from './data/constants';
import type { BuildingKind, Command, Stance, Unit } from './data/types';
import { DirectPathService, WorkerPathService, type PathService } from './engine/pathService';
import { Sim, type SerializedSim } from './engine/sim';
import { AssetManager } from './render/assets';
import { GameRenderer, type Quality } from './render/scene';
import { AudioEngine } from './ui/audio';
import { formatClock, Hud } from './ui/hud';
import { TouchInput } from './ui/input';

const SAVE_KEY = 'oakiron_skirmish_v1';
const QUALITY_KEY = 'oakiron_quality';
const MUTE_KEY = 'oakiron_muted';

function lsGet(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function lsSet(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* private mode */ }
}

class App {
  private readonly canvas = document.getElementById('game') as HTMLCanvasElement;
  private readonly minimap = document.getElementById('minimap') as HTMLCanvasElement;
  private readonly assets = new AssetManager();
  private readonly audio = new AudioEngine();
  private hud!: Hud;
  private input!: TouchInput;
  private pathService!: PathService;
  private renderer!: GameRenderer;
  private sim!: Sim;
  private ai!: AIController;
  private quality: Quality = 'medium';
  private running = false;
  private paused = false;
  private finished = false;
  private accumulator = 0;
  private lastTime = 0;
  private saveTimer = 0;
  private idleIndex = 0;

  async boot(): Promise<void> {
    this.quality = (lsGet(QUALITY_KEY) as Quality) || 'medium';
    this.audio.setMuted(lsGet(MUTE_KEY) === '1');
    const loading = document.getElementById('loading-screen')!;
    const label = loading.querySelector('p')!;
    await this.assets.loadAll(import.meta.env.BASE_URL, (done, total) => {
      label.textContent = `Affilando le asce… ${done}/${total}`;
    });
    this.pathService = typeof Worker !== 'undefined' ? new WorkerPathService() : new DirectPathService();
    this.sim = new Sim({ path: this.pathService, seed: Math.floor(Math.random() * 1_000_000) });
    this.ai = new AIController(this.sim, 1);
    this.renderer = new GameRenderer(this.canvas, this.minimap, this.assets, this.quality, this.sim.world);
    this.renderer.jumpTo(this.sim.spawns[0].tx + 2, this.sim.spawns[0].tz + 2);
    this.hud = new Hud({
      onPause: () => this.pause(),
      onIdleVillager: () => this.idleVillager(),
      onAllMilitary: () => this.allMilitary(),
      onToggleAttackMove: () => this.input.setMode('attackMove', !this.input.modes.attackMove),
      onToggleMarquee: () => this.input.setMode('marquee', !this.input.modes.marquee),
      onStance: () => this.cycleStance(),
      onGarrison: () => this.garrison(),
      onCancelMode: () => this.input.clearModes(),
      onCommand: (cmd) => this.handleCommand(cmd),
      onBuild: (kind) => this.input.setMode('placement', kind),
      onMinimap: (x, z) => this.renderer.jumpTo(x, z),
      onSurrender: () => this.sim.surrender(0)
    });
    this.input = new TouchInput(this.canvas, this.renderer, () => this.sim, {
      onSelectionChange: () => this.refreshHud(),
      onModesChange: () => this.refreshHud(),
      onCommand: (cmd) => this.handleCommand(cmd),
      onPlace: (kind, tx, tz) => this.placeBuilding(kind, tx, tz),
      onRally: (id, x, z) => {
        this.sim.command({ type: 'rally', buildingId: id, x, z }, 0);
        this.renderer.ping(x, z, 0xffd77a);
      }
    });
    this.bindScreens();
    this.setQuality(this.quality);
    this.refreshContinue();
    loading.classList.add('done');
    window.setTimeout(() => loading.remove(), 600);
    this.lastTime = performance.now();
    requestAnimationFrame(this.loop);
    if (location.search.indexOf('debug') >= 0) {
      (window as unknown as { __oak: unknown }).__oak = {
        app: this, sim: () => this.sim, renderer: this.renderer, input: this.input, hud: this.hud
      };
    }
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      window.addEventListener('load', () => {
        void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined);
      });
    }
  }

  private bindScreens(): void {
    document.getElementById('btn-new-game')!.addEventListener('click', () => this.newGame());
    document.getElementById('btn-continue')!.addEventListener('click', () => this.continueGame());
    document.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((btn) => {
      btn.addEventListener('click', () => this.setQuality((btn.dataset.quality as Quality) ?? 'medium'));
    });
    document.getElementById('btn-resume')!.addEventListener('click', () => this.resume());
    document.getElementById('btn-restart')!.addEventListener('click', () => { this.hideScreens(); this.newGame(); });
    document.getElementById('btn-quit')!.addEventListener('click', () => this.toTitle());
    document.getElementById('btn-mute')!.addEventListener('click', () => this.toggleMute());
    document.getElementById('btn-replay')!.addEventListener('click', () => { this.hideScreens(); this.newGame(); });
    document.getElementById('btn-end-title')!.addEventListener('click', () => this.toTitle());
  }

  private setQuality(quality: Quality): void {
    this.quality = quality;
    lsSet(QUALITY_KEY, quality);
    document.querySelectorAll<HTMLElement>('[data-quality]').forEach((btn) => {
      btn.classList.toggle('on', btn.dataset.quality === quality);
    });
    if (this.renderer) {
      const ratio = quality === 'high' ? 1.5 : quality === 'medium' ? 1.25 : 1;
      this.renderer.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratio));
    }
  }

  private toggleMute(): void {
    const muted = !this.audio.isMuted();
    this.audio.setMuted(muted);
    lsSet(MUTE_KEY, muted ? '1' : '0');
    document.getElementById('btn-mute')!.textContent = muted ? 'MUTO' : 'ATTIVO';
  }

  /* ── skirmish lifecycle ───────────────────────── */
  private prepareSkirmish(seed = Math.floor(Math.random() * 1_000_000)): void {
    this.sim = new Sim({ path: this.pathService, seed });
    this.ai = new AIController(this.sim, 1);
    this.renderer.setWorld(this.sim.world);
    const spawn = this.sim.spawns[0];
    this.renderer.jumpTo(spawn.tx + 2, spawn.tz + 2);
    this.input.selection.clear();
  }

  private newGame(): void {
    this.prepareSkirmish();
    this.start();
  }

  private continueGame(): void {
    try {
      const raw = lsGet(SAVE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw) as SerializedSim;
      this.sim = Sim.deserialize(data, this.pathService);
      this.ai = new AIController(this.sim, 1);
      this.renderer.setWorld(this.sim.world);
      const spawn = this.sim.spawns[0];
      this.renderer.jumpTo(spawn.tx + 2, spawn.tz + 2);
      this.start();
    } catch {
      this.hud.toast('Salvataggio non valido');
    }
  }

  private start(): void {
    this.audio.init();
    this.hideScreens();
    this.hud.setVisible(true);
    this.running = true;
    this.paused = false;
    this.finished = false;
    this.accumulator = 0;
    this.saveTimer = 0;
    this.hud.banner('FORESTA NERA');
  }

  private pause(): void {
    if (!this.running || this.paused) return;
    this.paused = true;
    this.showScreen('pause-screen');
  }

  private resume(): void {
    this.paused = false;
    this.hideScreens();
  }

  private toTitle(): void {
    this.running = false;
    this.paused = false;
    this.save();
    this.hideScreens();
    this.hud.setVisible(false);
    this.showScreen('title-screen');
    this.refreshContinue();
  }

  private refreshContinue(): void {
    document.getElementById('btn-continue')!.classList.toggle('hidden', !lsGet(SAVE_KEY));
  }

  private showScreen(id: string): void {
    for (const screen of ['title-screen', 'pause-screen', 'end-screen']) {
      document.getElementById(screen)!.classList.toggle('hidden', screen !== id);
    }
  }

  private hideScreens(): void {
    for (const screen of ['title-screen', 'pause-screen', 'end-screen']) {
      document.getElementById(screen)!.classList.add('hidden');
    }
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.running = false;
    try { localStorage.removeItem(SAVE_KEY); } catch { /* private mode */ }
    this.refreshContinue();
    const victory = this.sim.over === 0;
    const stats = this.sim.player(0).stats;
    const gathered = Object.values(stats.gathered).reduce((a, b) => a + b, 0);
    const score = Math.round(gathered * 0.5 + stats.kills * 20 + stats.unitsTrained * 8 + (victory ? 600 : 0) + this.sim.time * 0.5);
    document.getElementById('end-kicker')!.textContent = victory ? 'La radura resiste' : 'La foresta ha vinto';
    document.getElementById('end-title')!.textContent = victory ? 'VITTORIA' : 'SCONFITTA';
    document.getElementById('end-text')!.textContent = victory
      ? 'Il vessillo scarlatto è caduto. Per questa notte le ombre restano fuori dal recinto.'
      : 'Il fuoco si è spento e il canto dei corvi è più vicino. La prossima favola ricomincia da capo.';
    const rows: Array<[string, string]> = [
      ['Punteggio', String(score)],
      ['Briciole raccolte', String(gathered)],
      ['Unità allenate', String(stats.unitsTrained)],
      ['Unità perse', String(stats.unitsLost)],
      ['Nemici uccisi', String(stats.kills)],
      ['Edifici costruiti', String(stats.buildingsBuilt)],
      ['Edifici persi', String(stats.buildingsLost)],
      ['Tempo di gioco', formatClock(this.sim.time)],
      ['Età raggiunta', AGE_DEFS[this.sim.player(0).age - 1]?.short ?? '-'],
      ['A Feudale', stats.ageTimes[1] ? formatClock(stats.ageTimes[1]) : '—'],
      ['A Castello', stats.ageTimes[2] ? formatClock(stats.ageTimes[2]) : '—']
    ];
    document.getElementById('end-stats')!.innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    this.hud.setVisible(false);
    this.showScreen('end-screen');
    if (victory) this.audio.victory(); else this.audio.death();
  }

  private save(): void {
    if (!this.sim || this.finished) return;
    lsSet(SAVE_KEY, JSON.stringify(this.sim.serialize()));
  }

  /* ── selection helpers ────────────────────────── */
  private refreshHud(): void {
    if (this.sim && this.renderer) this.hud.tick(this.sim, this.input.selection, this.input.modes);
  }

  private idleVillager(): void {
    const idle = this.sim.units.filter((u) => u.owner === 0 && u.kind === 'villager' && u.state === 'idle' && !u.garrisoned);
    if (!idle.length) { this.hud.toast('Nessun contadino inattivo'); return; }
    this.idleIndex = (this.idleIndex + 1) % idle.length;
    const u = idle[this.idleIndex]!;
    this.input.selectAll([u.id]);
    this.renderer.jumpTo(u.x, u.z);
  }

  private allMilitary(): void {
    const ids = this.sim.units.filter((u) => u.owner === 0 && u.kind !== 'villager' && !u.garrisoned).map((u) => u.id);
    if (!ids.length) { this.hud.toast('Nessun militare'); return; }
    this.input.selectAll(ids);
  }

  private cycleStance(): void {
    const selected = [...this.input.selection].map((id) => this.sim.unitById(id)).filter((u): u is Unit => !!u && u.kind !== 'villager');
    if (!selected.length) return;
    const order: Stance[] = ['aggressive', 'defensive', 'stand'];
    const next = order[(order.indexOf(selected[0]!.stance) + 1) % order.length]!;
    this.sim.command({ type: 'stance', unitIds: selected.map((u) => u.id), stance: next }, 0);
    this.hud.toast('Posa: ' + next);
  }

  private garrison(): void {
    const villagers = [...this.input.selection].map((id) => this.sim.unitById(id)).filter((u): u is Unit => !!u && u.kind === 'villager');
    if (!villagers.length) { this.hud.toast('Seleziona un contadino'); return; }
    const tc = this.sim.buildings.filter((b) => b.owner === 0 && b.kind === 'towncenter')
      .sort((a, b) => Math.hypot(a.x - villagers[0]!.x, a.z - villagers[0]!.z) - Math.hypot(b.x - villagers[0]!.x, b.z - villagers[0]!.z))[0];
    if (!tc) { this.hud.toast('Nessun Centro del Villaggio'); return; }
    if (Math.hypot(tc.x - villagers[0]!.x, tc.z - villagers[0]!.z) > 5) { this.hud.toast('Porta i contadini al Centro'); return; }
    this.sim.command({ type: 'garrison', unitIds: villagers.map((v) => v.id), buildingId: tc.id }, 0);
  }

  private placeBuilding(kind: BuildingKind, tx: number, tz: number): void {
    const villagers = [...this.input.selection].map((id) => this.sim.unitById(id))
      .filter((u): u is Unit => !!u && u.kind === 'villager' && u.owner === 0);
    if (!villagers.length) { this.hud.toast('Serve un contadino selezionato'); return; }
    this.sim.command({ type: 'build', unitIds: villagers.map((v) => v.id), kind, tx, tz }, 0);
    this.audio.hammer();
  }

  private handleCommand(cmd: Command): void {
    if (!this.sim) return;
    if (cmd.type === 'rally') { this.input.setMode('rally', true); return; }
    if (cmd.type === 'stop' && !cmd.unitIds.length) cmd = { type: 'stop', unitIds: [...this.input.selection] };
    this.sim.command(cmd, 0);
    this.audio.ack();
  }

  /* ── events ───────────────────────────────────── */
  private drainEvents(): void {
    for (const ev of this.sim.events) {
      switch (ev.type) {
        case 'chop': this.audio.chop(); break;
        case 'build': this.audio.hammer(); break;
        case 'ranged': this.audio.bow(); break;
        case 'hit': this.audio.clash(); break;
        case 'death': this.audio.death(); this.renderer.ping(ev.x, ev.z, 0xff5a5a); break;
        case 'deposit': this.audio.coin(); break;
        case 'train': this.audio.ack(); break;
        case 'age': {
          const label = AGE_DEFS[ev.age - 1]?.short ?? 'NUOVA ETÀ';
          if (ev.owner === 0) { this.hud.banner(label); this.audio.horn(); this.vibrate(60); }
          break;
        }
        case 'underAttack':
          if (ev.owner === 0) {
            this.hud.banner('UNDER ATTACK', true);
            this.audio.underAttack();
            this.renderer.ping(ev.x, ev.z, 0xff5a5a);
            this.vibrate([40, 40, 40]);
          }
          break;
        case 'victory': break;
        default: break;
      }
    }
    this.sim.events.length = 0;
  }

  private vibrate(pattern: number | number[]): void {
    if (!('vibrate' in navigator)) return;
    if (navigator.userActivation && !navigator.userActivation.isActive) return;
    try { navigator.vibrate(pattern); } catch { /* ignore */ }
  }

  /* ── loop ─────────────────────────────────────── */
  private readonly loop = (now: number): void => {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    if (this.running && !this.paused && this.sim && this.sim.over === null) {
      this.accumulator += dt;
      let steps = 0;
      while (this.accumulator >= FIXED_DT && steps < 5) {
        this.sim.tick(FIXED_DT);
        this.ai.tick(FIXED_DT);
        this.accumulator -= FIXED_DT;
        steps++;
      }
      if (steps === 5) this.accumulator = 0;
      this.drainEvents();
      this.saveTimer += dt;
      if (this.saveTimer > 10) { this.saveTimer = 0; this.save(); }
      const alpha = Math.min(1, this.accumulator / FIXED_DT);
      this.renderer.render(this.sim, alpha, this.input.selection, dt);
      this.input.tick(dt);
      this.hud.tick(this.sim, this.input.selection, this.input.modes);
      if (this.sim.over !== null) this.finish();
    } else if (this.sim) {
      this.renderer.render(this.sim, 1, this.input.selection, dt);
    }
  };
}

const app = new App();
void app.boot();
