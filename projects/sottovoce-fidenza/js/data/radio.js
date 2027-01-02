/** The car radio: invented stations, one original tune each (js/audio/tunes.js). The genre is in strings.js. */
export const STATIONS = [{ id: 'balera', name: 'Radio Balera' }, { id: 'ring', name: 'Radio Tangenziale' }, { id: 'fog', name: 'Radio Nebbiolina' }, { id: 'fizz', name: 'Radio Frizzantina' }];
export const station = (id) => STATIONS.find((s) => s.id === id) || null;
/** The next one on the dial; after the last the radio goes off ('off'). */
export const turn = (id, by = 1) => { const l = ['off', ...STATIONS.map((s) => s.id)], i = Math.max(0, l.indexOf(id)); return l[(i + by + l.length) % l.length]; };
