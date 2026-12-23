import type { ChapterId } from "./types";

/**
 * La notte del Cinema Aurora rullo dopo rullo: l'orologio di sala (e quello
 * della facciata in piazza) segnano l'ora del rullo; nell'ultimo rullo
 * l'alba avanza lentamente fino a pochi minuti dal treno delle 6:40.
 */
export const REEL_START_MINUTES: Record<ChapterId, number> = {
  cabina: 23 * 60 + 40,
  paese: 0 * 60 + 20,
  biglietto: 1 * 60 + 5,
  brucia: 3 * 60 + 10,
  luce: 5 * 60 + 50
};

/** Ora dell'alba nel rullo finale. */
export const DAWN_MINUTES = 6 * 60 + 20;
/** Secondi di gioco perché l'alba del rullo V passi da 05:50 a 06:20. */
export const DAWN_DURATION_SECONDS = 90;

/** Formatta minuti dalla mezzanotte come HH:MM (arrotondando al minuto). */
export function formatClock(totalMinutes: number): string {
  const rounded = Math.round(totalMinutes);
  const minutes = ((rounded % 1440) + 1440) % 1440;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Minuti segnati dall'orologio per un rullo. Solo nel rullo finale il tempo
 * scorre con `elapsedSeconds` (0 → 90 s) da 05:50 a 06:20.
 */
export function reelMinutes(chapterId: ChapterId, elapsedSeconds = 0): number {
  const start = REEL_START_MINUTES[chapterId];
  if (chapterId !== "luce") return start;
  const progress = Math.min(1, Math.max(0, elapsedSeconds / DAWN_DURATION_SECONDS));
  return start + (DAWN_MINUTES - start) * progress;
}

/** Ora leggibile per il badge del rullo (es. "23:40"). */
export function chapterClock(chapterId: ChapterId, elapsedSeconds = 0): string {
  return formatClock(reelMinutes(chapterId, elapsedSeconds));
}
