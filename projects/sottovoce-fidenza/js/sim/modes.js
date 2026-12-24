/** Ways of getting about. wb wheelbase, cruise and fast m/s, acc and stop m/s², nose how far ahead the front reaches. */
export const MODES = {
  foot: { cruise: 1.75, fast: 4.0, acc: 5, stop: 6 },
  bike: { wheels: true, wb: 1.08, cruise: 4.4, fast: 6.6, acc: 0.95, stop: 3.1, lean: 0.42, nose: 0.55, r: 0.35 },
  kick: { wheels: true, motor: true, wb: 0.92, cruise: 4.2, fast: 5.6, acc: 1.5, stop: 3.4, lean: 0.30, nose: 0.42, r: 0.11 },
  moped: { wheels: true, motor: true, wb: 1.12, cruise: 8.3, fast: 12.5, acc: 2.3, stop: 4.6, lean: 0.50, nose: 0.62, r: 0.27 },
  jet: { cruise: 8, fast: 15, acc: 4, stop: 6, top: 75 },
};
export const ORDER = ['foot', 'bike', 'kick', 'moped', 'jet'];
