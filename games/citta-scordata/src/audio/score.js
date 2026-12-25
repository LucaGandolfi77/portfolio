/** The music, written as numbers. Everything is tuned to the State A of the story: 435 Hz. One theme, dressed differently in every quarter. */
export const A4 = 435;
const N = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
export const midi = (s) => { const m = /^([A-G][b#]?)(\d)$/.exec(s); return N[m[1]] + 12 * (+m[2] + 1); };
export const hz = (n) => A4 * 2 ** ((n - 69) / 12);
const line = (s) => s.trim().split(/\s+/).map((q) => { const [n, l] = q.split(':'); return { n: n === '-' ? null : midi(n), l: +l }; });
const chords = (s) => s.trim().split(/\s+/).map((c) => c.split('.').map(midi));

/** Bars of three beats. `mel` is the theme of Colombe: a rising fourth that does not quite close until the end. */
export const TUNES = {
  canal: { bpm: 84, lead: 'celesta', pad: 'harmonium', mel: line('A4:1 D5:1.5 E5:.5 F5:2 E5:1 D5:1 C5:1 A4:1 Bb4:3 G4:1 C5:1.5 D5:.5 E5:2 D5:1 C#5:1 E5:1 A4:1 D5:3 -:3 F5:1 E5:1 D5:1 C5:2 A4:1 Bb4:1 A4:1 G4:1 A4:3 D5:1 F5:1.5 E5:.5 D5:3 -:3'), ch: chords('D3.A3.F4 D3.A3.F4 F3.C4.A4 G3.D4.Bb4 C3.G3.E4 C3.G3.E4 A2.E3.C#4 D3.A3.F4 D3.A3.F4 Bb2.F3.D4 F3.C4.A4 G3.D4.Bb4 A2.E3.C#4 Bb2.F3.D4 D3.A3.F4 D3.A3.F4') },
  mercati: { bpm: 104, lead: 'accordion', pad: 'pluck', mel: line('C5:1 F5:1.5 G5:.5 A5:2 G5:1 F5:1 E5:1 C5:1 D5:3 Bb4:1 E5:1.5 F5:.5 G5:2 F5:1 E5:1 G5:1 C5:1 F5:3 -:3 A5:1 G5:1 F5:1 E5:2 C5:1 D5:1 C5:1 Bb4:1 C5:3 F5:1 A5:1.5 G5:.5 F5:3 -:3'), ch: chords('F3.C4.A4 F3.C4.A4 A2.E3.C4 Bb2.F3.D4 C3.G3.E4 C3.G3.Bb3 C3.G3.E4 F3.C4.A4 F3.C4.A4 D3.A3.F4 A2.E3.C4 Bb2.F3.D4 C3.G3.E4 D3.A3.F4 F3.C4.A4 F3.C4.A4') },
  butte: { bpm: 72, lead: 'cello', pad: 'harmonium', mel: line('D4:1 G4:1.5 A4:.5 Bb4:2 A4:1 G4:1 F4:1 D4:1 E4:3 C4:1 F4:1.5 G4:.5 A4:2 G4:1 F#4:1 A4:1 D4:1 G4:3 -:3 Bb4:1 A4:1 G4:1 F4:2 D4:1 Eb4:1 D4:1 C4:1 D4:3 G4:1 Bb4:1.5 A4:.5 G4:3 -:3'), ch: chords('G2.D3.Bb3 G2.D3.Bb3 D3.A3.F4 C3.G3.E4 F2.C3.A3 F2.C3.A3 D3.A3.F#4 G2.D3.Bb3 G2.D3.Bb3 Bb2.F3.D4 F2.C3.A3 C3.G3.Eb4 D3.A3.F#4 Eb3.Bb3.G4 G2.D3.Bb3 G2.D3.Bb3') },
  opera: { bpm: 96, lead: 'celesta', pad: 'strings', mel: line('E4:1 A4:1.5 B4:.5 C5:2 B4:1 A4:1 G4:1 E4:1 F4:3 D4:1 G4:1.5 A4:.5 B4:2 A4:1 Ab4:1 B4:1 E4:1 A4:3 -:3 C5:1 B4:1 A4:1 G4:2 E4:1 F4:1 E4:1 D4:1 E4:3 A4:1 C5:1.5 B4:.5 A4:3 -:3'), ch: chords('A2.E3.C4 A2.E3.C4 C3.G3.E4 F2.C3.A3 G2.D3.B3 G2.D3.B3 E3.B3.Ab4 A2.E3.C4 A2.E3.C4 F2.C3.A3 C3.G3.E4 D3.A3.F4 E3.B3.Ab4 F2.C3.A3 A2.E3.C4 A2.E3.C4') },
  under: { bpm: 60, lead: 'cello', pad: 'drone', mel: line('-:6 D4:3 Eb4:3 -:3 A3:3 Bb3:3 -:6 F4:3 E4:3 -:3 C#4:3 D4:6'), ch: chords('D2.A2.D3 D2.A2.D3 D2.A2.Eb3 D2.A2.Eb3 D2.A2.D3 D2.A2.D3 D2.Bb2.D3 D2.Bb2.D3 D2.A2.F3 D2.A2.E3 D2.A2.E3 D2.G2.D3 A1.A2.C#3 A1.A2.C#3 D2.A2.D3 D2.A2.D3') },
};
/** Fights: three strings, one for each voice. A machine that loses its low parts loses the bass of the music. Six eighths to the bar. */
export const FIGHT = {
  street: { bpm: 138, ch: chords('D2.A3.F4 D2.A3.F4 Bb1.F3.D4 A1.E3.C#4 D2.A3.F4 F2.C4.A4 G2.Bb3.D4 A1.E3.C#4'), low: [1, 0, 0, 1, 0, 1], mid: [0, 1, 1, 0, 1, 0], high: [0, 2, 1, 2, 0, 1] },
  boss: { bpm: 126, ch: chords('D2.A3.F4 D2.A3.F4 Eb2.Bb3.G4 Eb2.Bb3.G4 C2.G3.E4 D2.A3.F4 Bb1.F3.D4 A1.E3.C#4'), low: [1, 0, 1, 1, 0, 1], mid: [1, 0, 1, 0, 1, 1], high: [2, 1, 0, 2, 1, 0] },
};
/** Notes of the three voices, everywhere in the game. */
export const VOICE = [hz(midi('D3')), hz(midi('A4')), hz(midi('D6'))];
