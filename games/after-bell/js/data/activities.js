/* Places, jobs, clubs and free-time activities. Pure data; sim.js decides what is available today. */
export const LOCATIONS = ['school', 'diner', 'records', 'mall', 'library', 'pool', 'park', 'home'];
// open: predicate on calendar info; days = allowed weekdays (0 sun .. 6 sat); slots = allowed slots
export const JOBS = {
  diner:     { loc: 'diner',   days: [0, 1, 3, 5, 6], slots: ['morning', 'after', 'afternoon', 'evening'], pay: 26, stats: { charm: 2, kindness: 2 }, req: {} },
  records:   { loc: 'records', days: [2, 4, 6],      slots: ['after', 'afternoon', 'evening'],            pay: 30, stats: { cool: 3, smarts: 1 }, req: { cool: 2 } },
  lifeguard: { loc: 'pool',    days: [0, 1, 2, 3, 4, 5, 6], slots: ['after', 'morning', 'afternoon'],     pay: 34, stats: { guts: 3, cool: 1 }, req: { guts: 2 }, seasons: ['summer', 'spring'], months: [5, 6, 7, 8, 9] },
};
export const CLUBS = {
  football: { stats: { guts: 3, cool: 1 }, days: [1, 2, 3, 4, 5], outdoor: true, link: 'tank',   req: { guts: 1 } },
  band:     { stats: { charm: 2, cool: 2 }, days: [1, 3, 5],       link: null,    req: {} },
  drama:    { stats: { charm: 3, kindness: 1 }, days: [2, 4],      link: 'ortega', req: {} },
  debate:   { stats: { smarts: 3, charm: 1 }, days: [1, 4],        link: 'priya',  req: { smarts: 2 } },
  robotics: { stats: { smarts: 2, cool: 2 }, days: [3, 5],         link: null,    req: { smarts: 2 } },
  art:      { stats: { kindness: 2, cool: 2 }, days: [2, 5],       link: 'raven',  req: {} },
};
// Free-time activities: where, allowed slots, stat gains, cost, flags
export const FREETIME = {
  study_library: { loc: 'library', slots: ['after', 'morning', 'afternoon', 'evening'], stats: { smarts: 4 }, prep: 1 },
  study_home:    { loc: 'home',    slots: ['evening', 'morning', 'afternoon'],           stats: { smarts: 3 }, prep: 1 },
  jog:           { loc: 'park',    slots: ['after', 'morning', 'afternoon'],             stats: { guts: 3 }, noRain: true },
  shelter:       { loc: 'park',    slots: ['morning', 'afternoon'],                      stats: { kindness: 3 }, weekendOnly: true },
  movie:         { loc: 'mall',    slots: ['evening', 'afternoon'],                      stats: { cool: 3, charm: 1 }, cost: 10 },
  thrift:        { loc: 'mall',    slots: ['after', 'afternoon', 'evening'],             stats: { charm: 2, cool: 1 }, cost: 6 },
  busk:          { loc: 'records', slots: ['after', 'afternoon', 'evening'],             stats: { cool: 1 }, game: 'rhythm' },
  archive:       { loc: 'library', slots: ['after', 'afternoon', 'evening', 'morning'], stats: { smarts: 1 }, game: 'clue', needs: 'bell_heard' },
  rest:          { loc: 'home',    slots: ['after', 'morning', 'afternoon', 'evening'],  stats: {}, heal: true },
};
export const LOC_POS = {   // map positions in a 100x100 viewbox, used by the town map
  school: [50, 30], diner: [24, 52], records: [76, 52], mall: [74, 78], library: [30, 18], pool: [14, 80], park: [48, 82], home: [86, 22],
};
