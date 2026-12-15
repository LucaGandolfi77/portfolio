import eventData from '../content/events.json';
import type { Localized } from '../data/types';

export type EventTheme = 'antique' | 'flowers' | 'sport' | 'cinema' | 'food' | 'night' | 'saint' | 'halloween' | 'lights' | 'christmas' | 'newyear' | 'carnival';
export interface AnnualEvent {
  id: string;
  day: number;
  date: Localized;
  theme: EventTheme;
  name: Localized;
  place: Localized;
  scene: Localized;
  x: number;
  z: number;
  start: number;
  end: number;
  notes: number[];
  pedestrian: boolean;
}
export const annualEvents = eventData as AnnualEvent[];
export const YEAR_DAYS = 12;
const dates = [
  ['21 marzo','21 March'], ['14 aprile','14 April'], ['24 maggio','24 May'],
  ['21 giugno','21 June'], ['19 luglio','19 July'], ['15 agosto','15 August'],
  ['14 settembre','14 September'], ['9 ottobre','9 October'], ['31 ottobre','31 October'],
  ['8 dicembre','8 December'], ['31 dicembre','31 December'], ['16 febbraio','16 February']
];
export function narrativeDate(day: number, lang: 'it' | 'en'): string {
  return dates[((day % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS][lang === 'it' ? 0 : 1];
}
export interface EventOccurrence { event: AnnualEvent; day: number; key: number }

// The seasonal calendar represents one year in twelve game days.
function occurrence(event: AnnualEvent, day: number): EventOccurrence {
  return { event, day, key: day * 100 + annualEvents.indexOf(event) + 1 };
}
export function liveAnnualEvent(day: number, hour: number): EventOccurrence | null {
  const event = annualEvents.find(e => e.day === ((day % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS && hour >= e.start && hour < e.end);
  return event ? occurrence(event, day) : null;
}
export function nextAnnualEvents(day: number, hour: number, count: number): EventOccurrence[] {
  const result: EventOccurrence[] = [];
  for (let d = day; result.length < count && d < day + YEAR_DAYS * (count + 1); d++) {
    for (const event of annualEvents.filter(e => e.day === d % YEAR_DAYS).sort((a,b) => a.start-b.start)) {
      if (d === day && hour >= event.end) continue;
      result.push(occurrence(event, d));
      if (result.length === count) return result;
    }
  }
  return result;
}
export function annualEventAtMinute(minute: number): AnnualEvent | null {
  const day = Math.floor(minute / 1440);
  return liveAnnualEvent(day, (minute % 1440) / 60)?.event ?? null;
}
