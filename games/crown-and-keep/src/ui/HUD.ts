import { BUILDING_DEFS, TECH_DEFS, UNIT_DEFS } from '../core/config';
import { POWERS } from '../core/powers';
import { clockText, hasKey, t } from '../core/i18n';
import { RESOURCE_ORDER, STANCES, type BuildingKind, type Cost, type FloatingKind, type ResourceType, type Stance, type TechId, type Unit, type UnitKind, type Vec2 } from '../core/types';
import { OWNER_COLORS } from '../core/types';
import type { Game } from '../engine/Game';
import { GARRISON } from '../sim/World';
import { Minimap } from './Minimap';
import { type IconName, icon } from './icons';

const VILLAGE: BuildingKind[] = ['house', 'farm', 'lumbercamp', 'miningcamp', 'mill', 'market', 'monument', 'towncenter'];
const WAR: BuildingKind[] = ['barracks', 'archery', 'stable', 'workshop', 'tower', 'wall', 'gate'];
const TECH_ICON: Record<TechId, IconName> = {
  loom: 'shield', wheelbarrow: 'cart', doublebit: 'wood', forging: 'sword', scalemail: 'shield', fletching: 'bow', heavyplow: 'farm', goldpan: 'pick',
  crane: 'hammer', masonry: 'stone', bracing: 'spear', plate: 'shield', bodkin: 'bow', husbandry: 'horse',
};
/** Seconds between refreshes of the panels: names and numbers do not need 60 pictures a second. */
const REFRESH = 0.12;

const ROMAN = ['', 'I', 'II', 'III'];

const costText = (cost: Cost) => RESOURCE_ORDER.filter((r) => cost[r]).map((r) => `<i class="cost ${r}" data-cost="${r}:${cost[r]}">${icon(r)}${cost[r]}</i>`).join('');

/** Everything drawn over the field during a match. */
export class HUD {
  readonly minimap: Minimap;
  private readonly root = document.createElement('div');
  private readonly parts: Record<string, HTMLElement> = {};
  private clock = 1;
  private mapClock = 1;
  private signature = '';
  private tab: 'village' | 'war' = 'village';
  /** Demolition asks twice. */
  private sureUntil = 0;
  private stateShown = '';
  private goalsOpen = true;
  private goalsShown = '';
  private readonly floats: HTMLElement[] = [];
  private tipTimer = 0;
  private held = false;
  private lastToast = { key: '', at: 0 };

  constructor(
    parent: HTMLElement,
    private readonly layer: HTMLElement,
    private readonly game: Game,
  ) {
    this.root.className = 'hud';
    this.root.innerHTML = `
      <div class="top">
        <div class="stores" data-p="stores"></div>
        <div class="when"><i class="cheat" data-p="cheat" hidden>${icon('dice')}</i><b data-p="age"></b><span data-p="time"></span></div>
        <div class="sys">
          <button data-a="speed" data-p="speed"></button>
          <button data-a="menu" data-p="menu">${icon('pause')}</button>
        </div>
      </div>
      <div class="goals" data-p="goals" hidden></div>
      <div class="toasts" data-p="toasts" role="status" aria-live="polite"></div>
      <button class="frozen" data-a="unfreeze" data-p="frozen" hidden></button>
      <div class="mapbox" data-p="mapbox">
        <div class="mapclip"><canvas data-p="map"></canvas></div>
        <button class="corner nw" data-a="idle" data-p="idle"></button>
        <button class="corner ne" data-a="army" data-p="army"></button>
        <button class="corner sw" data-a="home" data-p="home"></button>
        <button class="corner se" data-a="box" data-p="box"></button>
      </div>
      <div class="groups" data-p="groups"></div>
      <button class="power" data-a="power" data-p="power" hidden></button>
      <div class="panel" data-p="panel" hidden></div>
      <div class="placing" data-p="placing" hidden></div>
      <div class="tip" data-p="tip" hidden></div>`;
    parent.append(this.root);
    for (const element of this.root.querySelectorAll<HTMLElement>('[data-p]')) this.parts[element.dataset.p!] = element;
    this.minimap = new Minimap(this.parts.map as HTMLCanvasElement, game);
    const measure = new ResizeObserver(() => this.measure());
    for (const part of ['goals', 'mapbox', 'panel']) measure.observe(this.parts[part]!);
    measure.observe(this.root);
    this.root.addEventListener('click', this.click);
    this.root.addEventListener('pointerdown', this.press);
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) this.root.addEventListener(type, () => window.clearTimeout(this.tipTimer));
    this.root.addEventListener('pointerover', (event) => {
      if (event.pointerType === 'mouse') this.showTip((event.target as HTMLElement).closest<HTMLElement>('[data-tip]'));
    });
    this.root.addEventListener('contextmenu', (event) => event.preventDefault());
    this.reset();
  }

  /** Held upright, the map stands on the panel, and the camera looks at the middle of what is left free. */
  private measure(): void {
    const { goals, panel, mapbox } = this.parts;
    const upright = matchMedia('(orientation: portrait) and (max-width: 720px)').matches;
    this.root.style.setProperty('--panel', `${panel!.offsetHeight}px`);
    this.game.cameraRig.covered = upright
      ? { top: goals!.offsetTop + goals!.offsetHeight, bottom: this.root.offsetHeight - mapbox!.offsetTop }
      : { top: 0, bottom: 0 };
  }

  /** New match or new language: rebuild every text. */
  reset(): void {
    const { parts } = this;
    this.signature = this.goalsShown = '';
    this.goalsOpen = true;
    parts.toasts!.replaceChildren();
    parts.stores!.innerHTML = [...RESOURCE_ORDER, 'pop' as const].map((r) => `<span class="store ${r}" title="${t(`res.${r}`)}" aria-label="${t(`res.${r}`)}">${icon(r)}<b data-r="${r}">0</b></span>`).join('');
    const corner = (part: string, name: IconName, key: string) => {
      parts[part]!.innerHTML = `${icon(name)}<em hidden></em>`;
      parts[part]!.setAttribute('aria-label', t(key));
      parts[part]!.title = t(key);
    };
    corner('idle', 'idle', 'h.idle');
    corner('army', 'sword', 'h.army');
    corner('home', 'towncenter', 'h.home');
    corner('box', 'frame', 'h.box');
    parts.menu!.setAttribute('aria-label', t('h.menu'));
    parts.speed!.setAttribute('aria-label', t('h.speed'));
    parts.frozen!.textContent = t('h.resume');
    parts.cheat!.title = t('c.marked');
    parts.cheat!.setAttribute('aria-label', t('c.marked'));
    parts.groups!.innerHTML = [1, 2, 3, 4].map((slot) => `<button data-a="group:${slot}" data-hold="group:${slot}" aria-label="${slot}">${slot}<em></em></button>`).join('');
  }

  // ───────────────────────── refresh ─────────────────────────

  update(dt: number, now: number): void {
    const { state } = this.game;
    if (state !== this.stateShown) {
      this.stateShown = state;
      this.root.dataset.state = state;
      this.root.inert = state !== 'playing';
      if (state !== 'playing') this.hideTip();
    }
    if (state !== 'playing' && state !== 'paused') return;
    this.mapClock += dt;
    if (this.mapClock > 0.1) {
      this.mapClock = 0;
      this.minimap.render(now);
    }
    this.clock += dt;
    if (this.clock < REFRESH) return;
    this.clock = 0;
    const { game, parts } = this;
    const { world } = game;
    const bank = world.getBank(0);
    const people = world.population(0);
    const room = world.popCap(0);
    for (const r of RESOURCE_ORDER) this.write(parts.stores!.querySelector(`[data-r=${r}]`)!, String(Math.floor(bank[r])));
    const pop = parts.stores!.querySelector<HTMLElement>('[data-r=pop]')!;
    this.write(pop, `${people}/${room}`);
    pop.parentElement!.classList.toggle('full', people + world.queuedPopulation(0) >= room);
    this.write(parts.age!, t(`age.${bank.age}`));
    this.write(parts.time!, clockText(world.time));
    this.write(parts.speed!, `${game.speed || '❚❚'}${game.speed ? '×' : ''}`);
    parts.frozen!.hidden = game.speed > 0;
    parts.cheat!.hidden = !world.cheated;
    const idle = world.getIdleVillagers(0).length;
    this.badge(parts.idle!, idle, idle > 0);
    this.badge(parts.army!, world.getMilitary(0).length, false);
    parts.box!.classList.toggle('on', game.mode === 'box');
    for (const button of parts.groups!.children as HTMLCollectionOf<HTMLElement>) {
      const slot = Number(button.dataset.a!.split(':')[1]);
      const n = game.groups.size(slot);
      this.write(button.querySelector('em')!, n ? String(n) : '');
      button.classList.toggle('filled', n > 0);
      button.hidden = !n && !(game.selection.units.size > 0) && !game.scenario?.scenario.tutorial;
    }
    this.drawPower();
    this.drawGoals();
    this.drawPanel();
    this.drawPlacing();
  }

  private write(element: Element, text: string): void {
    if (element.textContent !== text) element.textContent = text;
  }

  private badge(button: HTMLElement, n: number, urgent: boolean): void {
    const em = button.querySelector('em')!;
    em.hidden = !n;
    this.write(em, String(n));
    button.classList.toggle('urgent', urgent);
  }

  private powerWasReady = true;
  private drawPower(): void {
    const { game } = this;
    const { power } = this.parts;
    const civ = game.world.civs[0];
    const wait = game.world.powerWait(0);
    power!.hidden = wait === Infinity;
    if (power!.hidden) return;
    if (power!.dataset.civ !== civ) {
      power!.dataset.civ = civ;
      power!.dataset.tip = `powd.${civ}`;
      power!.innerHTML = `${icon('power')}<em></em>`;
    }
    if (power!.getAttribute('aria-label') !== t(`pow.${civ}`)) power!.setAttribute('aria-label', t(`pow.${civ}`));
    const ready = wait <= 0;
    power!.style.setProperty('--full', String(ready ? 1 : Math.max(0, 1 - wait / POWERS[civ].rest).toFixed(3)));
    power!.classList.toggle('ready', ready);
    power!.classList.toggle('on', game.mode === 'power');
    this.write(power!.querySelector('em')!, ready ? '' : String(Math.ceil(wait)));
    if (ready && !this.powerWasReady) this.toast('g.powerReady', 'good', { name: `$pow.${civ}` });
    this.powerWasReady = ready;
  }

  /** In a skirmish the corner of the goals shows the places in the middle. */
  private drawSites(): void {
    const { world } = this.game;
    const { goals } = this.parts;
    goals!.hidden = !world.sites.length;
    if (goals!.hidden) return;
    const { dominion } = world;
    const html = `<div class="sites" role="group" aria-label="${t('h.sites')}">${world.sites
      .map(({ kind, holder }, i) => `<button data-a="site:${i}" style="${holder === -1 ? '' : `--side:${OWNER_COLORS[holder]}`}" class="${holder === -1 ? '' : 'held'}" aria-label="${t(`site.${kind}`)}: ${t(holder === 0 ? 'site.ours' : holder > 0 ? 'site.theirs' : 'site.free')}">${icon(kind)}<i></i></button>`)
      .join('')}${world.placesNeeded < world.sites.length && !dominion && world.disputed(0) ? `<b aria-label="${t('h.tally', { n: world.held(0), of: world.placesNeeded })}">${world.held(0)}/${world.placesNeeded}</b>` : ''}${dominion ? `<b style="color:${OWNER_COLORS[dominion.owner]}">${t(dominion.owner ? 'h.enemyDominion' : 'h.dominion', { time: clockText(Math.max(0, world.dominionLeft!)) })}</b>` : ''}</div>`;
    if (html !== this.goalsShown) {
      this.goalsShown = html;
      goals!.innerHTML = html;
    }
    goals!.querySelectorAll<HTMLElement>('.sites i').forEach((bar, i) => {
      const { sway, by } = world.sites[i]!;
      bar.style.cssText = `width:${sway * 100}%;background:${OWNER_COLORS[by]}`;
    });
  }

  private drawGoals(): void {
    const { scenario, scenarioStatus: status } = this.game;
    const { goals } = this.parts;
    goals!.classList.toggle('bare', !scenario);
    if (!scenario) return this.drawSites();
    goals!.hidden = !scenario || !status;
    if (!scenario || !status) return;
    const active = status.objectives[status.activeIndex];
    const lesson = scenario.scenario.tutorial;
    const rows = this.goalsOpen
      ? (lesson ? status.objectives.filter((o) => o === active) : status.objectives)
          .map((o) => `<li class="${o.done ? 'done' : ''}${o.optional ? ' extra' : ''}">${icon(o.done ? 'check' : o.optional ? 'star' : 'target')}<span>${o.text}${o.showCount && !o.done ? ` <b>${o.current}/${o.target}</b>` : ''}</span></li>`)
          .join('') + (lesson && active?.hint ? `<li class="hint">${active.hint}</li>` : '')
      : '';
    const done = status.objectives.filter((o) => o.done).length;
    const until = scenario.scenario.objectives.find((o) => o.kind === 'survive');
    const left = status.timeLeft ?? (until?.kind === 'survive' && until.seconds > this.game.world.time ? until.seconds - this.game.world.time : null);
    const html = `<button data-a="goals" aria-expanded="${this.goalsOpen}">${icon('flag')}<b>${t(`s.${scenario.scenario.id}`)}</b><span>${left === null ? `${done}/${status.objectives.length}` : clockText(left)}</span></button>${rows ? `<ul>${rows}</ul>` : ''}`;
    if (html === this.goalsShown) return;
    this.goalsShown = html;
    goals!.innerHTML = html;
  }

  private drawPlacing(): void {
    const { placement, world } = this.game;
    const { placing } = this.parts;
    placing!.hidden = !placement;
    this.root.classList.toggle('is-placing', !!placement);
    if (!placement) return;
    const n = placement.kind === 'wall' ? placement.tiles.length : 1;
    const cost = Object.fromEntries(Object.entries(world.getBuildCost(placement.kind)).map(([r, amount]) => [r, amount * n])) as Cost;
    const html = `<button class="no" data-a="cancel">${icon('close')}<span>${t('h.cancel')}</span></button><div><b>${t(world.buildingLabel(placement.kind))}${n > 1 ? ` ×${n}` : ''}</b><span class="costs">${costText(cost)}</span></div><button class="yes" data-a="place">${icon('check')}<span>${t('h.confirm')}</span></button>`;
    if (placing!.dataset.html !== html) {
      placing!.dataset.html = html;
      placing!.innerHTML = html;
    }
    (placing!.lastElementChild as HTMLButtonElement).classList.toggle('off', !placement.valid || !world.canAfford(0, n > 1 ? world.getBuildCost(placement.kind) : cost));
  }

  // ───────────────────────── panel of what is selected ─────────────────────────

  private card(action: string, picture: string, name: string, cost: Cost | null, tip: string, off = false, extra = ''): string {
    return `<button class="card${off ? ' off' : ''}" data-a="${action}" data-tip="${tip}" aria-label="${name}">${picture}<span class="name">${name}</span>${cost ? `<span class="costs">${costText(cost)}</span>` : ''}${extra}</button>`;
  }

  private picture(name: string, owner = 0): string {
    const src = (owner && this.game.rivalPortraits[owner]?.[name]) || this.game.portraits[name];
    return src ? `<img src="${src}" alt="" draggable="false">` : icon('towncenter');
  }

  private header(picture: string, name: string, line: string): string {
    return `<header>${picture}<div class="who"><b>${name}</b><span data-line>${line}</span><div class="life"><i data-life></i></div></div><button class="shut" data-a="deselect" aria-label="${t('h.close')}">${icon('close')}</button></header>`;
  }

  private tool(action: string, name: IconName, key: string, on = false): string {
    return `<button class="tool${on ? ' on' : ''}" data-a="${action}">${icon(name)}<span>${t(key)}</span></button>`;
  }

  private drawPanel(): void {
    const { game } = this;
    const { panel } = this.parts;
    const units = game.selectedUnits();
    const building = game.selectedBuilding();
    const show = (units.length > 0 || building || game.inspected) && !game.placement;
    panel!.hidden = !show;
    this.root.classList.toggle('has-panel', !!show);
    if (!show) {
      this.signature = '';
      return;
    }
    let html = '';
    if (units.length) html = this.unitsPanel(units);
    else if (building) html = this.buildingPanel(building.id);
    else html = this.inspectPanel();
    if (!html) {
      game.inspected = null;
      return;
    }
    if (html !== this.signature) {
      this.signature = html;
      const scroll = panel!.querySelector('.cards')?.scrollLeft ?? 0;
      panel!.innerHTML = html;
      const cards = panel!.querySelector('.cards');
      if (cards) cards.scrollLeft = scroll;
    }
    this.livePanel(units);
  }

  /** The numbers that change all the time are written into the panel without rebuilding it. */
  private livePanel(units: Unit[]): void {
    const { game } = this;
    const { panel } = this.parts;
    const { world } = game;
    const bank = world.getBank(0);
    const building = game.selectedBuilding();
    let hp = 0;
    let max = 1;
    if (units.length) {
      hp = units.reduce((sum, u) => sum + u.hp, 0);
      max = units.reduce((sum, u) => sum + u.maxHp, 0);
    } else if (building) [hp, max] = [building.hp, building.maxHp];
    else if (game.inspected) {
      const { type, id } = game.inspected;
      const thing = type === 'unit' ? world.getUnit(id) : type === 'building' ? world.getBuilding(id) : undefined;
      if (type === 'site') [hp, max] = [world.sites[id]?.sway ?? 0, 1];
      const node = type === 'node' ? world.nodes.get(id) : undefined;
      [hp, max] = thing ? [thing.hp, thing.maxHp] : node ? [node.amount, node.maxAmount] : [hp, max];
    }
    const life = panel!.querySelector<HTMLElement>('[data-life]');
    if (life) {
      life.style.width = `${Math.max(0, Math.min(100, (hp / max) * 100))}%`;
      const place = game.inspected?.type === 'site' && !units.length && !building ? world.sites[game.inspected.id] : undefined;
      life.classList.toggle('low', !place && hp / max < 0.35);
      life.style.background = place ? OWNER_COLORS[place.by] : '';
    }
    for (const cost of panel!.querySelectorAll<HTMLElement>('[data-cost]')) {
      const [resource, amount] = cost.dataset.cost!.split(':');
      cost.classList.toggle('short', bank[resource as ResourceType] < Number(amount));
    }
    for (const card of panel!.querySelectorAll<HTMLElement>('.card')) card.classList.toggle('poor', !!card.querySelector('.short'));
    if (!building) return;
    const progress = !building.complete ? building.progress : (building.queue[0] ? building.queue[0].progress / building.queue[0].time : 0);
    const bar = panel!.querySelector<HTMLElement>('[data-progress]');
    if (bar) bar.style.width = `${progress * 100}%`;
    const study = building.ageResearch ?? building.research;
    const studied = panel!.querySelector<HTMLElement>('[data-study]');
    if (studied && study) studied.style.width = `${(study.progress / study.time) * 100}%`;
  }

  private unitsPanel(units: Unit[]): string {
    const { game } = this;
    const { world } = game;
    const kinds = new Map<UnitKind, number>();
    for (const unit of units) kinds.set(unit.kind, (kinds.get(unit.kind) ?? 0) + 1);
    const first = units[0]!;
    const single = kinds.size === 1;
    const stats = (kind: UnitKind) =>
      `${t('h.attackStat')} ${Math.round(world.getUnitAttack(0, kind) * 10) / 10} · ${t('h.armour')} ${world.getUnitArmor(0, kind)}${UNIT_DEFS[kind].range > 2 ? ` · ${t('h.range')} ${world.getUnitRange(0, kind)}` : ''}`;
    const head = single
      ? this.header(this.picture(first.kind), `${t(world.unitLabel(first.kind))}${units.length > 1 ? ` ×${units.length}` : ''}`, stats(first.kind))
      : `<header class="mixed">${[...kinds].map(([kind, n]) => `<button class="kind" data-a="only:${kind}" aria-label="${t(world.unitLabel(kind))}">${this.picture(kind)}<em>${n}</em></button>`).join('')}<div class="who"><div class="life"><i data-life></i></div></div><button class="shut" data-a="deselect" aria-label="${t('h.close')}">${icon('close')}</button></header>`;
    const workers = kinds.has('villager');
    const fighters = units.filter((u) => u.kind !== 'villager');
    let cards = '';
    if (workers && !fighters.length) {
      const age = world.getBank(0).age;
      cards =
        `<div class="tabs"><button data-a="tab:village" class="${this.tab === 'village' ? 'on' : ''}">${t('h.economy')}</button><button data-a="tab:war" class="${this.tab === 'war' ? 'on' : ''}">${t('h.defence')}</button></div><div class="cards">` +
        (this.tab === 'village' ? VILLAGE : WAR)
          .map((kind) => {
            const def = BUILDING_DEFS[kind];
            const locked = age < def.ageUnlock;
            return this.card(`build:${kind}`, this.picture(kind), t(world.buildingLabel(kind)), locked ? null : world.getBuildCost(kind), world.buildingAbout(kind), locked || (kind === 'monument' && world.countBuildings(0, kind) > 0), locked ? `<span class="lock">${t('h.ageN', { n: ROMAN[def.ageUnlock]! })}</span>` : '');
          })
          .join('') +
        '</div>';
    }
    const stance = fighters[0]?.stance;
    const tools = [
      this.tool('attackMove', 'attackMove', 'h.attack', game.mode === 'attackMove'),
      this.tool('stop', 'stop', 'h.stop'),
      stance ? this.tool('stance', stance === 'aggressive' ? 'target' : stance === 'defensive' ? 'shield' : 'anchor', `h.stance.${stance}`) : '',
      this.tool('garrison', 'garrison', 'h.shelter', game.mode === 'garrison'),
    ].join('');
    return `${head}${cards}<div class="tools">${tools}</div>`;
  }

  private buildingPanel(id: number): string {
    const { world } = this.game;
    const building = world.getBuilding(id)!;
    const { kind } = building;
    const def = BUILDING_DEFS[kind];
    const bank = world.getBank(0);
    const max = GARRISON[kind];
    const line = !building.complete ? t('h.building') : max ? t('h.inside', { n: building.garrison.length, max }) : kind === 'farm' ? t('h.stock', { n: Math.ceil(building.farmAmount) }) : `${Math.ceil(building.hp)}/${Math.round(building.maxHp)}`;
    const head = this.header(this.picture(kind), t(world.buildingLabel(kind)), line);
    const demolish = kind === 'towncenter' && building.complete ? '' : `<button class="tool danger" data-a="demolish">${icon('hammer')}<span>${t(performance.now() < this.sureUntil ? 'h.sure' : 'h.demolish')}</span></button>`;
    if (!building.complete) return `${head}<div class="work"><i data-progress></i></div><div class="tools">${demolish}</div>`;
    let cards = '';
    for (const unit of def.trains) {
      const locked = bank.age < UNIT_DEFS[unit].ageUnlock;
      cards += this.card(`train:${unit}`, this.picture(unit), t(world.unitLabel(unit)), locked ? null : world.getTrainCost(unit), `ud.${unit}`, locked, locked ? `<span class="lock">${t('h.ageN', { n: ROMAN[UNIT_DEFS[unit].ageUnlock]! })}</span>` : '');
    }
    if (def.canAdvanceAge && bank.age < 3 && !building.ageResearch) {
      const need = world.getAgeRequirements(0);
      const check = world.canResearchAge(0);
      cards += this.card('age', icon('crown', 'big'), t(`age.${need.target}`), { food: need.food, gold: need.gold }, check.ok ? 'h.advanceTip' : check.reason, !check.ok);
    }
    for (const tech of def.researches) {
      if (world.hasTech(0, tech) || building.research?.id === tech) continue;
      const locked = bank.age < TECH_DEFS[tech].age;
      if (locked && TECH_DEFS[tech].age > bank.age + 1) continue;
      cards += this.card(`tech:${tech}`, icon(TECH_ICON[tech], 'big'), t(`t.${tech}`), locked ? null : world.getTechCost(tech), `td.${tech}`, locked || !!building.research, locked ? `<span class="lock">${t('h.ageN', { n: ROMAN[TECH_DEFS[tech].age]! })}</span>` : '');
    }
    if (kind === 'market')
      for (const resource of ['food', 'wood', 'stone'] as const) {
        const row = (buy: boolean) => `<button data-a="${buy ? 'buy' : 'sell'}:${resource}">${t(buy ? 'h.buy' : 'h.sell')} <i class="cost gold"${buy ? ` data-cost="gold:${world.marketPrice(0, resource, true)}"` : ''}>${icon('gold')}${world.marketPrice(0, resource, buy)}</i></button>`;
        cards += `<div class="deal ${resource}"><b>${icon(resource)}${t(`res.${resource}`)}</b>${row(true)}${row(false)}</div>`;
      }
    const study = building.ageResearch ? t('h.advancing', { age: `$age.${building.ageResearch.targetAge}` }) : building.research ? t(`t.${building.research.id}`) : '';
    const queue = building.queue.length
      ? `<div class="queue">${building.queue.map((item, i) => `<button data-a="unqueue:${i}" aria-label="${t('h.cancel')}">${this.picture(item.unit)}${i === 0 ? '<i class="bar"><i data-progress></i></i>' : ''}</button>`).join('')}</div>`
      : '';
    const busy = `${study ? `<div class="study">${icon('tech')}<span>${study}</span><i class="bar"><i data-study></i></i></div>` : ''}`;
    const tools = [
      def.trains.length ? this.tool('rally', 'rally', 'h.rally', this.game.mode === 'rally') : '',
      building.garrison.length ? this.tool('release', 'garrison', 'h.release') : '',
      demolish,
    ].join('');
    return `${head}${queue}${busy ? `<div class="busy">${busy}</div>` : ''}${cards ? `<div class="cards">${cards}</div>` : `<p class="about">${t(`bd.${kind}`)}</p>`}${tools ? `<div class="tools">${tools}</div>` : ''}`;
  }

  private inspectPanel(): string {
    const { inspected, world } = this.game;
    if (!inspected) return '';
    if (inspected.type === 'site') {
      const site = world.sites[inspected.id];
      if (!site) return '';
      return `${this.header(icon(site.kind, 'big'), t(`site.${site.kind}`), t(site.holder === 0 ? 'site.ours' : site.holder > 0 ? 'site.theirs' : 'site.free'))}<p class="about">${t(`sited.${site.kind}`)}</p>`;
    }
    if (inspected.type === 'node') {
      const node = world.nodes.get(inspected.id);
      if (!node || node.depleted) return '';
      return this.header(icon(node.resource, 'big'), t(`res.${node.resource}`), t('h.stock', { n: Math.ceil(node.amount) }));
    }
    const thing = inspected.type === 'unit' ? world.getUnit(inspected.id) : world.getBuilding(inspected.id);
    if (!thing || thing.hp <= 0 || (inspected.type === 'unit' && !world.isTileVisible(thing.x, thing.z))) return '';
    const name = inspected.type === 'unit' ? world.unitLabel(thing.kind as UnitKind, thing.owner) : world.buildingLabel(thing.kind as BuildingKind, thing.owner);
    return this.header(this.picture(thing.kind, thing.owner), t(name), t(world.sideLabel(thing.owner))) + `<p class="about">${t(inspected.type === 'unit' ? `ud.${thing.kind}` : world.buildingAbout(thing.kind as BuildingKind, thing.owner))}</p>`;
  }

  // ───────────────────────── fingers ─────────────────────────

  private press = (event: PointerEvent): void => {
    this.hideTip();
    this.held = false;
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-hold],[data-tip]');
    if (!target) return;
    window.clearTimeout(this.tipTimer);
    this.tipTimer = window.setTimeout(() => {
      this.held = true;
      if (target.dataset.hold) {
        const [, slot] = target.dataset.hold.split(':');
        this.game.assignGroup(Number(slot));
      } else this.showTip(target);
    }, 420);
  };

  private showTip(target: HTMLElement | null): void {
    const { tip } = this.parts;
    if (!target) return this.hideTip();
    const key = target.dataset.tip!;
    const need = key.startsWith('age.') ? this.game.world.getAgeRequirements(0) : null;
    const text = t(key, need ? { n: need.target === 2 ? 2 : 4, food: need.food, gold: need.gold } : {});
    tip!.innerHTML = `<b>${target.getAttribute('aria-label')}</b>${text ? `<span>${text}</span>` : ''}`;
    tip!.hidden = false;
    const box = target.getBoundingClientRect();
    const width = tip!.offsetWidth;
    tip!.style.left = `${Math.max(8, Math.min(window.innerWidth - width - 8, box.left + box.width / 2 - width / 2))}px`;
    tip!.style.top = `${Math.max(8, box.top - tip!.offsetHeight - 8)}px`;
  }

  private hideTip(): void {
    window.clearTimeout(this.tipTimer);
    this.parts.tip!.hidden = true;
  }

  private click = (event: MouseEvent): void => {
    const button = (event.target as HTMLElement).closest<HTMLElement>('[data-a]');
    // A long press has already done its work.
    if (!button || this.held) {
      this.held = false;
      return;
    }
    const [action, what] = button.dataset.a!.split(':') as [string, string];
    const { game } = this;
    switch (action) {
      case 'speed': return game.cycleSpeed();
      case 'menu': return game.togglePause();
      case 'unfreeze': return game.cycleSpeed();
      case 'idle': return game.cycleIdleVillager();
      case 'army': return game.selectAllMilitary();
      case 'home': return game.focusOnTownCenter();
      case 'box': return game.setMode('box');
      case 'power': return game.callPower();
      case 'site': return game.showSite(Number(what));
      case 'group': return game.recallGroup(Number(what));
      case 'goals':
        this.goalsOpen = !this.goalsOpen;
        return this.drawGoals();
      case 'deselect': return game.clearSelection();
      case 'only': return game.keepOnly(what as UnitKind);
      case 'tab':
        this.tab = what as 'village' | 'war';
        break;
      case 'build': return game.startPlacement(what as BuildingKind);
      case 'train': return game.train(what as UnitKind);
      case 'tech': return game.research(what as TechId);
      case 'age': return game.advanceAge();
      case 'unqueue': return game.cancelQueue(Number(what));
      case 'buy':
      case 'sell': return game.trade(what as 'food' | 'wood' | 'stone', action === 'buy');
      case 'attackMove': return game.toggleAttackMove();
      case 'garrison': return game.setMode('garrison');
      case 'rally': return game.setMode('rally');
      case 'stop': return game.stopSelected();
      case 'stance': {
        const now = game.selectedUnits().find((u) => u.kind !== 'villager')?.stance ?? 'aggressive';
        return game.setStance(STANCES[(STANCES.indexOf(now) + 1) % STANCES.length] as Stance);
      }
      case 'release': return game.release();
      case 'demolish':
        if (performance.now() < this.sureUntil) {
          this.sureUntil = 0;
          return game.demolish();
        }
        this.sureUntil = performance.now() + 3000;
        break;
      case 'cancel': return game.cancelPlacement();
      case 'place': return game.confirmPlacement();
    }
    this.clock = REFRESH;
  };

  // ───────────────────────── messages ─────────────────────────

  toast(key: string, tone: 'info' | 'warn' | 'good', args: Record<string, string | number> = {}, at?: Vec2): void {
    const now = performance.now();
    const text = hasKey(key) ? t(key, args) : key;
    if (this.lastToast.key === text && now - this.lastToast.at < 2500) return;
    this.lastToast = { key: text, at: now };
    const { toasts } = this.parts;
    const item = document.createElement(at ? 'button' : 'div');
    item.className = `toast ${tone}`;
    item.textContent = text;
    if (at) item.addEventListener('click', () => this.game.cameraRig.focusTile(at.x, at.z));
    toasts!.append(item);
    while (toasts!.children.length > 3) toasts!.firstElementChild!.remove();
    window.setTimeout(() => item.classList.add('gone'), 3000);
    window.setTimeout(() => item.remove(), 3500);
  }

  flash(): void {
    this.root.classList.remove('alarm');
    void this.root.offsetWidth;
    this.root.classList.add('alarm');
  }

  floatText(text: string, x: number, y: number, kind: FloatingKind, resource?: ResourceType): void {
    // Blows are told by the clips, the sounds and the bars: numbers only for what is earned.
    if (kind === 'damage') return;
    let item = this.floats.find((el) => !el.isConnected);
    if (!item) {
      if (this.floats.length >= 12) return;
      item = document.createElement('div');
      this.floats.push(item);
      item.addEventListener('animationend', () => item!.remove());
    }
    item.className = `float ${resource ?? kind}`;
    item.innerHTML = `${resource ? icon(resource) : ''}${text}`;
    item.style.left = `${x}px`;
    item.style.top = `${y}px`;
    this.layer.append(item);
  }
}
