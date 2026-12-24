import { calendar } from './life';
import type { GameState } from '../core/GameState';
import { annualEvents, liveAnnualEvent, nextAnnualEvents } from '../simulation/AnnualCalendar';

export const events = annualEvents;
export function townEvent(state: GameState) {
  const clock = calendar(state.elapsed, state.life.offset, state.life.weather);
  const live = liveAnnualEvent(clock.day, clock.hour);
  const next = live ?? nextAnnualEvents(clock.day, clock.hour, 1)[0];
  return { event: next.event, phase: live ? 'live' as const : 'upcoming' as const,
    day: next.key, seen: state.life.eventDay === next.key, eventDay: next.day };
}

export function radioBulletin(state: GameState): string {
  const lang = state.settings.lang;
  const { event, phase, eventDay } = townEvent(state);
  const clock = calendar(state.elapsed, state.life.offset, state.life.weather);
  const weather = clock.snow ? { it: 'Neve', en: 'Snow' } : clock.rain ? { it: 'Pioggia', en: 'Rain' } : clock.fog
    ? clock.mist >= 1 ? { it: 'Nebbia fitta, treni in ritardo', en: 'Thick fog, trains late' } : { it: 'Foschia', en: 'Mist' } : { it: 'Tempo stabile', en: 'Fair weather' };
  const time = String(event.start).padStart(2, '0') + ':00';
  const when = phase === 'live' ? (lang === 'it' ? 'Ora a ' : 'Now at ')
    : eventDay === clock.day ? (lang === 'it' ? 'Oggi alle ' : 'Today at ') + time + ' · '
      : event.date[lang] + ' · ' + time + ' · ';
  return clock.time + ' · ' + weather[lang] + ' · ' + when +
    (phase === 'live' ? event.place[lang] + ' · ' : '') + event.name[lang];
}
