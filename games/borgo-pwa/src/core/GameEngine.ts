import { syncYear } from '../simulation/Seasons';
import { CatWalk } from '../entities/Animal';
import type { CollisionWorld } from '../data/colliders';
import { EventBus } from './EventBus';
import { QuestSystem, type QuestNotice, bindCatalog, catalog } from '../gameplay/QuestSystem';
import { award } from '../gameplay/InventorySystem';
import { dayMinute, routine } from '../entities/NPC';
import { calendar } from '../simulation/TimeSystem';
import { followingRoutine, nearbyChat, updateMemories } from '../simulation/SocialSystem';
import { mail, openMail } from '../game/mail';
import { weatherLabel, storyStep } from '../game/stories';
import { trainStatus, railwayTime } from '../simulation/TrafficSystem';
import { NPCS } from '../data/town';
import { nameOf, type Entity, type Pack, type Point } from '../content/catalog';
import type { GameState } from './GameState';

type Signals = {
  quest: QuestNotice;
  minute: string;
  chat: string[];
  item: string;
  save: undefined;
};
export class GameEngine {
  readonly companion = new CatWalk();
  stepCompanion(p: Point, dt: number, world: CollisionWorld, walking: boolean) {
    if (!walking) {
      this.companion.reset();
      return false;
    }
    return this.companion.step(p, dt, world);
  }
  readonly events = new EventBus<Signals>();
  readonly quests = new QuestSystem((e) => this.events.emit('quest', e));
  private lastMinute = '';
  private lastChat = '';
  private autosave = 0;
  reset() {
    this.lastMinute = '';
    this.lastChat = '';
    this.autosave = 0;
  }
  preview(s: GameState, p: Pack) {
    bindCatalog(s, p);
    this.reset();
  }
  advance(s: GameState, dt: number, mode: 'walk' | 'ride' | 'pause') {
    if (mode === 'pause' || !Number.isFinite(dt) || dt <= 0) return;
    s.elapsed += dt;
    this.autosave += dt;
    if (this.autosave >= 18) {
      this.autosave %= 18;
      this.events.emit('save', undefined);
    }
  }
  train(s: GameState) {
    return trainStatus(railwayTime(s.elapsed, s.life.offset));
  }
  day(s: GameState, p: Point, onFoot: boolean) {
    const l = s.life,
      c = calendar(s.elapsed, l.offset, l.weather);
    const key = [c.day, c.minute, s.festival.phase, s.settings.lang, c.weather].join('/');
    const changed = this.lastMinute !== key;
    if (changed) {
      syncYear(s, c.day);
      this.lastMinute = key;
      updateMemories(s);
      this.events.emit('minute', weatherLabel(l, s.elapsed, s.settings.lang === 'it' ? 0 : 1));
      if (onFoot) {
        const chat = nearbyChat(s, p);
        if (chat && chat.key !== this.lastChat) {
          this.lastChat = chat.key;
          if (chat.topic && openMail(l, chat.topic)) {
            chat.lines.push(
              '✉ ' +
                mail[chat.topic].title[s.settings.lang] +
                (s.settings.lang === 'it' ? ' · Vedi diario' : ' · Check journal')
            );
            this.events.emit('save', undefined);
          }
          this.events.emit('chat', chat.lines);
        }
      }
    }
    if (onFoot && s.festival.phase !== 'procession') this.quests.visit(s, p);
    const minute = dayMinute(s.elapsed, l.offset);
    return { changed, residents: followingRoutine(s) ? NPCS.map((n) => routine(n, minute)) : [] };
  }
  station(s: GameState, p: Point, arriving: boolean) {
    return storyStep(s, p, arriving);
  }
  interact(s: GameState, e: Entity) {
    const a = s.life.adventure;
    if (e.kind === 'item') {
      this.quests.action(s, 'find', e.id);
      this.events.emit('item', nameOf(e, s.settings.lang));
    }
    if (e.kind === 'shop' || e.kind === 'npc') this.quests.action(s, 'talk', e.id);
    if (e.kind === 'shop' || e.kind === 'poi') award(a.visited, e.id);
    this.events.emit('save', undefined);
  }
  collisions(s: GameState) {
    return catalog(s).collisions.map((c) => ({ kind: 'circle' as const, x: c.x, z: c.z, r: c.radius }));
  }
}
