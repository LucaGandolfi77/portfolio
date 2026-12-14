import story from '../data/ticket.json';
import type { Language } from '../data/types';
import type { Life } from './life';

export type TicketStage = keyof typeof story.stages;
type Ending = keyof typeof story.choices;
type Action = 'taste' | 'eveningRide' | 'piano' | Ending;
export const ticketStages = Object.keys(story.stages) as TicketStage[];
export const ticketChoices = Object.keys(story.choices) as Ending[];
export const ticketLabels = story.choices;
export const ticketMotif = story.motif;

export function ticketNote(stage: TicketStage, lang: Language) {
  return story.stages[stage].note[lang];
}

export function nextTicket(stage: TicketStage, action: Action) {
  const edges: Partial<Record<Action, string>> = story.stages[stage].next;
  return ticketStages.find(key => key === edges[action]);
}

export function advanceTicket(life: Life, action: Action) {
  const next = nextTicket(life.ticket, action);
  if (!next) return false;
  life.ticket = next;
  if (life.tracked === 'encore') life.tracked = 'ticket';
  if (life.tracked === 'ticket' && !ticketGoal(life)) life.tracked = null;
  return true;
}

export const ticketGoals = {
  caffenuovo: { it: 'Ordina al Caffè Nuovo', en: 'Order at Caffè Nuovo' },
  platform: { it: 'Sali al binario 1', en: 'Board at platform 1' },
  teatro: { it: 'Suona al Magnani', en: 'Play at the Magnani' },
  casa: { it: 'Apri il diario a casa', en: 'Open your journal at home' }
};

export function ticketGoal(life: Pick<Life, 'tracked' | 'ticket'>) {
  if (life.tracked === 'encore' && life.ticket === 'ticket') return 'teatro';
  if (life.tracked !== 'ticket') return null;
  switch (life.ticket) {
    case 'hidden': return 'caffenuovo';
    case 'photo': return 'platform';
    case 'ticket':
    case 'echo': return 'casa';
    default: return null;
  }
}

// Radio and railway use a four-tone scale, the Magnani uses chromatic keys.
const scale = [0, 4, 7, 12];
const keys = ticketMotif.map(n => scale[n]);
export function score(lang: Language) {
  const names = lang === 'it' ? ['Do', 'Mi', 'Sol', 'Do′'] : ['C', 'E', 'G', 'C′'];
  return ticketMotif.map(n => names[n]).join(' · ');
}

export function matchTicketMelody(lang: Language, solved: () => void) {
  const hint = '18:42  ♫  ' + score(lang);
  const success = lang === 'it' ? 'Una quinta nota! Torna a casa e apri il diario.'
    : 'A fifth note! Open the journal at home.';
  const recent: number[] = [];
  let done = false;
  return {
    hint,
    strike(key: number) {
      if (done) return success;
      recent.push(key);
      while (!recent.every((note, i) => note === keys[i])) recent.shift();
      if (recent.length < keys.length) return hint + '  ·  ' + recent.length + '/' + keys.length;
      done = true;
      solved();
      return success;
    }
  };
}
