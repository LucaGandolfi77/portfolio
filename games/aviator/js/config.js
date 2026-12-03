export const STR = {
  en: {
    title: 'AVIATOR PRO', subtitle: 'Your biplane climbs, the multiplier grows. Jump before it blows. Points only, no money.',
    play: 'FLY', retry: 'RETRY', menu: 'MENU', score: 'SCORE', combo: 'COMBO',
    best: 'BEST', lang: 'IT / EN', win: 'MISSION CLEAR', lose: 'CRASHED',
    easy: 'ROOKIE', normal: 'PILOT', hard: 'ACE',
    modes: { classic: 'CLASSIC', mission: 'MISSIONS', survival: 'SURVIVAL' },
    paused: 'PAUSED', pause: 'Pause', resume: 'Resume', look3d: '3D graphics', lookMinimal: 'Minimal graphics', cashout: 'JUMP & CASH', takeoff: 'TAKE-OFF IN', jumped: 'YOU JUMPED AT', flew: 'THE PLANE REACHED', boom: 'BOOM AT', waiting: 'HOLD ON…', bank: 'BANK', goal: 'GOAL', tapHint: 'TAP / SPACE to jump', round: 'ROUND', target: 'TARGET', fuel: 'FUEL',
    missions: ['Cash out above ×2', 'Reach ×5', 'Survive 5 rounds']
  },
  it: {
    title: 'AVIATOR PRO', subtitle: 'Il biplano sale, il moltiplicatore cresce. Lanciati prima del botto. Solo punti, niente soldi.',
    play: 'VOLA', retry: 'RIPROVA', menu: 'MENU', score: 'PUNTEGGIO', combo: 'COMBO',
    best: 'RECORD', lang: 'IT / EN', win: 'MISSIONE COMPLETATA', lose: 'SCHIANTATO',
    easy: 'ESORDIENTE', normal: 'PILOTA', hard: 'ASSO',
    modes: { classic: 'CLASSICA', mission: 'MISSIONI', survival: 'SOPRAVVIVENZA' },
    paused: 'PAUSA', pause: 'Pausa', resume: 'Riprendi', look3d: 'Grafica 3D', lookMinimal: 'Grafica minimale', cashout: 'LANCIATI E INCASSA', takeoff: 'DECOLLO TRA', jumped: 'TI SEI LANCIATO A', flew: 'L’AEREO È ARRIVATO A', boom: 'BOTTO A', waiting: 'ALLACCIATI…', bank: 'CASSA', goal: 'OBIETTIVO', tapHint: 'TOCCA / SPAZIO per lanciarti', round: 'ROUND', target: 'OBIETTIVO', fuel: 'CARBURANTE',
    missions: ['Incassa sopra ×2', 'Raggiungi ×5', 'Sopravvivi 5 round']
  }
};

export const MODES = [
  { id: 'classic', label: 'modes.classic' },
  { id: 'mission', label: 'modes.mission' },
  { id: 'survival', label: 'modes.survival' }
];

export const CRASH_RATE = { easy: 0.055, normal: 0.085, hard: 0.13 };
export const GROWTH = 0.16;          // the multiplier is e^(GROWTH * seconds)
export const READY_TIME = 2.6;       // runway countdown
export const CRASH_TIME = 2.4;       // how long the wreck stays on screen
export const CLASSIC_BANK = 30;      // classic is won at TARGET * CLASSIC_BANK points
export const MILESTONES = [2, 3, 5, 10, 20];
export const TARGET = { easy: 3, normal: 5, hard: 8 };
