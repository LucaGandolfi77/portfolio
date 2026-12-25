// Difficulty changes three things, all stated in the interface: how well the
// opponent chooses, how long you can think, how much the aim helps you.
// It never touches the dice, the players' abilities or the score.
export const LEVELS = {
  passeggiata: { vision: 0.42, brain: 0.3, slow: 0.10, think: 7.5, settle: 1.1, snap: 0.9, dive: 0.17, live: 0.8 },
  domenica: { vision: 0.66, brain: 0.6, slow: 0.14, think: 5.2, settle: 0.7, snap: 0.65, dive: 0.27, live: 0.9 },
  derby: { vision: 0.84, brain: 0.82, slow: 0.20, think: 3.6, settle: 0.35, snap: 0.35, dive: 0.40, live: 1 },
  campanile: { vision: 0.96, brain: 0.96, slow: 0.30, think: 2.4, settle: 0, snap: 0.1, dive: 0.58, live: 1 },
};
export const LEVEL_IDS = Object.keys(LEVELS);
/** The assistant who takes over when you hand him a moment or a match. */
export const ASSISTANT = { vision: 0.62, brain: 0.6 };
