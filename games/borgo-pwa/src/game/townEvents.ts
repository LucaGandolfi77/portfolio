import type { Localized } from '../data/types';
import { calendar } from './life';
import type { GameState } from '../core/GameState';

interface TownEvent {
  name: Localized;
  place: Localized;
  scene: Localized;
  x: number;
  z: number;
  start: number;
  end: number;
  notes: number[];
}

import eventData from '../content/events.json';
export const events: TownEvent[] = eventData;

export function townEvent(state: GameState) {
  const clock = calendar(state.elapsed, state.life.offset,state.life.weather);
  const event = events[clock.day % events.length];
  const phase = clock.hour < event.start ? 'upcoming' : clock.hour < event.end ? 'live' : 'over';
  return { event, phase, day: clock.day, seen: state.life.eventDay === clock.day };
}

export function radioBulletin(state: GameState): string {
  const lang = state.settings.lang;
  const { event, phase } = townEvent(state);
  const clock = calendar(state.elapsed, state.life.offset,state.life.weather);
  const weather = clock.snow ? { it: 'Neve', en: 'Snow' } : clock.rain ? { it: 'Pioggia', en: 'Rain' } : clock.fog
    ? { it: 'Foschia', en: 'Mist' } : { it: 'Tempo stabile', en: 'Fair weather' };
  const time = String(event.start).padStart(2, '0') + ':00';
  const notice = phase === 'live' ? { it: 'Ora a', en: 'Now at' }
    : phase === 'upcoming' ? { it: 'Oggi alle', en: 'Today at' }
      : { it: 'Domani un nuovo appuntamento', en: 'A new event tomorrow' };
  return clock.time + ' · ' + weather[lang] + ' · ' + notice[lang] +
    (phase === 'live' ? ' ' + event.place[lang] + ' · ' + event.name[lang]
      : phase === 'upcoming' ? ' ' + time + ' · ' + event.name[lang] : '');
}
