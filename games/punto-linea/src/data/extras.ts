import type { Loc } from "./types";

export interface DictationTape {
  id: string;
  /** Lesson that unlocks the tape. */
  unlockLesson: string;
  title: Loc;
  intro: Loc;
  /** Groups are played one at a time and typed by the player. */
  groups: string[];
}

const L = (it: string, en: string): Loc => ({ it, en });

export const DICTATION_TAPES: DictationTape[] = [
  { id: "t01", unlockLesson: "l04", title: L("Sera sul crinale", "Evening on the ridge"), intro: L("Tre parole brevi con le prime dieci lettere del quaderno.", "Three short words using the first ten letters of the notebook."), groups: ["SERA", "MARE", "DORA"] },
  { id: "t02", unlockLesson: "l08", title: L("Neve e luna", "Snow and moon"), intro: L("Parole tranquille, con pause larghe tra una lettera e l'altra.", "Quiet words with wide pauses between letters."), groups: ["LUNA", "SOLE", "PANE"] },
  { id: "t03", unlockLesson: "l10", title: L("La voce della valle", "The voice of the valley"), intro: L("Tre parole che iniziano a somigliare a una conversazione.", "Three words that start to sound like a conversation."), groups: ["CIAO", "CASA", "VINO"] },
  { id: "t04", unlockLesson: "l12", title: L("Alfabeto in tasca", "Alphabet in your pocket"), intro: L("Ora conosci tutte le lettere: ascolta e scrivi senza fretta.", "Now you know every letter: listen and write without hurry."), groups: ["RIVA", "LUCE", "PONTE"] },
  { id: "t05", unlockLesson: "l16", title: L("Numeri sotto la neve", "Numbers under the snow"), intro: L("Cifre e quote: le impronte delle cose.", "Digits and altitudes: the footprints of things."), groups: ["73", "1456", "1987"] },
  { id: "t06", unlockLesson: "l17", title: L("Chiamata nel buio", "Call in the dark"), intro: L("SOS, CQ e il tuo nominativo.", "SOS, CQ and your callsign."), groups: ["SOS", "CQ", "I4RON"] },
  { id: "t07", unlockLesson: "l18", title: L("Da chi, a chi", "From whom, to whom"), intro: L("Una chiamata completa, con le pause giuste.", "A complete call, with the right pauses."), groups: ["CQ DE I4RON K", "BIANCA DE I4RON AR"] },
  { id: "t08", unlockLesson: "l19", title: L("Ricevuto, grazie", "Received, thank you"), intro: L("Cortesia essenziale tra due voci lontane.", "Essential courtesy between two distant voices."), groups: ["R 73 TU", "CIAO AS 73"] },
  { id: "t09", unlockLesson: "l20", title: L("Punto, virgola, domanda", "Full stop, comma, question"), intro: L("La punteggiatura cambia tutto, anche in mezzo alla neve.", "Punctuation changes everything, even in the snow."), groups: ["ARIA SERENA?", "CIAO, VIOLA."] },
  { id: "t10", unlockLesson: "l21", title: L("Coordinate", "Coordinates"), intro: L("Il nominativo, la quota, il saluto.", "Callsign, altitude, greeting."), groups: ["QTH 4612", "I4RON 73"] },
  { id: "t11", unlockLesson: "l22", title: L("Parole intere", "Whole words"), intro: L("Ascolta il ritmo delle parole, non solo delle lettere.", "Listen to the rhythm of words, not just letters."), groups: ["ARIA SERENA", "CIAO CIAO"] },
  { id: "t12", unlockLesson: "l24", title: L("L'ultima voce", "The last voice"), intro: L("Il nastro conclusivo: una chiamata e una risposta.", "The final tape: a call and an answer."), groups: ["QSL ARIA SERENA 73", "QTH 4612 TU"] }
];

export const TAPE_BY_ID: Record<string, DictationTape> = Object.fromEntries(DICTATION_TAPES.map((t) => [t.id, t]));

export interface Polaroid {
  id: string;
  night: number;
  title: Loc;
  caption: Loc;
  image: string;
}

export const POLAROIDS: Polaroid[] = [
  { id: "p1", night: 1, title: L("La stazione accesa", "The lit station"), caption: L("La prima notte, la baita di Ronciglio nella neve. Qualcuno, dentro, ha lasciato la luce accesa.", "The first night, the Ronciglio cabin in the snow. Someone inside left the light on."), image: "art/backdrop-title.webp" },
  { id: "p2", night: 2, title: L("Oltre il crinale", "Beyond the ridge"), caption: L("··· ——— ···. Il quaderno di Michele, la luna sulla valle e una voce che aspetta.", "··· ——— ···. Michele's notebook, the moon over the valley and a voice waiting."), image: "art/backdrop-notte1.webp" },
  { id: "p3", night: 3, title: L("La voce nella tempesta", "Voice in the storm"), caption: L("Bianca, il temporale, una radio che non smette di chiamare.", "Bianca, the storm, a radio that never stops calling."), image: "art/backdrop-notte3.webp" },
  { id: "p4", night: 4, title: L("Aria Serena", "Clear Air"), caption: L("La bufera, la manovella, il messaggio che arriva nonostante tutto.", "The blizzard, the hand crank, the message that arrives despite everything."), image: "art/backdrop-notte4.webp" },
  { id: "p5", night: 5, title: L("L'alba del 24 dicembre", "Dawn on 24 December"), caption: L("Il sole oltre il passo. La stazione non chiude: cambia soltanto voce.", "The sun beyond the pass. The station does not close: it only changes voice."), image: "art/backdrop-notte5.webp" }
];

export const POLAROID_BY_ID: Record<string, Polaroid> = Object.fromEntries(POLAROIDS.map((p) => [p.id, p]));

/** Soft, non-punitive goals shown on the Progress page. */
export interface SoftGoal {
  id: "daily" | "dictation" | "polaroids";
  label: Loc;
}

export const SOFT_GOALS: SoftGoal[] = [
  { id: "daily", label: L("5 minuti di ascolto oggi", "5 minutes of listening today") },
  { id: "dictation", label: L("Completa 3 dettati", "Finish 3 dictations") },
  { id: "polaroids", label: L("Colleziona le 5 polaroid", "Collect all 5 polaroids") }
];

export const FINALE_MESSAGE = "I4RON DE MICHELE. ARIA SERENA. 73, VIOLA. K.";
