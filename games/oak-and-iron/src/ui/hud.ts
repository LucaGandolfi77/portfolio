import {
  AGE_DEFS, BUILDING_DEFS, TECH_DEFS, UNIT_DEFS, canAfford, costText
} from '../data/constants';
import type { Building, BuildingKind, Command, Owner, ResourceKind, Unit, UnitKind } from '../data/types';
import type { Sim } from '../engine/sim';

export interface Modes {
  attackMove: boolean;
  marquee: boolean;
  placement: BuildingKind | null;
  rally: boolean;
}

export interface HudCallbacks {
  onPause(): void;
  onIdleVillager(): void;
  onAllMilitary(): void;
  onToggleAttackMove(): void;
  onToggleMarquee(): void;
  onStance(): void;
  onGarrison(): void;
  onCancelMode(): void;
  onCommand(cmd: Command): void;
  onBuild(kind: BuildingKind): void;
  onMinimap(x: number, z: number): void;
  onSurrender(): void;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

export class Hud {
  private readonly cb: HudCallbacks;
  private buildTab: 'eco' | 'mil' = 'eco';
  private selectionKey = '';
  private lastPanel = 0;
  private lastResources = '';
  private bannerTimer = 0;
  private readonly els: Record<string, HTMLElement>;

  constructor(cb: HudCallbacks) {
    this.cb = cb;
    this.els = {
      hud: $('hud'), food: $('r-food'), wood: $('r-wood'), gold: $('r-gold'), stone: $('r-stone'), pop: $('r-pop'),
      age: $('age-badge'), timer: $('match-timer'), idle: $('idle-count'),
      sel: $('selection-panel'), cmd: $('command-panel'), banner: $('banner'), toasts: $('toast-stack')
    };
    $('btn-pause').addEventListener('click', () => cb.onPause());
    $('btn-idle-villager').addEventListener('click', () => cb.onIdleVillager());
    $('btn-all-military').addEventListener('click', () => cb.onAllMilitary());
    $('btn-attack-move').addEventListener('click', () => cb.onToggleAttackMove());
    $('btn-marquee').addEventListener('click', () => cb.onToggleMarquee());
    $('btn-stance').addEventListener('click', () => cb.onStance());
    $('btn-garrison').addEventListener('click', () => cb.onGarrison());
    $('btn-cancel-mode').addEventListener('click', () => cb.onCancelMode());

    this.els.cmd.addEventListener('click', (ev) => this.onPanelClick(ev));
    this.els.sel.addEventListener('click', (ev) => this.onPanelClick(ev));

    const minimap = $<HTMLCanvasElement>('minimap');
    const jump = (ev: PointerEvent) => {
      const r = minimap.getBoundingClientRect();
      const x = ((ev.clientX - r.left) / r.width) * 64;
      const z = ((ev.clientY - r.top) / r.height) * 64;
      cb.onMinimap(x, z);
    };
    minimap.addEventListener('pointerdown', (ev) => { minimap.setPointerCapture(ev.pointerId); jump(ev); });
    minimap.addEventListener('pointermove', (ev) => { if (ev.buttons) jump(ev); });
  }

  setVisible(visible: boolean): void {
    this.els.hud.classList.toggle('hidden', !visible);
  }

  toast(text: string): void {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    this.els.toasts.appendChild(el);
    while (this.els.toasts.children.length > 5) this.els.toasts.firstElementChild?.remove();
    setTimeout(() => el.remove(), 2400);
  }

  banner(text: string, blood = false): void {
    const el = this.els.banner;
    el.textContent = text;
    el.classList.toggle('blood', blood);
    el.classList.remove('on');
    void el.offsetWidth;
    el.classList.add('on');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => el.classList.remove('on'), 2900);
  }

  tick(sim: Sim, selection: ReadonlySet<number>, modes: Modes, playerOwner: Owner = 0): void {
    const p = sim.player(playerOwner);
    const resKey = `${Math.floor(p.resources.food)}|${Math.floor(p.resources.wood)}|${Math.floor(p.resources.gold)}|${Math.floor(p.resources.stone)}|${sim.popUsed(playerOwner)}/${sim.popCap(playerOwner)}`;
    if (resKey !== this.lastResources) {
      this.lastResources = resKey;
      this.els.food.textContent = String(Math.floor(p.resources.food));
      this.els.wood.textContent = String(Math.floor(p.resources.wood));
      this.els.gold.textContent = String(Math.floor(p.resources.gold));
      this.els.stone.textContent = String(Math.floor(p.resources.stone));
      this.els.pop.textContent = `${sim.popUsed(playerOwner)}/${sim.popCap(playerOwner)}`;
    }
    this.els.age.textContent = AGE_DEFS[p.age - 1]?.short ?? 'DARK AGE';
    this.els.timer.textContent = formatClock(sim.time);
    const idle = sim.units.filter((u) => u.owner === playerOwner && u.kind === 'villager' && u.state === 'idle' && !u.garrisoned).length;
    this.els.idle.textContent = String(idle);
    $('btn-idle-villager').style.opacity = idle ? '1' : '0.55';

    $('btn-attack-move').classList.toggle('on', modes.attackMove);
    $('btn-marquee').classList.toggle('on', modes.marquee);
    const cancel = $('btn-cancel-mode');
    cancel.classList.toggle('hidden', !modes.placement && !modes.rally);
    const stanceBtn = $('btn-stance');
    const hasMilitary = [...selection].some((id) => {
      const u = sim.unitById(id);
      return u && u.owner === playerOwner && u.kind !== 'villager';
    });
    stanceBtn.classList.toggle('hidden', !hasMilitary);
    const tcSelected = [...selection].some((id) => sim.buildingById(id)?.kind === 'towncenter');
    $('btn-garrison').classList.toggle('hidden', !tcSelected);

    const now = performance.now();
    const key = `${[...selection].sort().join(',')}|${modes.placement ?? ''}|${modes.rally}|${this.buildTab}|${p.age}|${p.researching?.id ?? ''}`;
    if (key !== this.selectionKey || now - this.lastPanel > 700) {
      this.selectionKey = key;
      this.lastPanel = now;
      this.renderSelection(sim, selection, playerOwner);
      this.renderCommands(sim, selection, modes, playerOwner);
    }
  }

  private unitStatLine(u: Unit): string {
    const def = UNIT_DEFS[u.kind];
    return `<span>⚔️ <b>${def.dmg}</b></span><span>🏃 <b>${def.speed.toFixed(1)}</b></span><span>🛡️ <b>${def.armor}</b></span><span>🎯 <b>${def.range}</b></span>`;
  }

  private hpBlock(hp: number, max: number): string {
    return `<div class="hp-track"><div class="hp-fill" style="width:${Math.max(0, Math.min(100, (hp / max) * 100))}%"></div>
      <span class="hp-text">${Math.ceil(hp)} / ${max}</span></div>`;
  }

  private renderSelection(sim: Sim, selection: ReadonlySet<number>, owner: Owner): void {
    const units: Unit[] = [];
    const buildings: Building[] = [];
    for (const id of selection) {
      const u = sim.unitById(id);
      if (u) units.push(u);
      const b = sim.buildingById(id);
      if (b) buildings.push(b);
    }
    const el = this.els.sel;
    if (!units.length && !buildings.length) {
      el.innerHTML = '<div class="empty-hint">Tocca un\'unità o un edificio</div>';
      return;
    }
    let html = '';
    if (buildings.length === 1) {
      const b = buildings[0]!;
      const def = BUILDING_DEFS[b.kind];
      html += `<div class="sel-head"><span class="sel-icon">${def.icon}</span><div><div class="sel-name">${def.name}</div>
        <div class="sel-sub">${b.built ? 'Completato' : `In costruzione ${Math.round(b.progress * 100)}%`}${b.garrison ? ` · 👥 ${b.garrison}` : ''}</div></div></div>`;
      html += this.hpBlock(b.hp, b.maxHp);
      if (b.queue.length) {
        html += '<div class="queue-row">' + b.queue.slice(0, 5).map((q) => {
          const icon = q.type === 'unit' ? UNIT_DEFS[q.id as UnitKind].icon : q.type === 'age' ? '🕯️' : (TECH_DEFS.find((t) => t.id === q.id)?.icon ?? '📜');
          const pct = Math.max(0, Math.min(100, (1 - q.time / q.total) * 100));
          return `<span class="queue-slot">${icon}<i class="qfill" style="width:${pct}%"></i></span>`;
        }).join('') + '</div>';
      }
    } else if (buildings.length > 1) {
      html += `<div class="sel-head"><span class="sel-icon">🏰</span><div class="sel-name">${buildings.length} edifici</div></div>`;
    } else if (units.length === 1) {
      const u = units[0]!;
      const def = UNIT_DEFS[u.kind];
      html += `<div class="sel-head"><span class="sel-icon">${def.icon}</span><div><div class="sel-name">${def.name}</div>
        <div class="sel-sub">${u.state === 'gather' ? 'Raccoglie' : u.state === 'build' ? 'Costruisce' : u.state === 'attack' ? 'In battaglia' : u.state === 'return' ? 'Trasporta' : 'In attesa'}${u.carry ? ` · 📦 ${Math.floor(u.carry)}` : ''}</div></div></div>`;
      html += this.hpBlock(u.hp, u.maxHp);
      html += `<div class="sel-stats">${this.unitStatLine(u)}<span>🧭 <b>${u.stance}</b></span></div>`;
    } else {
      const counts = new Map<UnitKind, number>();
      for (const u of units) counts.set(u.kind, (counts.get(u.kind) ?? 0) + 1);
      const hp = units.reduce((s, u) => s + u.hp, 0);
      const max = units.reduce((s, u) => s + u.maxHp, 0);
      html += `<div class="sel-head"><span class="sel-icon">⚔️</span><div class="sel-name">${units.length} unità</div></div>`;
      html += this.hpBlock(hp, max);
      html += '<div class="sel-multi">' + [...counts.entries()].map(([k, n]) => `<span class="sel-chip">${UNIT_DEFS[k].icon} ${UNIT_DEFS[k].name} ×${n}</span>`).join('') + '</div>';
    }
    el.innerHTML = html;
  }

  private renderCommands(sim: Sim, selection: ReadonlySet<number>, modes: Modes, owner: Owner): void {
    const p = sim.player(owner);
    const units: Unit[] = [];
    const buildings: Building[] = [];
    for (const id of selection) {
      const u = sim.unitById(id); if (u) units.push(u);
      const b = sim.buildingById(id); if (b) buildings.push(b);
    }
    let html = '';
    const afford = (cost: Partial<Record<ResourceKind, number>>) => canAfford(p.resources, cost);

    if (buildings.length === 1) {
      const b = buildings[0]!;
      const def = BUILDING_DEFS[b.kind];
      if (b.kind === 'towncenter') {
        html += '<div class="cmd-tabs"><button class="cmd-tab on">ECONOMIA</button></div>';
        html += '<div class="cmd-grid">';
        for (const kind of def.trains ?? []) {
          const ud = UNIT_DEFS[kind];
          html += `<button class="cmd-btn" data-train="unit" data-b="${b.id}" data-id="${kind}" ${p.age < ud.age || !afford(ud.cost) ? 'disabled' : ''}>
            <span class="ic">${ud.icon}</span><span>${ud.name}</span><span class="cost">${costText(ud.cost)}</span></button>`;
        }
        const nextAge = AGE_DEFS[p.age];
        if (nextAge && p.age < 3) {
          html += `<button class="cmd-btn" data-train="age" data-b="${b.id}" data-id="age${nextAge.age}" ${!afford(nextAge.cost) ? 'disabled' : ''}>
            <span class="ic">🕯️</span><span>${nextAge.short}</span><span class="cost">${costText(nextAge.cost)}</span></button>`;
        }
        for (const tech of TECH_DEFS.filter((t) => t.age <= p.age && !p.techs.includes(t.id))) {
          html += `<button class="cmd-btn" data-train="tech" data-b="${b.id}" data-id="${tech.id}" ${!afford(tech.cost) ? 'disabled' : ''}>
            <span class="ic">${tech.icon}</span><span>${tech.name}</span><span class="cost">${costText(tech.cost)}</span></button>`;
        }
        html += '</div>';
        html += '<div class="age-row">';
        html += `<button class="cmd-btn" data-cmd="rally" data-b="${b.id}">🚩 Punto di raccolta</button>`;
        if (b.garrison > 0) html += `<button class="cmd-btn" data-cmd="ungarrison" data-b="${b.id}">🚪 Libera ${b.garrison}</button>`;
        html += '</div>';
      } else if (def.trains) {
        html += '<div class="cmd-grid">';
        for (const kind of def.trains) {
          const ud = UNIT_DEFS[kind];
          html += `<button class="cmd-btn" data-train="unit" data-b="${b.id}" data-id="${kind}" ${p.age < ud.age || !afford(ud.cost) ? 'disabled' : ''}>
            <span class="ic">${ud.icon}</span><span>${ud.name}</span><span class="cost">${costText(ud.cost)}</span></button>`;
        }
        html += '</div>';
      } else {
        html += `<div class="empty-hint">${def.desc}</div>`;
        if (b.kind === 'farm' && b.farmFood > 0) html += `<div class="sel-stats"><span>🌾 Cibo rimasto: <b>${Math.floor(b.farmFood)}</b></span></div>`;
      }
      if (b.queue.length) {
        html += '<div class="age-row">';
        b.queue.forEach((q, i) => {
          html += `<button class="cmd-btn" data-cancel="${i}" data-b="${b.id}">✕ ${q.id}</button>`;
        });
        html += '</div>';
      }
    } else if (units.length) {
      const villagers = units.filter((u) => u.kind === 'villager');
      const military = units.filter((u) => u.kind !== 'villager');
      if (villagers.length) {
        html += `<div class="cmd-tabs">
          <button class="cmd-tab ${this.buildTab === 'eco' ? 'on' : ''}" data-tab="eco">ECONOMIA</button>
          <button class="cmd-tab ${this.buildTab === 'mil' ? 'on' : ''}" data-tab="mil">MILITARE</button></div>`;
        const list: BuildingKind[] = this.buildTab === 'eco'
          ? ['house', 'lumbercamp', 'miningcamp', 'farm', 'wall']
          : ['barracks', 'archery'];
        html += '<div class="cmd-grid">';
        for (const kind of list) {
          const def = BUILDING_DEFS[kind];
          html += `<button class="cmd-btn" data-build="${kind}" ${p.age < def.age || !afford(def.cost) ? 'disabled' : ''}>
            <span class="ic">${def.icon}</span><span>${def.name}</span><span class="cost">${costText(def.cost)}</span></button>`;
        }
        html += '</div>';
      }
      if (military.length) {
        html += '<div class="cmd-grid" style="margin-top:5px">';
        html += '<button class="cmd-btn" data-cmd="stop">✋ Ferma</button>';
        html += '<button class="cmd-btn" data-cmd="stance">🧭 Cambia posa</button>';
        html += '</div>';
      }
    } else {
      html += '<div class="empty-hint">Seleziona unità o edifici per i comandi.</div>';
    }
    if (modes.placement) {
      html = `<div class="placement-note">Piazza <b>${BUILDING_DEFS[modes.placement].name}</b> toccando il terreno.</div>` + html;
    }
    this.els.cmd.innerHTML = html;
  }

  private onPanelClick(ev: Event): void {
    const target = (ev.target as HTMLElement).closest<HTMLElement>('[data-train],[data-build],[data-cmd],[data-cancel],[data-tab]');
    if (!target) return;
    if (target.dataset.tab) { this.buildTab = target.dataset.tab === 'mil' ? 'mil' : 'eco'; this.selectionKey = ''; return; }
    if (target.dataset.build) { this.cb.onBuild(target.dataset.build as BuildingKind); return; }
    if (target.dataset.train) {
      const b = Number(target.dataset.b);
      const type = target.dataset.train as 'unit' | 'age' | 'tech';
      this.cb.onCommand({ type: 'train', buildingId: b, item: type, id: target.dataset.id ?? '' });
      return;
    }
    if (target.dataset.cancel) {
      this.cb.onCommand({ type: 'cancelTrain', buildingId: Number(target.dataset.b), index: Number(target.dataset.cancel) });
      return;
    }
    if (target.dataset.cmd) {
      const cmd = target.dataset.cmd;
      if (cmd === 'rally') { this.cb.onCommand({ type: 'rally', buildingId: Number(target.dataset.b), x: 0, z: 0 }); }
      if (cmd === 'ungarrison') { this.cb.onCommand({ type: 'ungarrison', buildingId: Number(target.dataset.b) }); }
      if (cmd === 'stop') { this.cb.onCommand({ type: 'stop', unitIds: [] }); }
      if (cmd === 'stance') { this.cb.onStance(); }
    }
  }
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
