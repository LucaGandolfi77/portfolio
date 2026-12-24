/** Starting places and guided rides. h: 0 north, clockwise, radians. */
export const PLACES = [
  { id: 'duomo', x: -305, z: 11, h: 0.75 },
  { id: 'porta', x: -318.4, z: -78.8, h: 2.7 },
  { id: 'garibaldi', x: -8, z: 12, h: -2.75 },
  { id: 'teatro', x: -44, z: 107, h: -1.05 },
  { id: 'stazione', x: 194, z: -86, h: -0.4 },
  { id: 'emilia', x: -1050, z: -424, h: -1.2 },
  { id: 'stirone', x: -1236, z: 134.5, h: -1.4 },
  { id: 'campi', x: -1440, z: -235, h: 2.7 },
];
/** Each ride is a list of points joined through the real streets. */
export const RIDES = [
  { id: 'anello', via: [[-318.6, -79.5], [-299, -37], [-303, 17], [-240, 20], [-235, -20], [-180, -60], [-290, -88], [-318.6, -79.5]] },
  { id: 'piazze', via: [[-303, 17], [-240, 20], [-133, 8], [-94, 40], [-18, 105], [44, 109], [60, 60], [-19, 12], [-130, -35], [-200, -58]] },
  { id: 'treni', via: [[14, -20], [80, -60], [175, -100], [300, -60]] },
  { id: 'acqua', via: [[-329, -48], [-700, 150], [-1000, 120], [-1100, 260], [-1300, 300], [-1590, 270]] },
  { id: 'emilia', via: [[-329, -48], [-600, -250], [-900, -370], [-1300, -520], [-1500, -150], [-1590, -130]] },
];
