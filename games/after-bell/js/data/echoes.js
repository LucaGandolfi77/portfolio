/* Species of Echoes (allies) and Reruns (enemies). One list: any non-boss, non-elite species can be recruited by a Pep Talk and remixed.
   hp/sp/pw/wi/gr/sd are the stats AT the species level; aff.w/r/n/d/p = weak/resist/null/drain/repel (space separated elements).
   sk = [[level, skill]...] learnset. per = personality for Pep Talks. model = glb in models/e_<model>.glb */
const A = (w = '', r = '', n = '', d = '', p = '') => ({ w: w.split(' ').filter(Boolean), r: r.split(' ').filter(Boolean), n: n.split(' ').filter(Boolean), d: d.split(' ').filter(Boolean), p: p.split(' ').filter(Boolean) });
const S = (id, arc, lv, hp, sp, pw, wi, gr, sd, aff, sk, per, extra = {}) => ({ id, arc, lv, hp, sp, pw, wi, gr, sd, aff, sk, per, model: id, tier: 'normal', ...extra });
export const SPECIES = {};
const add = (...l) => l.forEach((s) => { SPECIES[s.id] = s; });
add(
  // varsity
  S('dodgeling', 'varsity', 2, 44, 10, 10, 6, 6, 8, A('static', 'hustle'), [[1, 'strike'], [3, 'dribble']], 'cocky'),
  S('rim_rat', 'varsity', 4, 52, 14, 11, 8, 7, 14, A('chill', '', '', '', ''), [[1, 'nibble'], [4, 'breeze'], [6, 'dribble']], 'jittery'),
  S('cone_head', 'varsity', 6, 90, 14, 13, 6, 12, 5, A('gust', 'hustle chill'), [[1, 'strike'], [5, 'slam']], 'stubborn'),
  S('bleacher_brute', 'varsity', 9, 260, 30, 20, 9, 18, 7, A('chill', 'hustle'), [[1, 'slam'], [1, 'dogpile'], [9, 'bodycheck']], 'stubborn', { tier: 'elite' }),
  S('cleat_crawler', 'varsity', 12, 140, 26, 22, 10, 14, 17, A('pep', 'gust'), [[1, 'slam'], [12, 'dribble'], [14, 'sucker']], 'cocky'),
  S('yard_marker', 'varsity', 16, 200, 32, 24, 14, 20, 9, A('static', 'hustle ink'), [[1, 'strike'], [16, 'dogpile'], [18, 'braceup']], 'stubborn'),
  S('sir_rally', 'varsity', 21, 360, 60, 30, 18, 24, 16, A('ink', 'hustle'), [[1, 'slam'], [5, 'cheer'], [10, 'dogpile'], [18, 'rallycry'], [24, 'bodycheck']], 'cheery', { special: true }),
  // brainiac
  S('pop_quiz', 'brainiac', 3, 40, 22, 6, 12, 5, 12, A('pep', 'glow'), [[1, 'spark'], [3, 'scan']], 'jittery'),
  S('prompter', 'brainiac', 9, 110, 50, 9, 22, 9, 12, A('static', 'ink glow'), [[1, 'chant'], [9, 'blot'], [11, 'scan'], [12, 'jinx']], 'gloomy'),
  S('footnote_fury', 'brainiac', 15, 190, 90, 12, 32, 12, 18, A('pep', 'glow chill'), [[1, 'highlight'], [4, 'scan'], [9, 'coldshoulder'], [15, 'citation'], [18, 'jinx'], [21, 'spotlight']], 'cocky', { special: true }),
  S('honor_roll', 'brainiac', 21, 300, 120, 14, 40, 18, 15, A('ink', 'glow', 'static'), [[1, 'spotlight'], [21, 'flashbulb'], [23, 'secondwind']], 'cheery'),
  // artsy
  S('curtain_cat', 'artsy', 4, 56, 24, 9, 11, 8, 16, A('pep', 'ink'), [[1, 'nibble'], [4, 'blot'], [6, 'scare']], 'jittery'),
  S('spotlight_moth', 'artsy', 8, 80, 40, 9, 18, 8, 18, A('gust', 'glow', '', 'static'), [[1, 'highlight'], [8, 'shock'], [10, 'dizzy']], 'cheery'),
  S('stagehand_golem', 'artsy', 14, 360, 40, 26, 10, 22, 6, A('static', 'hustle'), [[1, 'slam'], [1, 'dogpile'], [14, 'bodycheck']], 'stubborn', { tier: 'elite' }),
  S('cut_paste_kid', 'artsy', 12, 150, 80, 18, 24, 11, 22, A('pep', 'ink'), [[1, 'blot'], [3, 'sucker'], [8, 'scare'], [12, 'collage'], [16, 'margin'], [20, 'redacted']], 'silly', { special: true }),
  S('mixtape_muse', 'artsy', 18, 220, 100, 14, 34, 14, 24, A('static', 'gust'), [[1, 'breeze'], [18, 'gale'], [20, 'hustleup'], [22, 'whirlwind']], 'cheery'),
  // popular
  S('pep_squad', 'popular', 3, 46, 20, 8, 10, 6, 12, A('ink', 'glow'), [[1, 'spark'], [3, 'cheer']], 'cheery'),
  S('heckler', 'popular', 7, 78, 34, 10, 16, 8, 14, A('glow', 'ink'), [[1, 'chant'], [7, 'psycheout'], [9, 'blot']], 'cocky'),
  S('letterjack', 'popular', 11, 150, 44, 17, 14, 15, 11, A('chill', 'hustle'), [[1, 'slam'], [11, 'braceup'], [13, 'dribble']], 'cocky'),
  S('drum_major', 'popular', 17, 210, 70, 20, 22, 14, 16, A('static', 'gust'), [[1, 'breeze'], [17, 'cheer'], [19, 'whirlwind'], [21, 'hustleup']], 'cheery'),
  // newcomer
  S('milk_carton', 'newcomer', 4, 54, 20, 7, 10, 7, 10, A('pep', 'chill'), [[1, 'coldshoulder'], [4, 'bandaid']], 'jittery'),
  S('bus_ghost', 'newcomer', 6, 80, 26, 11, 11, 10, 12, A('static', 'ink hustle'), [[1, 'strike'], [6, 'braceup'], [8, 'bandaid']], 'cheery'),
  S('tray_troll', 'newcomer', 10, 130, 28, 16, 8, 14, 7, A('chill', 'pep'), [[1, 'slam'], [10, 'dogpile']], 'stubborn'),
  S('griot', 'newcomer', 16, 230, 90, 14, 26, 15, 20, A('ink', 'glow gust'), [[1, 'breeze'], [3, 'bandaid'], [8, 'cheer'], [16, 'drumline'], [18, 'snackbreak'], [22, 'rewind']], 'cheery', { special: true }),
  // custodian
  S('mystery_meat', 'custodian', 6, 100, 18, 13, 7, 9, 5, A('chill', 'pep hustle'), [[1, 'nibble'], [6, 'blot'], [8, 'slam']], 'gloomy'),
  S('lunch_bell', 'custodian', 9, 110, 36, 12, 17, 11, 11, A('static', 'ink'), [[1, 'spark'], [9, 'dizzy'], [11, 'blaze']], 'jittery'),
  S('sloppy_giant', 'custodian', 12, 420, 40, 24, 14, 20, 6, A('static', 'pep'), [[1, 'slam'], [1, 'gravyflood'], [12, 'bodycheck']], 'stubborn', { tier: 'elite' }),
  S('hall_monitor', 'teacher', 8, 100, 38, 12, 16, 12, 12, A('ink', 'glow'), [[1, 'strike'], [8, 'scan'], [10, 'highlight'], [12, 'gag']], 'stubborn'),
  // teacher
  S('whistle_wraith', 'teacher', 5, 60, 30, 8, 14, 7, 15, A('hustle', 'gust', '', 'ink'), [[1, 'chant'], [5, 'breeze'], [6, 'scare']], 'gloomy'),
  S('mascot_mimic', 'teacher', 14, 190, 60, 18, 18, 14, 14, A('glow', 'pep ink'), [[1, 'slam'], [14, 'blaze'], [16, 'scare']], 'gloomy'),
  S('scoreboard_spectre', 'teacher', 19, 480, 90, 24, 28, 22, 10, A('ink', 'static', '', 'glow'), [[1, 'blackout'], [1, 'slam'], [19, 'floodlights']], 'stubborn', { tier: 'elite' }),
  // the Bell Tower (spring)
  S('sticky_note', 'newcomer', 25, 210, 90, 18, 26, 17, 24, A('chill', 'glow', '', '', ''), [[1, 'blot'], [25, 'coldshoulder'], [27, 'bandaid'], [29, 'dizzy']], 'jittery'),
  S('pendulum', 'custodian', 26, 300, 70, 28, 18, 20, 12, A('static', 'hustle gust'), [[1, 'slam'], [26, 'bodycheck'], [28, 'slowclap']], 'stubborn'),
  S('stone_bobcat', 'varsity', 28, 380, 80, 32, 20, 28, 14, A('ink', 'hustle chill', 'pep'), [[1, 'slam'], [28, 'dogpile'], [30, 'rallycry']], 'proud'),
  S('bullhorn', 'popular', 27, 260, 120, 22, 34, 18, 22, A('chill', 'ink gust'), [[1, 'whirlwind'], [27, 'psycheout'], [29, 'cheer'], [31, 'hustleup']], 'cocky'),
  S('prefect_clock', 'teacher', 31, 680, 160, 34, 38, 28, 16, A('pep', 'static ink'), [[1, 'blackout'], [1, 'bodycheck'], [31, 'jinx'], [31, 'floodlights']], 'stubborn', { tier: 'elite' }),
  // spring side places: the Stacks (library), the Deep End (pool), the Studio (art room)
  S('overdue_notice', 'brainiac', 19, 210, 80, 20, 30, 14, 22, A('pep', 'ink glow'), [[1, 'chant'], [19, 'blot'], [21, 'scan'], [23, 'jinx']], 'gloomy'),
  S('card_catalog', 'brainiac', 21, 280, 70, 28, 22, 24, 12, A('static', 'hustle'), [[1, 'slam'], [21, 'dogpile'], [23, 'braceup']], 'stubborn'),
  S('shush_ghost', 'custodian', 20, 230, 100, 14, 32, 14, 24, A('glow', 'chill ink', 'gust'), [[1, 'scare'], [20, 'dizzy'], [22, 'coldshoulder'], [24, 'jinx']], 'jittery'),
  S('book_cart', 'teacher', 25, 560, 120, 30, 34, 26, 14, A('pep', 'hustle ink'), [[1, 'bodycheck'], [1, 'margin'], [25, 'dogpile'], [26, 'jinx']], 'stubborn', { tier: 'elite' }),
  S('kickboard', 'varsity', 22, 300, 60, 30, 14, 20, 22, A('static', 'chill hustle'), [[1, 'strike'], [22, 'dribble'], [24, 'sucker']], 'cocky'),
  S('lane_rope', 'popular', 23, 270, 80, 24, 28, 16, 26, A('pep', 'chill'), [[1, 'coldshoulder'], [23, 'whirlwind'], [25, 'psycheout']], 'jittery'),
  S('drain_eel', 'newcomer', 24, 310, 110, 22, 36, 18, 28, A('static', 'chill', '', 'gust'), [[1, 'nibble'], [24, 'freezerburn'], [26, 'dizzy']], 'gloomy'),
  S('lifeguard_chair', 'varsity', 28, 640, 140, 36, 30, 28, 18, A('gust', 'hustle chill'), [[1, 'whistleblast'], [1, 'slam'], [28, 'foulcall'], [29, 'braceup']], 'stubborn', { tier: 'elite' }),
  S('smudge', 'artsy', 24, 290, 90, 26, 32, 14, 24, A('gust', 'ink'), [[1, 'blot'], [24, 'scare'], [26, 'margin']], 'silly'),
  S('easel_stand', 'artsy', 25, 340, 100, 30, 28, 22, 18, A('pep', 'glow ink'), [[1, 'strike'], [25, 'collage'], [27, 'highlight']], 'proud'),
  S('paint_tube', 'artsy', 26, 320, 80, 30, 32, 18, 26, A('chill', 'pep'), [[1, 'sucker'], [26, 'blaze'], [28, 'spotlight']], 'cheery'),
  S('mannequin', 'teacher', 30, 720, 160, 38, 36, 30, 20, A('pep', 'glow ink'), [[1, 'redacted'], [1, 'bodycheck'], [30, 'jinx'], [31, 'floodlights']], 'stubborn', { tier: 'elite' }),
  // side bosses
  S('final_draft', 'boss', 26, 2800, 700, 44, 42, 28, 22, A('pep gust', 'ink', '', '', ''), [[1, 'overdue'], [1, 'redink'], [1, 'margin'], [1, 'replay']], 'boss', { tier: 'boss', actions: 2, phases: [{ at: 0.5, say: 'Another draft. Another. Another.', add: ['redink'] }] }),
  S('deep_end', 'boss', 29, 3500, 760, 54, 52, 32, 26, A('static', 'chill', '', '', ''), [[1, 'undertow'], [1, 'riptide'], [1, 'coldfront'], [1, 'replay']], 'boss', { tier: 'boss', actions: 2, phases: [{ at: 0.5, say: 'Do not look down. Do not look back. Do not leave.', add: ['whirlwind'], weak: 'hustle' }] }),
  S('blank_canvas', 'boss', 31, 4000, 840, 58, 56, 34, 24, A('ink', 'glow', '', '', ''), [[1, 'whiteout'], [1, 'bleach'], [1, 'redacted'], [1, 'replay']], 'boss', { tier: 'boss', actions: 2, phases: [{ at: 0.5, say: 'If I never paint anything, nobody can say it is wrong.', add: ['bleach'], weak: 'pep' }] }),
  // bosses
  S('overtime', 'boss', 6, 620, 200, 18, 14, 13, 11, A('static gust', 'hustle', '', '', ''), [[1, 'whistleblast'], [1, 'slam'], [1, 'foulcall'], [1, 'clockout'], [1, 'timeout']], 'boss', { tier: 'boss', phases: [{ at: 0.5, say: 'Two minutes left! Everybody, MOVE!', add: ['clockout'] }] }),
  S('table_king', 'boss', 12, 1150, 250, 30, 22, 20, 14, A('chill ink', 'pep', '', '', ''), [[1, 'trayflip'], [1, 'foodfight'], [1, 'sitelsewhere'], [1, 'gravyflood'], [1, 'timeout']], 'boss', { tier: 'boss', phases: [{ at: 0.5, say: 'Nobody sits here but me!', add: ['gravyflood'] }] }),
  S('diva', 'boss', 19, 1850, 400, 38, 44, 26, 22, A('ink static', 'glow gust', '', '', ''), [[1, 'highnote'], [1, 'limelight'], [1, 'stagefright'], [1, 'secondwind']], 'boss', { tier: 'boss', actions: 2, phases: [{ at: 0.5, say: 'ENCORE! ENCORE! ENCORE!', add: ['limelight'] }] }),
  S('bigman', 'boss', 25, 2700, 600, 46, 44, 30, 22, A('ink', 'hustle', '', '', ''), [[1, 'floodlights'], [1, 'marchingdrums'], [1, 'replay'], [1, 'limelight'], [1, 'finalwhistle']], 'boss', { tier: 'boss', actions: 2, phases: [{ at: 0.66, say: 'Run it back. From the top.', add: ['finalwhistle'], weak: 'static' }, { at: 0.33, say: 'Not again... not AGAIN!', add: ['finalwhistle'], weak: 'static glow' }] }),
  S('last_bell', 'boss', 33, 4800, 800, 64, 56, 34, 24, A('glow', 'static', '', '', ''), [[1, 'toll'], [1, 'chime'], [1, 'lastcall'], [1, 'replay'], [1, 'curfew']], 'boss', { tier: 'boss', actions: 2, phases: [{ at: 0.66, say: 'Stay. Stay a little longer. Nobody has to go.', add: ['curfew'], weak: 'glow ink' }, { at: 0.33, say: 'If I stop ringing, who remembers you were here?', add: ['toll'], weak: 'glow ink hustle' }] })
);
export const ARCANA_ORDER = ['varsity', 'brainiac', 'artsy', 'popular', 'newcomer', 'custodian', 'teacher'];
export const isRecruitable = (sp) => sp && sp.tier === 'normal';
export const speciesOfArcana = (arc) => Object.values(SPECIES).filter((s) => s.arc === arc && s.tier !== 'boss').sort((a, b) => a.lv - b.lv);

/* ---------- the party ---------- */
export const CHARS = {
  you:   { name: 'you',   hp: 92, sp: 46, pw: 12, wi: 12, gr: 10, sd: 10, echo: 'pep_squad', hurt: 'hurt', color: '#f7b500' },
  tank:  { name: 'tank',  hp: 134, sp: 30, pw: 17, wi: 6, gr: 15, sd: 7, echo: 'sir_rally', color: '#2f6fd6' },
  priya: { name: 'priya', hp: 78, sp: 72, pw: 6, wi: 18, gr: 7, sd: 10, echo: 'footnote_fury', color: '#7b4bb8' },
  raven: { name: 'raven', hp: 86, sp: 56, pw: 12, wi: 14, gr: 8, sd: 13, echo: 'cut_paste_kid', color: '#444a5c' },
  amara: { name: 'amara', hp: 90, sp: 66, pw: 10, wi: 13, gr: 9, sd: 14, echo: 'griot', color: '#2f9e6a' },
};
export const GROWTH = 0.1;
export const xpToNext = (lv) => Math.round(22 + 1.7 * lv * lv);
