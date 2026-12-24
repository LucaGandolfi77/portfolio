/** Starting places and guided rides. h: 0 north, clockwise, radians. */
export const PLACES = [
  { id: 'duomo', x: -305, z: 11, h: 0.75 },
  { id: 'porta', x: -318.4, z: -78.8, h: 2.7 },
  { id: 'garibaldi', x: -8, z: 12, h: -2.75 },
  { id: 'teatro', x: -44, z: 107, h: -1.05 },
  { id: 'stazione', x: 188, z: -97, h: -0.5 },
  { id: 'emilia', x: -932, z: -350, h: -1.17 },
  { id: 'stirone', x: -1287, z: 72, h: -0.35 },
  { id: 'campi', x: -1325, z: 228, h: -2.2 },
];
/** Inside a square its own name wins over the streets that cross it: name, centre, radius. */
export const SQUARES = [['Piazza Giuseppe Garibaldi', -13, 24, 27], ['Piazza Duomo', -301, 4, 21], ['Piazza della Repubblica', 190, -100, 24]];
/** Each ride is a list of points joined through the real streets. */
export const RIDES = [
  { id: 'anello', via: [[-318.6, -79.5], [-299, -37], [-303, 17], [-240, 20], [-235, -20], [-180, -60], [-290, -88], [-318.6, -79.5]] },
  { id: 'piazze', via: [[-303, 17], [-240, 20], [-133, 8], [-94, 40], [-18, 105], [44, 109], [60, 60], [-19, 12], [-130, -35], [-200, -58]] },
  { id: 'treni', via: [[14, -20], [80, -60], [175, -100], [300, -60]] },
  { id: 'acqua', via: [[-329, -48], [-700, 150], [-1057, 97], [-1223, 133], [-1290, 71]] },
  { id: 'emilia', via: [[-329, -48], [-600, -250], [-914, -346], [-988, -377], [-1159, -445], [-1388, -536]] },
];
