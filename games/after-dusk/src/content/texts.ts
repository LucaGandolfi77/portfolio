import type { T2, Voice } from '../sim/types';
export const UI = {
  lamp: ['Interruttore', 'Light switch'], dead: ['Niente. Non c’è corrente.', 'Nothing. No power.'], curtain: ['Tenda', 'Curtain'], hide: ['Nasconditi', 'Hide'], tag: ['Un cartellino', 'A tag'], locked: ['È chiusa a chiave.', 'It’s locked.'], answer: ['Rispondi', 'Answer'],
  busy: ['Ho la cornetta in mano.', 'I’m holding the receiver.'],
  open: ['Apri', 'Open'], close: ['Chiudi', 'Close'], nosignal: ['Nessun segnale qui.', 'No signal here.'], engaged: ['Occupato.', 'Engaged.'], dropped: ['La linea è caduta.', 'The line dropped.'], bye: ['Ora devo andare.', 'I have to go now.'],
} satisfies Record<string, T2>;
export const CONTACTS: Partial<Record<Voice, { name: T2; sub: T2; bye: T2 }>> = {
  sophie: { name: ['Sophie', 'Sophie'], sub: ['Turno di notte', 'On nights'], bye: ['Mi chiamano dal reparto. Tieni il telefono vicino, ok?', 'They need me on the ward. Keep the phone close, ok?'] },
  mum: { name: ['Mamma', 'Mum'], sub: ['Dorme presto', 'Early to bed'], bye: ['Sono stanca, tesoro. Prova a dormire.', 'I’m tired, darling. Try to sleep.'] },
  daniel: { name: ['Daniel', 'Daniel'], sub: ['Ex. Lavora per l’elettrica', 'Ex. Works for the power company'], bye: ['Devo staccare. Scrivimi quando sei dentro.', 'I’ve got to go. Text me when you’re inside.'] },
  operator: { name: ['0', '0'], sub: ['Numero notte, scritto a mano sul fisso', 'Night line, handwritten on the hall phone'], bye: ['Resti in ascolto.', 'Stay on the line.'] },
};
