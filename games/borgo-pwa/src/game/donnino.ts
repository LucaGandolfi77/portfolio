import type { Language, Localized } from '../data/types';

export type DonninoMemory = 'arte' | 'storia';
export interface DonninoProgress { stage: 0 | 1 | 2 | 3 | 4; memory: DonninoMemory | null }

export function readDonnino(raw: unknown): DonninoProgress {
  const d = raw && typeof raw === 'object' ? raw as Partial<DonninoProgress> : {};
  const stage = [0, 1, 2, 3, 4].find(n => n === d.stage) as DonninoProgress['stage'] | undefined;
  const memory = d.memory === 'arte' || d.memory === 'storia' ? d.memory : null;
  return { stage: stage === 4 && !memory ? 3 : stage ?? 0, memory: stage === 4 ? memory : null };
}

export const donninoStops = ['donnino-inizio', 'donnino-rilievo', 'donnino-urna', 'donnino-fine'] as const;
export const donninoChapters: Localized[] = [
  { it: 'La tradizione racconta che Donnino servisse alla corte dell’imperatore Massimiano. Convertitosi al cristianesimo, lasciò il servizio e fuggì durante le persecuzioni. Segui il racconto fino ai rilievi della facciata, presentati qui attraverso una guida.',
    en: 'Tradition tells that Donnino served at Emperor Maximian’s court. After converting to Christianity he left his service and fled during the persecutions. Follow the story to the façade reliefs, presented here through a guide.' },
  { it: 'I rilievi medievali della facciata narrano episodi della vita del santo. La tradizione colloca il suo martirio presso lo Stirone. Il racconto tramanda anche il ritrovamento delle reliquie. Scendi nella cripta attraverso l’accesso laterale.',
    en: 'The medieval façade reliefs tell episodes from the saint’s life. Tradition places his martyrdom near the Stirone. The story also recounts the discovery of his relics. Descend to the crypt through the side access.' },
  { it: 'Sotto il presbiterio, la cripta custodisce la memoria del santo. Le colonne con capitelli scolpiti sorreggono le volte. Nell’altare è custodita l’urna d’argento delle reliquie. Torna nella navata per scegliere quale aspetto ricordare.',
    en: 'Beneath the presbytery, the crypt preserves the saint’s memory. Columns with carved capitals support its vaults. The silver reliquary is kept in the altar. Return to the nave to choose what to remember.' },
  { it: 'Il percorso collega la tradizione del martirio alla storia della cattedrale, costruita e trasformata in più fasi. Scegli una memoria da conservare nel diario.',
    en: 'The trail links the martyrdom tradition to the cathedral’s history of construction and alteration. Choose a memory to keep in your journal.' }
];
export const donninoHints: Localized[] = [
  { it: 'Entra nel Duomo e cerca la guida vicino all’ingresso.', en: 'Enter the cathedral and find the guide near the entrance.' },
  { it: 'Raggiungi la navata laterale destra e consulta la guida ai rilievi.', en: 'Reach the right side aisle and consult the relief guide.' },
  { it: 'Scendi nella cripta dall’accesso laterale e osserva l’altare.', en: 'Enter the crypt from the side access and observe the altar.' },
  { it: 'Torna alla navata e completa il percorso vicino al presbiterio.', en: 'Return to the nave and finish the trail near the presbytery.' },
  { it: 'Percorso completato.', en: 'Trail completed.' }
];

export function advanceDonnino(progress: DonninoProgress, stop: string, memory?: string): boolean {
  if (progress.stage === 4 || donninoStops[progress.stage] !== stop) return false;
  if (progress.stage === 3) {
    if (memory !== 'arte' && memory !== 'storia') return false;
    progress.memory = memory;
    progress.stage = 4;
  } else progress.stage = (progress.stage + 1) as DonninoProgress['stage'];
  return true;
}

export function donninoMemoryLabel(memory: DonninoMemory, lang: Language): string {
  return ({ arte: { it: 'L’arte dei capitelli', en: 'The art of the capitals' },
    storia: { it: 'La memoria del pellegrinaggio', en: 'The memory of pilgrimage' } })[memory][lang];
}
