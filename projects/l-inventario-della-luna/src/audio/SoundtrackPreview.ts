import type { CompiledFilm } from '../data/types';
import { generateScore } from './Music';
import type { MusicEvent } from './Music';
import { createArchitecture, playTone } from './Synth';

/**
 * Estratto della colonna sonora procedurale: riproduce 22 secondi del tema
 * dell'atto scelto con lo stesso motore Web Audio del film (senza voci).
 */
export class SoundtrackPreview {
  private readonly score: MusicEvent[];
  private ctx: AudioContext | null = null;
  private stopTimer = 0;
  public playingActId: string | null = null;
  public onChange?: () => void;

  constructor(film: CompiledFilm) {
    this.score = generateScore(film);
  }

  public toggle(actId: string, actStart: number): boolean {
    if (this.playingActId === actId) {
      this.stop();
      return false;
    }
    this.play(actId, actStart);
    return true;
  }

  public play(actId: string, actStart: number): void {
    this.stop();
    try {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      const architecture = createArchitecture(ctx);
      const startAt = ctx.currentTime + 0.08;
      const span = 22;
      const events = this.score.filter((e) => e.time >= actStart && e.time < actStart + span);
      let endAt = startAt + 4;
      for (const event of events) {
        const at = startAt + (event.time - actStart);
        const duration = Math.min(event.duration, 6);
        playTone(ctx, architecture.music, {
          time: at,
          frequency: event.frequency,
          duration,
          gain: event.gain,
          type: event.type,
          attack: event.attack,
          release: event.release,
          pan: event.pan,
        });
        endAt = Math.max(endAt, at + duration);
      }
      void ctx.resume();
      this.ctx = ctx;
      this.playingActId = actId;
      this.onChange?.();
      const totalMs = Math.max(4500, Math.min(span + 4, endAt - startAt + 1.2) * 1000);
      this.stopTimer = window.setTimeout(() => {
        if (this.ctx === ctx) this.stop();
      }, totalMs);
    } catch {
      this.playingActId = null;
      this.ctx = null;
    }
  }

  public stop(): void {
    const wasActive = this.playingActId !== null || this.ctx !== null;
    window.clearTimeout(this.stopTimer);
    this.stopTimer = 0;
    this.playingActId = null;
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx) {
      try {
        void ctx.close();
      } catch {
        // Context already closed.
      }
    }
    if (wasActive) this.onChange?.();
  }
}
