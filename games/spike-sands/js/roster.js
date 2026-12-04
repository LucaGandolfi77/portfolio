/* The six athletes (original characters). Stats 1..5. Two are open from the start; the others unlock in the Tour (M4). */
export const ATHLETES = [
  { id: 'kai', name: 'Kai', power: 4, touch: 3, jump: 3, speed: 3, open: true },
  { id: 'noa', name: 'Noa', power: 2, touch: 5, jump: 3, speed: 4, open: true },
  { id: 'rina', name: 'Rina', power: 3, touch: 4, jump: 4, speed: 3, open: false },
  { id: 'teo', name: 'Teo', power: 5, touch: 2, jump: 4, speed: 2, open: false },
  { id: 'lulu', name: 'Lulu', power: 2, touch: 4, jump: 3, speed: 5, open: false },
  { id: 'marlo', name: 'Marlo', power: 4, touch: 3, jump: 5, speed: 2, open: false },
];
export const byId = (id) => ATHLETES.find((a) => a.id === id) || ATHLETES[0];
/** Kit colours: the home team and the coach / opponents. */
export const KITS = { home: '#ff5a3c', away: '#2f8fe0', coach: '#f2f2f2' };
