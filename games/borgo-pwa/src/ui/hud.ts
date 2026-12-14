import { trackedStory, objectiveText } from '../gameplay/QuestSystem';
import { titleOf } from '../content/catalog';
import { mailGoal } from '../game/mail';
import { ticketGoal, ticketGoals } from '../game/ticket';
import type { Language } from '../data/types';
import { QUESTS } from '../data/quests';
import { FESTIVAL_BRANCHES, FESTIVAL_LANTERNS, FESTIVAL_MUSICIANS } from '../data/festival';
import { festivalGoal } from '../game/objectives';
import { activeQuest, hospitality, questProgress, rankIndex, type GameState } from '../core/GameState';
import { rankName, t } from '../data/strings';
import { drawMinimap } from './map';

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element #${id}`);
  return element as T;
}

export type HudAction = () => void;

export class Hud {
  private root = byId<HTMLDivElement>('hud');
  private rankEl = byId<HTMLSpanElement>('hud-rank');
  private pointsEl = byId<HTMLSpanElement>('hud-points');
  private objective = byId<HTMLDivElement>('hud-objective');
  private objectiveName = byId<HTMLElement>('hud-objective-name');
  private objectiveProgress = byId<HTMLSpanElement>('hud-objective-progress');
  private objectiveDistance = byId<HTMLSpanElement>('hud-objective-distance');
  private objectiveLabel = this.objective.querySelector<HTMLElement>('.objective-label');
  private zoneEl = byId<HTMLDivElement>('hud-zone');
  private prompt = byId<HTMLDivElement>('prompt');
  private promptKey = byId<HTMLElement>('prompt-key');
  private promptText = byId<HTMLElement>('prompt-text');
  private toasts = byId<HTMLDivElement>('toasts');
  private compass = byId<HTMLCanvasElement>('compass');
  private minimap = byId<HTMLCanvasElement>('minimap');
  private minimapWrap = byId<HTMLDivElement>('minimap-wrap');
  private travelEl = byId<HTMLDivElement>('travel-status');
  private travelValue = byId<HTMLElement>('travel-value');
  private travelDetail = byId<HTMLElement>('travel-detail');
  private trainEl = byId<HTMLDivElement>('train-status');
  private boostEl = byId<HTMLDivElement>('boost-status');
  private raceEl = byId<HTMLDivElement>('race-status');
  private zoneTimer: number | undefined;
  private zoneName = '';

  constructor(
    private lang: Language,
    onJournal: HudAction,
    onMap: HudAction,
    onPause: HudAction,
    onTimeToggle?: HudAction
  ) {
    byId<HTMLButtonElement>('btn-journal').addEventListener('click', onJournal);
    byId<HTMLButtonElement>('btn-map').addEventListener('click', onMap);
    byId<HTMLButtonElement>('btn-pause').addEventListener('click', onPause);
    if (onTimeToggle) {
      byId<HTMLButtonElement>('btn-time').addEventListener('click', onTimeToggle);
    }
  }

  setLanguage(lang: Language): void {
    this.lang = lang;
    this.refreshObjective(this.lastState);
    this.drawCompass(this.lastHeading);
  }

  setVisible(visible: boolean): void {
    this.root.hidden = !visible;
    if (!visible) {
      this.setPrompt(null);
      this.setTravel(null);
      this.setTrain(null);
      this.setBoost(0);
      this.setRace(null);
      this.zoneEl.classList.remove('visible');
      this.toasts.textContent = '';
    }
  }

  setMinimapVisible(visible: boolean): void {
    this.minimapWrap.hidden = !visible;
  }

  setTravel(value: string | null, detail = ''): void {
    if (!value) {
      this.travelEl.hidden = true;
      return;
    }
    this.travelEl.hidden = false;
    this.travelValue.textContent = value;
    this.travelDetail.textContent = detail;
  }

  setTrain(text: string | null): void {
    if (!text) {
      this.trainEl.hidden = true;
      return;
    }
    this.trainEl.hidden = false;
    this.trainEl.textContent = text;
  }

  setBoost(secondsLeft: number): void {
    if (secondsLeft <= 0.1) {
      this.boostEl.hidden = true;
      return;
    }
    this.boostEl.hidden = false;
    this.boostEl.textContent = `☕ ${t('boostLabel', this.lang)} · ${Math.ceil(secondsLeft)}s`;
  }

  setRace(text: string | null): void {
    if (!text) {
      this.raceEl.hidden = true;
      return;
    }
    this.raceEl.hidden = false;
    this.raceEl.textContent = text;
  }

  setObjectiveDistance(meters: number | null): void {
    if (meters === null || this.objective.hidden) {
      this.objectiveDistance.textContent = '';
      return;
    }
    const rounded = meters < 10 ? Math.max(1, Math.round(meters)) : Math.round(meters / 5) * 5;
    this.objectiveDistance.textContent = `· ${rounded} m`;
  }

  private racing = false;
  setRacing(value: boolean) {
    this.racing = value;
    this.refreshObjective(this.lastState);
  }
  private lastState: GameState | null = null;
  private lastHeading = 0;
  private lastWaypointBearing: number | null = null;

  refresh(state: GameState): void {
    this.lastState = state;
    this.nextMapFrame = 0;
    this.rankEl.textContent = rankName(rankIndex(state), this.lang);
    this.pointsEl.textContent = String(hospitality(state));
    this.refreshObjective(state);
  }

  private festivalObjective(state: GameState): { name: string; progress: string } | null {
    const festival = state.festival;
    const goal = festivalGoal(festival, state.life.task);
    if (goal === 'ready') {
      return { name: t('festivalReadyName', this.lang), progress: '' };
    }
    if (festival.phase === 'active' || festival.phase === 'done') {
      if (goal === 'guest') return { name: t('festivalTaskGuest', this.lang), progress: '' };
      if (goal === 'lanterns') {
        return {
          name: t('festivalTaskLanterns', this.lang),
          progress: `${festival.lanterns.length}/${FESTIVAL_LANTERNS.length}`
        };
      }
      if (goal === 'musicians') {
        return {
          name: t('festivalTaskMusicians', this.lang),
          progress: `${festival.musicians.length}/${FESTIVAL_MUSICIANS.length}`
        };
      }
      if (goal === 'garland') {
        return {
          name: t('festivalTaskGarland', this.lang),
          progress: `${festival.branches.length}/${FESTIVAL_BRANCHES.length}`
        };
      }
      if (goal === 'stage') {
        return { name: t('festivalProcessionReady', this.lang), progress: '' };
      }
      return null;
    }
    if (festival.phase === 'procession') {
      return { name: t('festivalProcession', this.lang), progress: '' };
    }
    return null;
  }

  private refreshObjective(state: GameState | null): void {
    if (!state || this.racing) {
      this.objective.hidden = true;
      return;
    }
    const storyQuest = trackedStory(state);
    if (storyQuest) {
      this.objective.hidden=false;
      this.objectiveName.textContent=objectiveText(state,storyQuest.objective);
      this.objectiveProgress.textContent='';
      if(this.objectiveLabel)this.objectiveLabel.textContent=titleOf(storyQuest.quest,this.lang);
      return;
    }
    const letter = mailGoal(state.life);
    if (letter) {
      this.objective.hidden = false;
      this.objectiveName.textContent = letter.label[this.lang];
      this.objectiveProgress.textContent = '';
      if (this.objectiveLabel) this.objectiveLabel.textContent = this.lang === 'it' ? 'Posta del borgo' : 'Town mail';
      return;
    }
    const story = ticketGoal(state.life);
    if (story) {
      this.objective.hidden = false;
      this.objectiveName.textContent = ticketGoals[story][this.lang];
      this.objectiveProgress.textContent = '';
      if (this.objectiveLabel) this.objectiveLabel.textContent = '18:42';
      return;
    }
    const active = activeQuest(state);
    if (!active) {
      const festival = this.festivalObjective(state);
      if (festival) {
        this.objective.hidden = false;
        this.objectiveName.textContent = festival.name;
        this.objectiveProgress.textContent = festival.progress;
        if (this.objectiveLabel) this.objectiveLabel.textContent = t('objectiveFestival', this.lang);
        return;
      }
    }
    const id = active ?? (state.quests.bell === 'available' ? 'bell' : null);
    if (!id) {
      this.objective.hidden = true;
      return;
    }
    const meta = QUESTS[id];
    const phase = state.quests[id];
    this.objective.hidden = false;
    this.objectiveName.textContent = meta.name[this.lang];
    this.objectiveProgress.textContent =
      id === 'letters' || id === 'flowers' ? questProgress(state, id) : '';
    const label = this.objectiveLabel;
    if (label) {
      label.textContent = t(
        phase === 'objective'
          ? 'objectiveReady'
          : phase === 'available'
            ? 'questAvailable'
            : 'objective',
        this.lang
      );
    }
  }

  setPrompt(text: string | null, key = 'E'): void {
    if (!text) {
      this.prompt.hidden = true;
      return;
    }
    this.prompt.hidden = false;
    this.promptKey.textContent = key;
    this.promptText.textContent = text;
  }

  toast(text: string): void {
    const element = document.createElement('div');
    element.className = 'toast';
    element.textContent = text;
    this.toasts.appendChild(element);
    while (this.toasts.children.length > 3) {
      this.toasts.removeChild(this.toasts.firstElementChild as Element);
    }
    window.setTimeout(() => {
      element.classList.add('toast-out');
      window.setTimeout(() => element.remove(), 450);
    }, 3600);
  }

  setZone(name: string): void {
    if (!name || name === this.zoneName) return;
    this.zoneName = name;
    this.zoneEl.textContent = name;
    this.zoneEl.classList.add('visible');
    if (this.zoneTimer) window.clearTimeout(this.zoneTimer);
    this.zoneTimer = window.setTimeout(() => this.zoneEl.classList.remove('visible'), 4200);
  }

  updateCompass(heading: number, waypointBearing: number | null = null): void {
    this.lastHeading = heading;
    this.lastWaypointBearing = waypointBearing;
    this.drawCompass(heading, waypointBearing);
  }

  private drawCompass(heading: number, waypointBearing: number | null = this.lastWaypointBearing): void {
    const ctx = this.compass.getContext('2d');
    if (!ctx) return;
    const { width, height } = this.compass;
    ctx.clearRect(0, 0, width, height);

    const headingDeg = ((heading * 180) / Math.PI) % 360;
    const center = width / 2;
    const pixelsPerDegree = 1;
    const cardinals = this.lang === 'it' ? ['N', 'E', 'S', 'O'] : ['N', 'E', 'S', 'W'];

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let tick = 0; tick < 24; tick++) {
      const degrees = tick * 15;
      let diff = degrees - headingDeg;
      diff = ((diff + 540) % 360) - 180;
      if (Math.abs(diff) > 98) continue;
      const x = center + diff * pixelsPerDegree;
      const cardinal = degrees % 90 === 0;
      ctx.strokeStyle = cardinal ? 'rgba(43,36,28,0.9)' : 'rgba(43,36,28,0.42)';
      ctx.lineWidth = cardinal ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, height - 3);
      ctx.lineTo(x, height - (cardinal ? 12 : 7));
      ctx.stroke();
      if (cardinal) {
        ctx.fillStyle = 'rgba(43,36,28,0.92)';
        ctx.font = '600 10px Georgia, serif';
        ctx.fillText(cardinals[tick / 6], x, 8);
      }
    }

    /* Golden diamond indicator pointing toward the active objective or race checkpoint. */
    if (waypointBearing !== null) {
      const wpDeg = ((waypointBearing * 180) / Math.PI) % 360;
      let diff = wpDeg - headingDeg;
      diff = ((diff + 540) % 360) - 180;
      const clamped = Math.max(-96, Math.min(96, diff));
      const wx = center + clamped * pixelsPerDegree;
      ctx.save();
      ctx.translate(wx, 12);
      ctx.fillStyle = '#d99a2b';
      ctx.strokeStyle = '#3a2f23';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(5, 0);
      ctx.lineTo(0, 5);
      ctx.lineTo(-5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = '#3a2f23';
    ctx.beginPath();
    ctx.moveTo(center, height - 1);
    ctx.lineTo(center - 4, height - 7);
    ctx.lineTo(center + 4, height - 7);
    ctx.closePath();
    ctx.fill();
  }

  private nextMapFrame = 0;
  drawMinimap(
    state: GameState,
    player: { x: number; z: number },
    heading: number,
    waypoint: { x: number; z: number } | null
  ): void {
    const now = performance.now();
    if (this.root.hidden || this.minimapWrap.hidden || now < this.nextMapFrame) return;
    this.nextMapFrame = now + 75;
    drawMinimap(this.minimap, state, player, heading, waypoint);
  }
}
