/**
 * Fidenza station at commuter time: how full the platforms are, the ticket machine and the
 * inspector on the trains, and the announcements read from the real departures board.
 */
import { FOG_DELAY, TRACKS, kindName, platformSpot, type Departure } from './mainline';

export type Lang = 'it' | 'en';

/** 0..1: the platforms fill around the 7:00 and 18:00 regionals, and are almost empty at night. */
export function rushLevel(hour: number): number {
  const peak = (centre: number, width: number) => Math.max(0, 1 - Math.abs(hour - centre) / width);
  const day = hour >= 6 && hour < 22 ? 0.18 : 0;
  return Math.min(1, Math.max(day, peak(7.4, 1.4), peak(18.1, 1.5)));
}
/** How many commuters wait on a platform for this rush level and quality. */
export function crowdSize(rush: number, eco: boolean): number {
  return Math.round(rush * (eco ? 7 : 16));
}
/** Bicycles chained to the station racks: commuters leave them in the morning and take them at night. */
export function bikesAtRack(hour: number, racks: number): number {
  if (hour < 6.5 || hour >= 20) return Math.min(racks, 2);
  const morning = Math.min(1, Math.max(0, (hour - 6.5) / 1.5));
  const evening = Math.min(1, Math.max(0, (19.5 - hour) / 1.5));
  return Math.round(2 + (racks - 2) * Math.min(morning, evening));
}

/** The ticket machine on platform 2, a few steps from the underpass stairs, back from the edge. */
export const TICKET_MACHINE = platformSpot(TRACKS.A, -33, 6.2);

export interface RailLife { ticket: boolean; fines: number; rides: number }
export function readRail(raw: unknown): RailLife {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Partial<RailLife>;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(999, Math.floor(v)) : 0);
  return { ticket: d.ticket === true, fines: n(d.fines), rides: n(d.rides) };
}

/** The machine prints and stamps a single ticket. Returns what the screen says. */
export function buyTicket(rail: RailLife, lang: Lang): string {
  const it = lang === 'it';
  if (rail.ticket) return it ? 'Hai già un biglietto convalidato in tasca.' : 'You already have a stamped ticket in your pocket.';
  rail.ticket = true;
  return it ? 'Biglietto di corsa semplice · convalidato. Buon viaggio!' : 'Single ticket · stamped. Have a good trip!';
}

/**
 * The inspector walks through the carriage a little after departure. With a ticket it is
 * punched and used; without one comes a symbolic fine, said with a smile.
 */
export function inspect(rail: RailLife, lang: Lang): { fined: boolean; lines: string[] } {
  const it = lang === 'it';
  rail.rides++;
  if (rail.ticket) {
    rail.ticket = false;
    return { fined: false, lines: [it ? 'Controllore: «Biglietti, prego… perfetto, grazie. Buon viaggio.»' : 'Inspector: “Tickets, please… perfect, thank you. Enjoy the trip.”'] };
  }
  rail.fines++;
  const jokes = it
    ? ['«Senza biglietto? Multa simbolica: una caramella alla menta e la promessa di passare dalla macchinetta.»',
       '«Di nuovo lei! La multa è un sorriso e un giro al binario 2 a comprare il biglietto.»',
       '«Per stavolta la condanno a guardare il paesaggio in silenzio. Ma la prossima volta, la macchinetta!»']
    : ['“No ticket? A symbolic fine: one mint and a promise to visit the machine.”',
       '“You again! The fine is a smile and a walk to platform 2 to buy a ticket.”',
       '“This time I sentence you to watch the scenery in silence. Next time: the machine!”'];
  return { fined: true, lines: [(it ? 'Controllore: ' : 'Inspector: ') + jokes[(rail.fines - 1) % jokes.length]] };
}

/** The station voice, built from a departures board row. */
export function announcement(d: Departure, lang: Lang, fog = false): string {
  const svc = d.service, it = lang === 'it';
  const platform = TRACKS[svc.track].platform.number;
  const name = kindName(svc.kind, lang);
  const late = fog ? (it ? `, con un ritardo previsto di ${FOG_DELAY} minuti per nebbia` : `, expected ${FOG_DELAY} minutes late because of fog`) : '';
  if (d.status === 'boarding')
    return it ? `${name} ${svc.number} per ${svc.to.it}, in partenza dal binario ${platform}.`
      : `The ${name} ${svc.number} to ${svc.to.en} is departing from platform ${platform}.`;
  if (d.arrivesIn < 90)
    return it ? `${name} ${svc.number} per ${svc.to.it} in arrivo al binario ${platform}${late}. Allontanarsi dalla linea gialla.`
      : `The ${name} ${svc.number} to ${svc.to.en} is arriving at platform ${platform}${late}. Please stand behind the yellow line.`;
  return it ? `${name} ${svc.number} per ${svc.to.it}, partirà dal binario ${platform}${late}.`
    : `The ${name} ${svc.number} to ${svc.to.en} will leave from platform ${platform}${late}.`;
}
