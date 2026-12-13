/* The four Afterhours places (plus the endless back hallway). Pure data: the generator (dungeon.js) turns a seed into floors. */
export const DUNGEON_ORDER = ['gym', 'cafe', 'aud', 'field', 'stacks', 'tower', 'deep', 'studio'];
export const DUNGEONS = {
  gym: {
    openFlag: 'afterhours', deadline: '2026-10-03', bossFlag: 'gym_boss', floors: 3, lvl: 2, who: 'coach',
    palette: { floor: '#c98a3f', wall: '#7a3f2a', accent: '#f2c230', fog: '#2a1810', light: '#ffd38a' },
    enemies: ['dodgeling', 'whistle_wraith', 'cone_head', 'rim_rat'], elite: 'bleacher_brute', boss: 'overtime',
    props: ['hoop', 'bleachers', 'locker', 'mat'], names: ['Foyer', 'Bleacher Maze', 'The Scoreboard'],
  },
  cafe: {
    openFlag: 'cafe_deadline', deadline: '2026-11-07', bossFlag: 'cafe_boss', floors: 3, lvl: 8, who: 'brock',
    palette: { floor: '#b9c8c0', wall: '#4d7a6f', accent: '#e0553a', fog: '#10231f', light: '#d6fff0' },
    enemies: ['tray_troll', 'mystery_meat', 'lunch_bell', 'milk_carton'], elite: 'sloppy_giant', boss: 'table_king',
    props: ['table', 'trayrack', 'vending', 'cooler'], names: ['Serving Line', 'Seating Chart', 'The Head Table'],
  },
  aud: {
    openFlag: 'aud_deadline', deadline: '2026-12-05', bossFlag: 'aud_boss', floors: 3, lvl: 15, who: 'vivian',
    palette: { floor: '#6b2338', wall: '#3a1423', accent: '#f2c230', fog: '#150a10', light: '#ffdcae' },
    enemies: ['heckler', 'spotlight_moth', 'prompter', 'curtain_cat'], elite: 'stagehand_golem', boss: 'diva',
    props: ['seats', 'curtain', 'lightrig', 'crate'], names: ['The Lobby', 'The Orchestra Pit', 'The Stage'],
  },
  field: {
    openFlag: 'field_deadline', deadline: '2026-12-18', bossFlag: 'field_boss', floors: 3, lvl: 22, who: 'dunbar',
    palette: { floor: '#3d7a45', wall: '#1d2c4d', accent: '#ffffff', fog: '#08101f', light: '#e9f4ff' },
    enemies: ['cleat_crawler', 'mascot_mimic', 'drum_major', 'yard_marker'], elite: 'scoreboard_spectre', boss: 'bigman',
    props: ['goalpost', 'bench', 'light', 'bleachers'], names: ['The Parking Lot', 'The Tunnel', 'The Fifty-Yard Line'],
  },
  tower: {   // spring semester: the clock tower nobody has climbed since 1989
    openFlag: 'tower_deadline', deadline: '2027-06-03', bossFlag: 'tower_boss', floors: 4, lvl: 27, who: 'bell',
    palette: { floor: '#8a7f6a', wall: '#2b3558', accent: '#f7b500', fog: '#070b18', light: '#ffe9b0' },
    enemies: ['sticky_note', 'pendulum', 'stone_bobcat', 'bullhorn'], elite: 'prefect_clock', boss: 'last_bell',
    props: ['gear', 'bellcrate', 'pendulum', 'stairs'], names: ['The Belfry Stairs', 'The Gear Room', 'The Clock Face', 'The Bell'],
  },
  // Spring side places. `soft`: missing the deadline closes the place, it does not end the run. Each holds a clue about 1989.
  stacks: {
    openFlag: 'stacks_deadline', deadline: '2027-02-26', soft: true, bossFlag: 'stacks_boss', floors: 3, lvl: 20, who: 'theo',
    palette: { floor: '#6a5a42', wall: '#3d2b1c', accent: '#d9b04a', fog: '#120d08', light: '#ffe6b0' },
    enemies: ['overdue_notice', 'card_catalog', 'shush_ghost', 'prompter'], elite: 'book_cart', boss: 'final_draft',
    props: ['shelf', 'table', 'cart', 'globe'], names: ['The Reading Room', 'The Stacks', 'The Restricted Section'],
  },
  deep: {
    openFlag: 'deep_deadline', deadline: '2027-04-02', soft: true, bossFlag: 'deep_boss', floors: 3, lvl: 23, who: 'dani',
    palette: { floor: '#a8d8e4', wall: '#2f8aa8', accent: '#f4f1e6', fog: '#06202a', light: '#d6fbff' },
    enemies: ['kickboard', 'lane_rope', 'drain_eel', 'whistle_wraith'], elite: 'lifeguard_chair', boss: 'deep_end',
    props: ['bench', 'boards', 'buoy', 'ladder'], names: ['The Locker Room', 'The Shallow End', 'The Deep End'],
  },
  studio: {
    openFlag: 'studio_deadline', deadline: '2027-05-07', soft: true, bossFlag: 'studio_boss', floors: 3, lvl: 25, who: 'hale',
    palette: { floor: '#e8dcc4', wall: '#8c5a3a', accent: '#e0553a', fog: '#1c120c', light: '#fff0d0' },
    enemies: ['smudge', 'easel_stand', 'paint_tube', 'curtain_cat'], elite: 'mannequin', boss: 'blank_canvas',
    props: ['easel', 'table', 'cabinet', 'kiln'], names: ['The Supply Closet', 'The Gallery', 'The Kiln Room'],
  },
  daily: {   // today's Detention: kit, palette, monsters and modifier are rebuilt from the date by daily.js
    openFlag: 'gym_done', deadline: null, bossFlag: null, floors: 5, lvl: 5, who: null, kit: 'hall', mods: {},
    palette: { floor: '#9aa0b4', wall: '#4b5170', accent: '#9fe1ff', fog: '#0b0c18', light: '#cfe7ff' },
    enemies: ['dodgeling'], elite: 'bleacher_brute', boss: 'bleacher_brute', props: [], names: ['Warm-up', 'Pop Quiz', 'Hall Monitor', 'Locker Run', 'Final Bell'],
  },
  hall: {   // the endless back hallway: unlocked after the Gym, any floor count, scaled by depth
    openFlag: 'gym_done', deadline: null, bossFlag: null, floors: 99, lvl: 4, who: null,
    palette: { floor: '#9aa0b4', wall: '#4b5170', accent: '#9fe1ff', fog: '#0b0c18', light: '#cfe7ff' },
    enemies: ['dodgeling', 'tray_troll', 'heckler', 'cleat_crawler'], elite: 'bleacher_brute', boss: null,
    props: ['locker', 'table', 'crate', 'mat'], names: ['Detention Hall'],
  },
};
