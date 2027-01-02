/** The car radio: invented stations, two original tunes each (js/audio/tunes.js). The genre is in strings.js. */
export const STATIONS = [{ id: 'balera', name: 'Radio Balera', plays: ['balera', 'balera2'] }, { id: 'ring', name: 'Radio Tangenziale', plays: ['ring', 'ring2'] }, { id: 'fog', name: 'Radio Nebbiolina', plays: ['fog', 'fog2'] }, { id: 'fizz', name: 'Radio Frizzantina', plays: ['fizz', 'fizz2'] }];
export const station = (id) => STATIONS.find((s) => s.id === id) || null;
/** The next one on the dial; after the last the radio goes off ('off'). */
export const turn = (id, by = 1) => { const l = ['off', ...STATIONS.map((s) => s.id)], i = Math.max(0, l.indexOf(id)); return l[(i + by + l.length) % l.length]; };
