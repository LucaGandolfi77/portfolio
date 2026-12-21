import { L, type CutsceneSlide, type Localized } from '../data/types';
import { endingSlides } from '../data/cutscenes';

export interface EndingDef {
  id: 'aube_partagee' | 'aube' | 'devoir';
  title: Localized;
  subtitle: Localized;
  body: Localized;
  epilogue: Localized[];
  slides: CutsceneSlide[];
}

export interface EndingInput {
  aubeTotal: number;
  mercyJavert: boolean | null;
  letters: number;
}

/** Soglie dell'Aube: la speranza raccolta cambia il volto del mattino. */
export const AUBE_PERFECT_THRESHOLD = 260;
export const AUBE_HOPE_THRESHOLD = 140;

export function resolveEnding(input: EndingInput): EndingDef {
  const shared = endingSlides(input);
  if (input.aubeTotal >= AUBE_PERFECT_THRESHOLD && input.mercyJavert === true && input.letters >= 7) {
    return {
      id: 'aube_partagee',
      title: L('L’Aube partagée', 'The Shared Dawn'),
      subtitle: L('Finale della speranza', 'Ending of hope'),
      body: L(
        'Il mattino trova Parigi ancora ferita, ma non sola. Valjean ha saldato ogni debito: ha salvato Marius, ha perdonato Javert, ha acceso più luci di quante la notte potesse spegnere. Il futuro non è un sogno: è una tavola apparecchiata per chi verrà dopo.',
        'Morning finds Paris still wounded, but not alone. Valjean has paid every debt: he saved Marius, forgave Javert, and lit more lights than the night could put out. The future is no dream: it is a table set for those who come after.',
      ),
      epilogue: [
        L(
          'Cosette e Marius aprono la casa di rue Plumet a chiunque abbia camminato nella notte: ogni sera due candelabri restano accesi sulla finestra.',
          'Cosette and Marius open the house on rue Plumet to all who walked through the night: every evening two candlesticks burn on the window.',
        ),
        L(
          'Javert diventa il custode di un rifugio per chi esce di prigione. Non sa più leggere la legge, ma ha imparato a leggere le persone.',
          'Javert becomes the keeper of a shelter for those leaving prison. He can no longer read the law, but he has learned to read people.',
        ),
        L(
          'Le lettere raccolte diventano un libro che i ragazzi del quartiere leggono ad alta voce al caffè ABC. Il filo d’oro continua.',
          'The letters gathered become a book the neighbourhood children read aloud at the ABC café. The golden thread goes on.',
        ),
      ],
      slides: shared,
    };
  }
  if (input.aubeTotal >= AUBE_HOPE_THRESHOLD) {
    return {
      id: 'aube',
      title: L('Le Matin des Justes', 'Morning of the Just'),
      subtitle: L('Finale dell’alba', 'Ending of dawn'),
      body: L(
        'La notte è stata lunga e ha chiesto tutto. Valjean ha portato Marius fino alla luce e ha scelto di non vendicarsi; Cosette può guardare il mattino senza paura. Non tutte le ombre sono sparite, ma abbastanza perché il futuro abbia un volto.',
        'The night was long and asked for everything. Valjean carried Marius into the light and chose not to take revenge; Cosette can face the morning without fear. Not every shadow is gone, but enough for the future to have a face.',
      ),
      epilogue: [
        L(
          'I due candelabri d’argento restano sul camino di rue Plumet. Valjean si siede accanto al fuoco, per la prima volta senza doversi nascondere.',
          'The two silver candlesticks stay on the mantel on rue Plumet. Valjean sits by the fire, for the first time with nothing to hide.',
        ),
        L(
          'Chi ha ricevuto la sua luce la porta in strada: un pane, una porta aperta, una candela accesa contro il buio.',
          'Whoever received his light carries it into the street: a loaf, an open door, a candle lit against the dark.',
        ),
      ],
      slides: shared,
    };
  }
  return {
    id: 'devoir',
    title: L('Le Devoir et la Nuit', 'Duty and Night'),
    subtitle: L('Finale del dovere', 'Ending of duty'),
    body: L(
      'Hai attraversato l’abisso correndo, e qualche luce è rimasta indietro. Valjean salva Marius, ma la notte pesa ancora sulle strade. Eppure Cosette sorride al mattino: una sola candela accesa basta a far cominciare il futuro.',
      'You crossed the abyss at a run and some lights were left behind. Valjean saves Marius, yet the night still weighs on the streets. And still Cosette smiles at morning: one lit candle is enough for the future to begin.',
    ),
    epilogue: [
      L(
        'Valjean si allontana piano, come ha sempre fatto. Ma Cosette lo raggiunge sulla soglia e gli prende la mano: «Il mattino è anche tuo, padre.»',
        'Valjean slips away quietly, as he always has. But Cosette reaches him at the threshold and takes his hand: “The morning is yours too, father.”',
      ),
      L(
        'Le ombre torneranno. Ma ora sanno che qualcuno, a Parigi, non ha paura di accendere un fiammifero.',
        'The shadows will return. But now they know someone in Paris is not afraid to strike a match.',
      ),
    ],
    slides: shared,
  };
}
