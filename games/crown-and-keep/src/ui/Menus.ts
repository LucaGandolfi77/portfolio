import { ALL_SCENARIOS, CAMPAIGN, MISSIONS, TALES, TUTORIAL, type Tale, taleOf } from '../campaign/scenarios';
import { objectiveText } from '../campaign/ScenarioRunner';
import type { Scenario } from '../campaign/types';
import { LORE, type Trust } from '../core/civText';
import { CHAPTERS } from '../core/recipeText';
import { CIVS, CIV_GROUPS, CIV_IDS, type CivChoice, type CivId } from '../core/civs';
import { type CampaignLevel, atLevel, mostStars } from '../campaign/level';
import { CHEATS, DEEDS, type CheatId, type DeedId } from '../core/cheats';
import { AI_PROFILES, type AIDifficulty, DIFFICULTIES, TEMPERS, type Temper } from '../core/difficulty';
import { FEATS } from '../core/feats';
import { clockText, t } from '../core/i18n';
import { MAP_SIZES, MAP_TYPES, type MapSize } from '../core/map';
import { type MatchSummary, OWNER_COLORS, type Owner } from '../core/types';
import type { SkirmishSetup } from '../core/uiTypes';
import { WEATHERS, parseWeather } from '../core/weather';
import type { Settings } from '../engine/persistence';
import type { Game } from '../engine/Game';
import { packSize } from '../render/gl/folkStore';
import { icon } from './icons';

type Screen = 'title' | 'campaign' | 'brief' | 'skirmish' | 'peoples' | 'feats' | 'almanac' | 'settings' | 'help' | 'pause' | 'cheats' | 'over' | 'story' | 'epilogue';

const stars = (n: number, of = 3) => `<span class="stars" aria-label="${n}/${of}">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}">★</i>`).join('')}</span>`;

/** Title, campaign, options, pause and results: plain pages over the living field. */
export class Menus {
  private readonly root = document.createElement('div');
  private screen: Screen | null = null;
  private readonly trail: Screen[] = [];
  private mission: Scenario = CAMPAIGN[0]!;
  private tale: Tale = 'crown';
  private setup: SkirmishSetup;
  private note = '';
  private confirming = '';
  /** Whose people is being chosen. */
  private side: Owner = 0;

  constructor(
    parent: HTMLElement,
    private readonly game: Game,
  ) {
    this.setup = structuredClone(game.settings.setup);
    this.root.className = 'menus';
    this.root.hidden = true;
    parent.append(this.root);
    this.root.addEventListener('click', this.click);
    this.root.addEventListener('input', this.input);
    window.addEventListener('keydown', (event) => {
      if (event.code === 'Escape' && this.screen && this.trail.length) this.back();
      else if (event.code === 'Escape' && this.screen === 'pause') this.game.resume();
    });
  }

  open(screen: Screen, note = ''): void {
    this.note = note;
    this.confirming = '';
    this.trail.length = 0;
    this.show(screen);
  }

  /** The page of the cheats, over the pause. */
  cheats(): void {
    this.go('cheats');
  }

  /** The models of a people are being fetched. */
  wait(): void {
    const button = this.root.querySelector<HTMLButtonElement>('.sheet footer .main, .title .main');
    if (!button) return;
    button.disabled = true;
    button.textContent = t('m.loading');
  }

  /** The models could not be fetched: say so instead of starting with the wrong ones. */
  sorry(civs: readonly CivId[]): void {
    this.again();
    const foot = this.root.querySelector('.sheet footer') ?? this.root.querySelector('.sheet nav');
    foot?.insertAdjacentHTML('afterbegin', `<p class="note" role="alert">${t('m.needsNet', { side: `$civ.${civs[0]}` })}</p>`);
  }

  /** Where the models of the chosen people are. */
  private chosen(side: Owner): CivChoice {
    return (side ? this.setup.rivals[side - 1]?.civ : this.setup.civ) ?? 'crown';
  }

  private banner(side: Owner, action: string, label: string): string {
    return `<button data-m="${action}" class="side" style="--side:${OWNER_COLORS[side]}">${this.face(this.chosen(side))}<span><small>${label}</small><b>${this.peopleName(this.chosen(side))}</b></span>${icon('chevron')}</button>`;
  }

  private models(id: CivId): string {
    const { game } = this;
    const [key, look] = game.dressed(id) ? (['ready', 'check'] as const) : game.arriving.has(id) ? (['coming', 'clock'] as const) : game.missing.has(id) ? (['away', 'lock'] as const) : (['asleep', 'clock'] as const);
    return `<p class="models ${key}">${icon(look)}${t(`m.models.${key}`, { size: Math.max(1, Math.round(packSize(id) / 1000)) })}</p>`;
  }

  private summon(id: CivChoice): void {
    if (id === 'random' || this.game.dressed(id)) return;
    void this.game.summon([id]).then(() => {
      if (this.screen === 'peoples') this.again();
    });
  }

  private face(id: CivChoice): string {
    return id === 'random' ? '<i class="face lot">?</i>' : `<i class="face" style="--n:${CIV_IDS.indexOf(id)}"></i>`;
  }

  private peopleName(id: CivChoice): string {
    return id === 'random' ? t('m.random') : t(`civ.${id}`);
  }

  close(): void {
    this.screen = null;
    this.root.hidden = true;
    this.root.replaceChildren();
  }

  private go(screen: Screen): void {
    if (this.screen) this.trail.push(this.screen);
    this.show(screen);
  }

  private back(): void {
    this.show(this.trail.pop() ?? (this.game.state === 'menu' ? 'title' : this.game.state === 'matchover' ? 'over' : 'pause'));
  }

  private show(screen: Screen): void {
    this.screen = screen;
    this.root.hidden = false;
    this.root.dataset.screen = screen;
    const scroll = this.root.querySelector('.scroll')?.scrollTop ?? 0;
    this.root.innerHTML = this.page(screen);
    const same = this.root.querySelector<HTMLElement>('.scroll');
    if (same && this.repaint) same.scrollTop = scroll;
    this.root.classList.toggle('still', this.repaint);
    this.repaint = false;
    if (screen === 'over') this.drawCharts();
    this.root.querySelector<HTMLElement>('h1,h2')?.setAttribute('tabindex', '-1');
  }

  private repaint = false;
  private again(): void {
    this.repaint = true;
    if (this.screen) this.show(this.screen);
  }

  private frame(title: string, body: string, foot = '', wide = true): string {
    return `<section class="sheet${wide ? ' wide' : ''}"><header><button class="round" data-m="back" aria-label="${t('m.back')}">${icon('chevron', 'left')}</button><h2>${title}</h2></header><div class="scroll">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</section>`;
  }

  private button(action: string, text: string, style = ''): string {
    return `<button class="btn ${style}" data-m="${action}">${text}</button>`;
  }

  private choice(name: string, options: Array<[value: string, label: string]>, current: string): string {
    return `<div class="seg" role="group">${options.map(([value, label]) => `<button data-m="${name}:${value}" aria-pressed="${value === current}" class="${value === current ? 'on' : ''}">${label}</button>`).join('')}</div>`;
  }

  /** The ladder of levels, numbered from the easiest; `written` adds the one a mission was made for. */
  private rungs(name: string, current: CampaignLevel, written = false): string {
    const rung = (id: CampaignLevel, n: string) => `<button data-m="${name}:${id}" aria-pressed="${id === current}" class="${id === current ? 'on' : ''}${id === 'story' ? ' own' : ''}"><em>${n}</em>${t(`m.${id === 'story' ? 'written' : id}`)}</button>`;
    return `<div class="rungs" role="group" aria-label="${t('m.level')}">${written ? rung('story', icon('book')) : ''}${DIFFICULTIES.map((id, i) => rung(id, String(i + 1))).join('')}</div><p class="about">${this.levelNote(current)}</p>`;
  }

  private levelNote(level: CampaignLevel): string {
    if (level === 'story') return t('m.writtend');
    const { edge = 1 } = AI_PROFILES[level];
    return `${t(`m.${level}d`)} ${edge > 1 ? `<b class="unfair">${t('m.unfair', { n: Math.round(edge * 100 - 100) })}</b>` : t('m.fairPlay')}`;
  }

  /** Folded into one line until somebody wants to change it. */
  private campaignLevel(mission?: Scenario): string {
    const level = this.game.settings.campaignLevel;
    const own = mission ? ` (${t(`m.${mission.difficulty}`)})` : '';
    const poorer = mission && level !== 'story' && mostStars(mission, level) < 3;
    return `<details class="level"><summary>${t('m.level')}: <b>${level === 'story' ? t('m.written') + own : t(`m.${level}`)}</b></summary>${this.rungs('level', level, true)}<p class="about">${t('m.levelStars')}</p></details>${poorer ? `<p class="about">${t('m.twoStars', { level: `$m.${mission.difficulty}` })}</p>` : ''}`;
  }

  private unlocked(tale: Tale, index: number): boolean {
    return index === 0 || this.game.settings.allMissions || !!this.game.progress[MISSIONS[tale][index - 1]!.id];
  }

  private lore(id: string, trust: Trust): string {
    return `<span class="trust ${trust}">${t(`trust.${trust}`)}</span> ${t(`lore.${id}`)}`;
  }

  private versus(m: Scenario): string {
    return m.civs ? `<div class="versus told">${m.civs.map((id, side) => `<div class="${side ? 'rival' : 'civ'}">${this.face(id)}<span><small>${t(side ? 'm.theirs' : 'm.mine')}</small><b>${t(`civ.${id}`)}</b></span></div>`).join('')}</div>` : '';
  }

  private page(screen: Screen): string {
    const { game } = this;
    switch (screen) {
      case 'title': {
        const { saveInfo } = game;
        const where = saveInfo ? (saveInfo.scenarioId ? t(`s.${saveInfo.scenarioId}`) : t('m.skirmish')) : '';
        const missions = TALES.flatMap((tale) => MISSIONS[tale]);
        const won = missions.filter((m) => game.progress[m.id]).length;
        const phone = matchMedia('(pointer: coarse)').matches;
        const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone;
        return `<section class="title"><div class="brand"><h1>Crown <i>&amp;</i> Keep</h1><p>${t('m.sub')}</p>${this.note ? `<p class="note">${this.note}</p>` : ''}</div>
          <nav>
            ${saveInfo ? `<button class="btn main" data-m="continue">${t('m.continue')}<small>${where} · ${clockText(saveInfo.time)}${saveInfo.cheated ? ` · ${t('c.title')}` : ''}</small></button>` : ''}
            <button class="btn ${saveInfo ? '' : 'main'}" data-m="go:campaign">${t('m.campaign')}<small>${won}/${missions.length}</small></button>
            <button class="btn" data-m="go:skirmish">${t('m.skirmish')}</button>
            <button class="btn ${game.feats.has('lesson') || won ? '' : 'glow'}" data-m="lesson">${t('m.tutorial')}</button>
            <div class="row"><button class="btn small" data-m="go:feats">${icon('star')}${t('m.feats')}</button><button class="btn small" data-m="go:almanac">${icon('info')}${t('m.almanac')}</button><button class="btn small" data-m="go:help">${icon('book')}${t('m.help')}</button><button class="btn small" data-m="go:settings">${icon('settings')}${t('m.settings')}</button></div>
          </nav>
          <p class="foot">v${__APP_VERSION__}${phone && !standalone ? ` · ${t('m.install')}` : ''}</p></section>`;
      }
      case 'campaign': {
        const { tale } = this;
        const missions = MISSIONS[tale];
        return this.frame(
          t('m.campaign'),
          `${this.choice('tale', TALES.map((id) => [id, `${t(`m.tale.${id}`)} ${MISSIONS[id].filter((m) => game.progress[m.id]).length}/${MISSIONS[id].length}`]), tale)}<p class="about tale">${t(`m.taled.${tale}`)}</p>${this.campaignLevel()}<ol class="missions">${missions.map((m, i) => {
            const record = game.progress[m.id];
            const open = this.unlocked(tale, i);
            return `<li><button data-m="mission:${m.id}" class="${open ? '' : 'locked'}${record ? ' won' : ''}"><em>${open ? i + 1 : icon('lock')}</em><span><b>${t(`s.${m.id}`)}</b><small>${t(`map.${m.map}`)} · ${record ? `${t('m.best', { time: clockText(record.bestTime) })} · ${t(`m.${record.level ?? m.difficulty}`)}` : t(`m.${atLevel(m, game.settings.campaignLevel).difficulty}`)}</small></span>${m.civs ? this.face(m.civs[0]) : ''}${open ? stars(record?.stars ?? 0) : ''}</button></li>`;
          }).join('')}</ol>${game.progress[missions.at(-1)!.id] ? this.button('go:epilogue', t('m.epilogue')) : ''}`,
        );
      }
      case 'brief': {
        const m = atLevel(this.mission, game.settings.campaignLevel);
        const limits = [m.timeLimit ? t('m.limit', { time: clockText(m.timeLimit) }) : '', m.keepVillagers ? t('o.keep', { n: m.keepVillagers }) : ''].filter(Boolean);
        return this.frame(
          t(`s.${m.id}`),
          `${this.versus(m)}<div class="story"><p>${t(`s.${m.id}.1`)}</p><p>${t(`s.${m.id}.2`)}</p></div><div class="aims"><h3>${t('m.objectives')}</h3><ul>${m.objectives.map((o) => `<li class="${o.optional ? 'extra' : ''}">${icon(o.optional ? 'star' : 'target')}${objectiveText(o, m.civs?.[0])}${o.optional ? ` <small>${t('h.optional')}</small>` : ''}</li>`).join('')}${limits.map((l) => `<li class="limit">${icon('clock')}${l}</li>`).join('')}</ul></div>${m.tutorial ? '' : `<div class="whole">${this.campaignLevel(this.mission)}</div>`}`,
          this.button('start', t('m.begin'), 'main'),
        );
      }
      case 'skirmish': {
        const { map, difficulty, wealth, rivals, size } = this.setup;
        const maps = [...MAP_TYPES, 'random'] as const;
        const many = rivals.length > 1;
        return this.frame(
          t('m.skirmish'),
          `<div class="versus sides">${this.banner(0, 'side:0', t('m.mine'))}${rivals
            .map((rival, i) => `<div class="rival">${this.banner((i + 1) as Owner, `side:${i + 1}`, many ? t('m.rivalN', { n: i + 1 }) : t('m.theirs'))}<div>${this.choice(`temper${i}`, TEMPERS.map((temper) => [temper, t(`m.${temper}`)]), rival.temper)}${many ? `<button class="round" data-m="drop:${i}" aria-label="${t('m.dropRival')}">${icon('close')}</button>` : ''}</div></div>`)
            .join('')}${rivals.length < 3 ? `<button class="more" data-m="add">+ ${t('m.addRival')}</button>` : ''}</div>
           ${rivals.some((rival) => rival.temper === 'guardian') ? `<p class="about">${t('m.guardiand')}</p>` : ''}${rivals.every((rival) => rival.temper === 'guardian') ? `<p class="about">${t('m.allGuardians')}</p>` : many ? `<p class="about">${t('m.freeForAll')}</p>` : ''}
           <div class="setup"><div><h3>${t('m.land')}</h3><div class="lands">${maps.map((m) => `<button data-m="map:${m}" aria-pressed="${m === map}" class="${m === map ? 'on' : ''} land-${m}"><b>${m === 'random' ? t('m.random') : t(`map.${m}`)}</b></button>`).join('')}</div>
           <p class="about">${map === 'random' ? '' : t(`mapd.${map}`)}</p>
           <h3>${t('m.size')}</h3>${this.choice('size', MAP_SIZES.filter((n) => !many || n > 64).map((n) => [String(n), t(`m.size${n}`)]), String(size))}<p class="about">${t(`m.size${size}d`)}</p></div><div>
           <h3>${t('m.rival')}</h3>${this.rungs('difficulty', difficulty)}
           <h3>${t('m.wealth')}</h3>${this.choice('wealth', [['0.6', t('m.lean')], ['1', t('m.usual')], ['2', t('m.rich')]], String(wealth))}
           <h3>${t('m.weather')}</h3><div class="skies">${this.choice('weather', (['random', ...WEATHERS] as const).map((w) => [w, t(`w.${w}`)]), this.setup.weather ?? 'random')}</div></div></div>`,
          this.button('skirmish', t('m.begin'), 'main'),
        );
      }
      case 'peoples': {
        const chosen = this.chosen(this.side);
        const tile = (id: CivChoice) => `<button data-m="people:${id}" aria-pressed="${id === chosen}" class="${id === chosen ? 'on' : ''}">${this.face(id)}<span>${id === 'random' ? t('m.random') : t(`civ.${id}.short`)}</span></button>`;
        const card = chosen === 'random'
          ? `<h3>${t('m.random')}</h3><p>${t('m.lot')}</p>`
          : `<h3>${t(`civ.${chosen}`)}</h3><p class="about">${t(`civ.${chosen}.about`)}</p><dl><dt class="gift">${t('m.gift')}</dt><dd>${t(`civ.${chosen}.gift`)}</dd><dt class="flaw">${t('m.flaw')}</dt><dd>${t(`civ.${chosen}.flaw`)}</dd><dt class="wonder">${t('m.power')}: ${t(`pow.${chosen}`)}</dt><dd>${t(`powd.${chosen}`)}</dd><dt class="wonder">${t(`mon.${chosen}`)}</dt><dd>${t(`mond.${chosen}`)}</dd></dl><p class="about">${t('m.craft')} ${stars(CIVS[chosen].craft)}</p>${this.models(chosen)}<details class="lore"><summary>${t('m.known')}</summary><p>${this.lore(chosen, LORE[chosen][0])}</p></details>`;
        return this.frame(
          t(this.side ? 'm.theirs' : 'm.mine'),
          `<div class="peoples"><div class="tribes">${CIV_GROUPS.map((group) => `<h3>${t(`m.g.${group}`)}</h3><div>${CIV_IDS.filter((id) => CIVS[id].group === group).map(tile).join('')}${group === 'silly' ? tile('random') : ''}</div>`).join('')}</div><article aria-live="polite">${card}</article></div>`,
          this.button('back', t('m.choose'), 'main'),
        );
      }
      case 'feats':
        return this.frame(`${t('m.feats')} ${game.feats.count}/${FEATS.length}`, `<ul class="feats">${FEATS.map((id) => `<li class="${game.feats.has(id) ? 'on' : ''}">${icon(game.feats.has(id) ? 'star' : 'lock')}<span><b>${t(`f.${id}`)}</b><small>${t(`fd.${id}`)}</small></span></li>`).join('')}</ul>`);
      case 'almanac':
        return this.frame(
          t('m.almanac'),
          `<p class="about">${t('m.almanacd')}</p><ul class="almanac">${CIV_IDS.map((id) => `<li>${this.face(id)}<div><b>${t(`civ.${id}`)}</b><p>${this.lore(id, LORE[id][0])}</p></div></li>`).join('')}</ul>
           <h3>${t('m.chapters')}</h3><ul class="almanac">${MISSIONS.recipe.map((m) => `<li>${this.face(m.civs![0])}<div><b>${t(`s.${m.id}`)}</b><p>${game.progress[m.id] ? this.lore(m.id, CHAPTERS[m.id]!.lore[0]) : `<small>${t('m.chapterLocked')}</small>`}</p></div></li>`).join('')}</ul>`,
        );
      case 'help': {
        const mouse = matchMedia('(pointer: fine)').matches;
        return this.frame(t('m.help'), `<div class="guide">${['touch', 'economy', 'war', 'powers', 'peoples', 'win', 'cheats', ...(mouse ? ['keys'] : [])].map((k) => `<article><h3>${t(`help.${k}.h`)}</h3><p>${t(`help.${k}`)}</p></article>`).join('')}</div>`);
      }
      case 'settings': {
        const s = game.settings;
        const yes = (name: string, on: boolean) => this.choice(name, [['1', t('m.on')], ['0', t('m.off')]], on ? '1' : '0');
        const slider = (name: string, value: number, label: string) => `<input type="range" min="0" max="1" step="0.05" value="${value}" data-slider="${name}" aria-label="${label}">`;
        const rows: Array<[string, string]> = [
          [t('m.language'), this.choice('language', [['it', 'Italiano'], ['en', 'English']], s.language)],
          [t('m.graphics'), this.choice('quality', (['auto', 'low', 'medium', 'high'] as const).map((q) => [q, t(`m.${q}`)]), s.quality)],
          [t('m.sound'), slider('sound', s.sound, t('m.sound'))],
          [t('m.music'), slider('music', s.music, t('m.music'))],
          ...('vibrate' in navigator ? [[t('m.haptics'), yes('haptics', s.haptics)] as [string, string]] : []),
          [t('m.left'), yes('leftHanded', s.leftHanded)],
          [t('m.bars'), yes('allBars', s.allBars)],
          [t('c.title'), yes('cheats', s.cheats)],
          ...(s.cheats ? [[t('c.missions'), yes('allMissions', s.allMissions)] as [string, string]] : []),
        ];
        return this.frame(t('m.settings'), `<div class="options">${rows.map(([label, control]) => `<div><span>${label}</span>${control}</div>`).join('')}</div>${s.cheats ? `<p class="about">${t('c.where')}</p>` : ''}`);
      }
      case 'pause': {
        const m = game.scenario?.scenario;
        const sure = (id: string, label: string) => (this.confirming === id ? t('m.tapAgain') : label);
        const goals = game.scenarioStatus?.objectives ?? [];
        return `<section class="sheet pause"><h2>${t('m.paused')}</h2><p class="about">${m ? `${t(`s.${m.id}`)}${m.tutorial ? '' : ` · ${t(`m.${game.world.difficulty}`)}`}` : `${game.world.sides.map((o) => `<b style="color:${OWNER_COLORS[o]}">${t(game.world.sideLabel(o))}</b>${game.world.fallen.has(o) ? ` (${t('m.out')})` : ''}`).join(' – ')} · ${t(`map.${game.world.map.type}`)} · ${t(`m.${game.world.difficulty}`)}`} · ${clockText(game.world.time)}</p>
          ${goals.length ? `<ul class="aims scroll">${goals.map((o) => `<li class="${o.done ? 'done' : ''}">${icon(o.done ? 'check' : o.optional ? 'star' : 'target')}${o.text}${o.showCount ? ` <b>${o.current}/${o.target}</b>` : ''}</li>`).join('')}</ul>` : ''}
          <nav>${this.button('resume', t('m.resume'), 'main')}${this.button('freeze', t('m.orders'))}
          <div class="row">${this.button('go:settings', t('m.settings'), 'small')}${this.button('go:help', t('m.help'), 'small')}${game.settings.cheats ? this.button('go:cheats', `${icon('dice')}${t('c.title')}`, 'small') : ''}</div>
          <div class="row">${this.button('restart', sure('restart', t('m.restart')), 'small')}${m ? '' : this.button('surrender', sure('surrender', t('m.surrender')), 'small')}${this.button('menu', t('m.toMenu'), 'small')}</div></nav></section>`;
      }
      case 'cheats': {
        const { cheated, cheats, powerAt } = game.world;
        const sure = (id: string, label: string) => (this.confirming === id ? t('c.sure') : label);
        return this.frame(
          t('c.title'),
          `<p class="note mark ${cheated ? 'on' : ''}" role="status">${icon('dice')}${t(cheated ? 'c.marked' : 'c.warning')}</p>
           <div class="deeds">${DEEDS.map((id) => this.button(`deed:${id}`, sure(`deed:${id}`, t(`c.${id}`)), 'small')).join('')}</div>
           <ul class="cheats">${CHEATS.filter((id) => id !== 'power' || powerAt).map((id) => `<li><button role="switch" aria-checked="${cheats.has(id)}" data-m="cheat:${id}" class="${cheats.has(id) ? 'on' : ''}"><span><b>${t(`c.${id}`)}</b><small>${sure(`cheat:${id}`, t(`c.${id}.d`))}</small></span><i></i></button></li>`).join('')}</ul>`,
          this.button('resume', t('m.resume'), 'main'),
          false,
        );
      }
      case 'over':
        return this.results();
      case 'epilogue':
      case 'story':
        return `<section class="sheet tale"><h2>${t(`m.tale.${this.tale}`)}</h2><div class="scroll story">${[1, 2, 3].map((n) => `<p>${t(`s.${this.tale === 'crown' ? '' : `${this.tale}.`}epilogue.${n}`)}</p>`).join('')}</div><footer>${this.button(screen === 'story' ? 'results' : 'back', t('m.back'), 'main')}</footer></section>`;
    }
  }

  private results(): string {
    const result = this.game.result!;
    const { summary, won, scenario } = result;
    const tale = taleOf(scenario?.id);
    const after = won ? this.game.nextMission() : null;
    const next = after && tale && this.unlocked(tale, MISSIONS[tale].indexOf(after)) ? after : null;
    if (tale) this.tale = tale;
    const last = won && !!tale && !after && !result.cheated;
    const note = scenario && won ? CHAPTERS[scenario.id] : undefined;
    const reason = summary.reason === 'conquest' && !won ? 'lostConquest' : summary.reason;
    const row = (label: string, value: (o: Owner) => number | string) => `<tr><th>${label}</th>${summary.sides.map((o) => `<td style="color:${OWNER_COLORS[o]}">${value(o)}</td>`).join('')}</tr>`;
    const total = (o: Owner) => Math.round(Object.values(summary.stats[o].gathered).reduce((a, b) => a + b, 0));
    return `<section class="sheet wide over ${won ? 'won' : 'lost'}"><header><div><h2>${t(won ? 'm.victory' : 'm.defeat')}</h2><p>${t(`m.r.${reason}`)} · ${clockText(summary.duration)}</p></div>${won && scenario && !scenario.tutorial && !result.cheated ? stars(result.stars) : ''}</header>
      <div class="scroll">${result.cheated ? `<p class="note mark on">${icon('dice')}${t('c.result')}</p>` : ''}${scenario && won ? `<p class="story">${t(`s.${scenario.id}.end`)}</p>` : ''}${note ? `<p class="lore">${this.lore(scenario!.id, note.lore[0])}</p>` : ''}
      ${result.feats.map((id) => `<p class="feat">${icon('star')}<b>${t(`f.${id}`)}</b> ${t(`fd.${id}`)}</p>`).join('')}
      <div class="numbers"><table><thead><tr><th></th>${summary.sides.map((o) => `<td style="color:${OWNER_COLORS[o]}">${summary.sides.length > 2 ? `${this.face(this.game.world.civs[o])}<span class="sr">${t(this.game.world.sideLabel(o))}</span>` : t(this.game.world.sideLabel(o))}</td>`).join('')}</tr></thead><tbody>
      ${row(t('m.score'), (o) => summary.stats[o].score)}${row(t('m.gathered'), total)}${row(t('m.trained'), (o) => summary.stats[o].unitsTrained)}${row(t('m.killed'), (o) => summary.stats[o].unitsKilled)}${row(t('m.lost'), (o) => summary.stats[o].unitsLost)}${row(t('m.built'), (o) => summary.stats[o].buildingsBuilt)}</tbody></table>
      <div class="charts"><figure><figcaption>${t('m.chartArmy')}</figcaption><canvas data-chart="0"></canvas></figure><figure><figcaption>${t('m.chartWealth')}</figcaption><canvas data-chart="2"></canvas></figure></div></div></div>
      <footer>${last ? this.button('story', t('m.epilogue'), 'main') : next ? this.button(`mission:${next.id}`, t('m.next'), 'main') : this.button('restart!', t('m.again'), 'main')}${next || last ? this.button('restart!', t('m.again')) : ''}${this.button('menu', t('m.toMenu'))}</footer></section>`;
  }

  private drawCharts(): void {
    const summary: MatchSummary = this.game.result!.summary;
    for (const canvas of this.root.querySelectorAll<HTMLCanvasElement>('canvas[data-chart]')) {
      const column = Number(canvas.dataset.chart) as 0 | 2;
      const ratio = Math.min(3, window.devicePixelRatio || 1);
      const width = canvas.clientWidth || 240;
      const height = canvas.clientHeight || 90;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      const ctx = canvas.getContext('2d')!;
      ctx.scale(ratio, ratio);
      const lines = summary.sides.map((owner) => summary.stats[owner].history.map((entry) => entry[column]));
      const top = Math.max(1, ...lines.flat());
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(240,230,205,.65)';
      ctx.fillText(String(Math.round(top)), 2, 11);
      ctx.textAlign = 'right';
      ctx.fillText(clockText(summary.duration), width - 2, height - 2);
      ctx.strokeStyle = 'rgba(240,230,205,.2)';
      ctx.beginPath();
      ctx.moveTo(0, height - 14.5);
      ctx.lineTo(width, height - 14.5);
      ctx.stroke();
      lines.forEach((line, owner) => {
        ctx.strokeStyle = OWNER_COLORS[owner as Owner];
        ctx.lineWidth = 2;
        ctx.setLineDash([[], [5, 3], [2, 3], [9, 3, 2, 3]][owner]!);
        ctx.beginPath();
        line.forEach((value, i) => ctx.lineTo((i / Math.max(1, line.length - 1)) * (width - 2) + 1, height - 15 - (value / top) * (height - 32)));
        ctx.stroke();
      });
    }
  }

  private input = (event: Event): void => {
    const slider = event.target as HTMLInputElement;
    if (slider.dataset.slider) this.game.change({ [slider.dataset.slider]: Number(slider.value) } as Partial<Settings>);
  };

  private click = (event: MouseEvent): void => {
    const button = (event.target as HTMLElement).closest<HTMLElement>('[data-m]');
    if (!button) return;
    const { game } = this;
    const [action, value = ''] = button.dataset.m!.split(':') as [string, string?];
    game.audio.play('click', { volume: 0.4 });
    const twice = (id: string) => {
      if (this.confirming === id) return true;
      this.confirming = id;
      this.again();
      return false;
    };
    switch (action) {
      case 'back': return this.back();
      case 'go': return this.go(value as Screen);
      case 'continue': return game.continueGame();
      case 'lesson':
        this.mission = TUTORIAL;
        return this.go('brief');
      case 'mission': {
        const mission = ALL_SCENARIOS.find((m) => m.id === value)!;
        const tale = taleOf(value)!;
        if (!this.unlocked(tale, MISSIONS[tale].indexOf(mission))) {
          button.classList.add('shake');
          button.querySelector('small')!.textContent = t('m.locked');
          return;
        }
        this.mission = mission;
        this.tale = tale;
        if (mission.civs) void game.summon(mission.civs);
        if (this.screen === 'over') {
          this.trail.length = 0;
          return this.show('brief');
        }
        return this.go('brief');
      }
      case 'tale':
        this.tale = value as Tale;
        return this.again();
      case 'start': return game.startMission(this.mission.id);
      case 'skirmish': return game.startSkirmish(structuredClone(this.setup));
      case 'map':
        this.setup.map = value as SkirmishSetup['map'];
        return this.again();
      case 'side':
        this.side = Number(value) as Owner;
        this.summon(this.chosen(this.side));
        return this.go('peoples');
      case 'people':
        if (this.side) this.setup.rivals[this.side - 1]!.civ = value as CivChoice;
        else this.setup.civ = value as CivChoice;
        this.summon(value as CivChoice);
        return this.again();
      case 'temper0':
      case 'temper1':
      case 'temper2':
        this.setup.rivals[Number(action.at(-1))]!.temper = value as Temper;
        return this.again();
      case 'add':
        this.setup.rivals.push({ civ: 'random', temper: 'warlike' });
        // Three or four need room.
        if (this.setup.size === 64) this.setup.size = 96;
        return this.again();
      case 'drop':
        this.setup.rivals.splice(Number(value), 1);
        return this.again();
      case 'size':
        this.setup.size = Number(value) as MapSize;
        return this.again();
      case 'difficulty':
        this.setup.difficulty = value as AIDifficulty;
        return this.again();
      case 'level':
        game.change({ campaignLevel: value as CampaignLevel });
        return this.again();
      case 'cheat':
        // The first of a match asks twice: there is no way back.
        if (!game.world.cheated && !twice(`cheat:${value}`)) return;
        game.setCheat(value as CheatId, !game.world.cheats.has(value as CheatId));
        this.confirming = '';
        return this.again();
      case 'deed':
        if ((!game.world.cheated || value === 'win') && !twice(`deed:${value}`)) return;
        this.confirming = '';
        if (!game.doDeed(value as DeedId)) button.classList.add('shake');
        else if (value !== 'win') this.again();
        return;
      case 'weather':
        this.setup.weather = parseWeather(value);
        return this.again();
      case 'wealth':
        this.setup.wealth = Number(value);
        return this.again();
      case 'language':
      case 'quality':
        game.change({ [action]: value } as Partial<Settings>);
        return this.again();
      case 'cheats':
        game.change({ cheats: value === '1', allMissions: false });
        return this.again();
      case 'allMissions':
      case 'haptics':
      case 'leftHanded':
      case 'allBars':
        game.change({ [action]: value === '1' });
        return this.again();
      case 'resume': return game.resume();
      case 'freeze': return game.resume(0);
      case 'restart': return twice('restart') ? game.restart() : undefined;
      case 'restart!': return game.restart();
      case 'surrender': return twice('surrender') ? game.surrender() : undefined;
      case 'menu': return void game.toMenu();
      case 'story': return this.show('story');
      case 'results': return this.show('over');
    }
  };
}
