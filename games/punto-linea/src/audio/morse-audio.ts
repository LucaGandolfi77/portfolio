/** Bridge between the pure Morse codec and the audio layer. */
import { morseEvents, timingFor, type MorseTiming, type ToneEvent } from "../data/morse";

export type { ToneEvent };
export function testToneTiming(wpm: number, farnsworth?: number): MorseTiming {
  return timingFor(wpm, farnsworth);
}
export { morseEvents };
