import type { Localized, NpcId } from '../data/types';
import { calendar } from './life';
import type { GameState } from './state';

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

const events: TownEvent[] = [
  {
    name: { it: 'Mercato dei semi', en: 'Seed market' },
    place: { it: 'Piazza Garibaldi', en: 'Garibaldi Square' },
    scene: { it: 'Una venditrice spiega come far crescere il basilico sul davanzale.', en: 'A vendor explains how to grow basil on a windowsill.' },
    x: -6, z: 18, start: 17, end: 18, notes: [0, 1, 0]
  },
  {
    name: { it: 'Prova a porte aperte', en: 'Open rehearsal' },
    place: { it: 'Teatro Magnani', en: 'Magnani Theatre' },
    scene: { it: 'Dalla porta socchiusa filtra un valzer. Qualcuno dentro riparte da capo.', en: 'A waltz drifts through the half-open door. Someone inside starts it again.' },
    x: -55, z: 96, start: 17, end: 19, notes: [2, 1, 0, 1]
  },
  {
    name: { it: 'Cartoline dal binario', en: 'Platform postcards' },
    place: { it: 'Stazione', en: 'Station' },
    scene: { it: 'Una viaggiatrice ti mostra le cartoline che spedisce a sé stessa dopo ogni viaggio.', en: 'A traveller shows you the postcards she mails herself after each trip.' },
    x: 230, z: -150, start: 18, end: 20, notes: [0, 2, 3]
  },
  {
    name: { it: 'Racconti al tramonto', en: 'Stories at sunset' },
    place: { it: 'Piazza Duomo', en: 'Cathedral Square' },
    scene: { it: 'Un gruppo ascolta la storia di una campana che una sera suonò al contrario.', en: 'A small crowd hears how the bell once rang backwards.' },
    x: -306, z: 14, start: 17, end: 20, notes: [3, 1, 0]
  }
];

export function townEvent(state: GameState) {
  const clock = calendar(state.elapsed, state.life.offset);
  const event = events[clock.day % events.length];
  const phase = clock.hour < event.start ? 'upcoming' : clock.hour < event.end ? 'live' : 'over';
  return { event, phase, day: clock.day, seen: state.life.eventDay === clock.day };
}

export function hearTownRumour(state: GameState, listener: NpcId): Localized | undefined {
  if (state.life.metCat && listener === 'ada') return {
    it: 'Rame ti ha scelto! Lo riconosco dal passo quando torna da una passeggiata.',
    en: 'Copper chose you! I can tell by his footsteps when he comes back from a walk.'
  };
  if (state.life.warm && (listener === 'lidia' || listener === 'sara')) return {
    it: 'Ada mi ha detto che il pane è arrivato ancora caldo. Qui se ne parla da stamattina.',
    en: 'Ada told me the bread was still warm when it arrived. Everybody has been talking about it.'
  };
  if (state.life.helped > 0 && (listener === 'beppe' || listener === 'elio')) return {
    it: 'Alla stazione mi hanno raccontato di chi ha aiutato i viaggiatori. Eri tu, vero?',
    en: 'At the station I heard someone has been helping travellers. That was you, was it?'
  };
  if (state.life.bicycle === 4 && (listener === 'marta' || listener === 'nino')) return {
    it: 'Ada finge che quella bici rossa non le manchi. Quando l’hai ritrovata, ha sorriso tutto il giorno.',
    en: 'Ada pretends she never missed that red bicycle. She smiled all day when you found it.'
  };
}

export function radioBulletin(state: GameState): string {
  const lang = state.settings.lang;
  const { event, phase } = townEvent(state);
  const clock = calendar(state.elapsed, state.life.offset);
  const weather = clock.rain ? { it: 'Pioggia', en: 'Rain' } : clock.fog
    ? { it: 'Foschia', en: 'Mist' } : { it: 'Tempo stabile', en: 'Fair weather' };
  const time = String(event.start).padStart(2, '0') + ':00';
  const notice = phase === 'live' ? { it: 'Ora a', en: 'Now at' }
    : phase === 'upcoming' ? { it: 'Oggi alle', en: 'Today at' }
      : { it: 'Domani un nuovo appuntamento', en: 'A new event tomorrow' };
  return clock.time + ' · ' + weather[lang] + ' · ' + notice[lang] +
    (phase === 'live' ? ' ' + event.place[lang] + ' · ' + event.name[lang]
      : phase === 'upcoming' ? ' ' + time + ' · ' + event.name[lang] : '');
}
