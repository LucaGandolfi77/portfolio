// Difficulty changes three things, all stated in the interface: how well the
// opponent chooses, how long you can think, how much the aim helps you.
// It never touches the dice, the players' abilities or the score.
export const LEVELS = {
  passeggiata: { vision: 0.42, brain: 0.3, slow: 0.08, think: 7.5, settle: 1.3, snap: 0.95, dive: 0.18, live: 0.62 },
  domenica: { vision: 0.66, brain: 0.6, slow: 0.11, think: 5.6, settle: 1.0, snap: 0.8, dive: 0.27, live: 0.72 },
  derby: { vision: 0.84, brain: 0.82, slow: 0.15, think: 4.4, settle: 0.7, snap: 0.6, dive: 0.38, live: 0.84 },
  campanile: { vision: 0.96, brain: 0.96, slow: 0.20, think: 3.4, settle: 0.4, snap: 0.45, dive: 0.50, live: 0.95 },
};
export const LEVEL_IDS = Object.keys(LEVELS);
/** The assistant who takes over when you hand him a moment or a match. */
export const ASSISTANT = { vision: 0.5, brain: 0.55 };
