/** Numbers of the hunt, and what the three difficulties change. */
export const DT = 1 / 60;
export const DIFFICULTY = {
  storia: { hurt: 0.4, part: 1.45, sight: 0.75, autoNote: true, recover: 0.6, heal: 1.4 },
  caccia: { hurt: 1, part: 1, sight: 1, autoNote: false, recover: 1, heal: 1 },
  virtuosa: { hurt: 1.5, part: 0.9, sight: 1.2, autoNote: false, recover: 1.3, heal: 0.8 },
};
export const PLAYER = { r: 0.34, h: 1.75, crouchH: 1.05, walk: 2.5, run: 6.1, crouch: 2, aim: 2.2, dodge: 9.4, dodgeT: 0.42, iframes: 0.3, hp: 100, gravity: 19, jump: 6.2, listenT: 7, listenR: 34 };
export const GAUGE = { rest: 50, slow: 24, hot: 76, stallT: 15, burstT: 1.7, burstR: 5.2, burstDmg: 38 };
export const DAY = 1500; // seconds in a full day
export const OPEN_PIPE = 21; // how far a tuned shot into a broken pipe moves the needle of a small machine
