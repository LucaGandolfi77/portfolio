import type { Language } from '../data/types';

export const ticketStages = ['hidden', 'photo', 'ticket', 'returned', 'kept'] as const;
export type TicketStage = typeof ticketStages[number];

const notes: Record<TicketStage, [string, string]> = {
  hidden: [
    'Ordina qualcosa in un bar. Qualcuno ha lasciato una busta per te.',
    'Order something at a bar. Someone left an envelope for you.'
  ],
  photo: [
    'Nella busta c’è una foto della stazione del 1962. Sul binario riconosci il tuo viso. Prendi il treno delle 18:42 e guarda dal finestrino.',
    'A 1962 station photograph is inside. You recognise your face on the platform. Catch the 18:42 train and look out the window.'
  ],
  ticket: [
    'Nel riflesso del vetro una mano ti porge un biglietto datato domani. Apri il diario a casa per decidere a chi appartiene.',
    'A hand in the reflection gives you a ticket dated tomorrow. Open your journal at home to decide who it belongs to.'
  ],
  returned: [
    'Lasci il biglietto nella busta per chi ha scattato la foto. Al mattino il tuo posto sul binario è vuoto. Sul retro leggi «Ora posso tornare».',
    'You leave the ticket for the photographer. In the morning your place on the platform is empty. The back reads “Now I can go home.”'
  ],
  kept: [
    'Tieni il biglietto nel diario. Sulla foto compare una seconda figura accanto a te. Stavolta siete entrambi girati verso casa.',
    'You keep the ticket in your journal. A second figure appears beside you in the photograph. This time you are both facing home.'
  ]
};

export function ticketNote(stage: TicketStage, lang: Language) {
  return notes[stage][lang === 'it' ? 0 : 1];
}
