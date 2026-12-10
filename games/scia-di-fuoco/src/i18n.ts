// @ts-expect-error: the portfolio's shared kit is plain JavaScript
import { createI18n } from '../../_kit/i18n.js';

export const STRINGS = {
  it: {
    title: 'SCIA DI FUOCO',
    subtitle: 'Battaglia navale moderna · 3 contro 3',
    sail: 'SALPA',
    loading: 'Carico la flotta…',
    chooseShip: 'Scegli la tua nave',
    destroyer: 'Cacciatorpediniere',
    frigate: 'Fregata',
    destroyerDesc: 'Più scafo e cannone più pesante.',
    frigateDesc: 'Più veloce, agile, ricarica rapida.',
    hp: 'Scafo', speed: 'Velocità', gun: 'Cannone', turn: 'Virata',
    upgrades: 'Potenziamenti',
    upgrade: { hull: 'Corazza', guns: 'Artiglieria', engine: 'Motori', missiles: 'Missili', flares: 'Contromisure' },
    upgradeDesc: { hull: '+8% scafo', guns: '+7% danno cannone', engine: '+4% velocità', missiles: '-6% ricarica', flares: '-7% ricarica' },
    max: 'MAX', level: 'Liv.', coins: 'Dobloni', back: 'Indietro', howto: 'Come si gioca',
    help: [
      'A sinistra: telegrafo di macchina e timone.',
      'Trascina al centro per girare la vista e mirare: su e giù cambia la distanza.',
      'Cannone: porta il mirino sul rombo giallo (dove sarà il bersaglio) e tieni premuto FUOCO.',
      'Missili: inquadra un nemico finché il riquadro diventa rosso, poi premi FUOCO.',
      'Quando suona l\'allarme, lancia i FLARE. Le isole ti coprono.',
    ],
    soundOn: 'Suono sì', soundOff: 'Suono no', hapticsOn: 'Vibrazione sì', hapticsOff: 'Vibrazione no',
    lang: 'English',
    gear: { astern: 'INDIETRO', stop: 'FERMA', quarter: '1/4', half: '1/2', full: 'AVANTI' },
    fire: 'FUOCO', zoom: 'Zoom', flare: 'Flare', cannon: 'Cannone', missile: 'Missili',
    port: 'Timone a sinistra', starboard: 'Timone a dritta',
    knots: 'nodi', pause: 'Pausa', resume: 'Riprendi', quit: 'Torna al porto',
    missileWarning: 'MISSILE IN ARRIVO', locked: 'AGGANCIATO', locking: 'AGGANCIO…', noLock: 'Inquadra un nemico',
    outOfRange: 'Fuori gittata',
    sunkEnemy: '{name} affondata!', sunkAlly: 'Abbiamo perso {name}', youSunkIt: 'Hai affondato {name}!',
    aground: 'Urto!', intercepted: 'Missile deviato',
    youSank: 'La tua nave è affondata', spectating: 'Stai seguendo {name}', finish: 'Concludi la battaglia',
    victory: 'VITTORIA', defeat: 'SCONFITTA', draw: 'PAREGGIO',
    damage: 'Danni inflitti', sunk: 'Navi affondate', fleet: 'Punteggio flotte', earned: 'Dobloni guadagnati',
    again: 'Rivincita', harbour: 'Porto',
    rotate: 'Ruota il telefono in orizzontale',
    blue: 'Noi', red: 'Loro',
  },
  en: {
    title: 'FIREWAKE',
    subtitle: 'Modern naval combat · 3 against 3',
    sail: 'SET SAIL',
    loading: 'Loading the fleet…',
    chooseShip: 'Choose your ship',
    destroyer: 'Destroyer',
    frigate: 'Frigate',
    destroyerDesc: 'Tougher hull and a heavier gun.',
    frigateDesc: 'Faster, nimbler, quicker to reload.',
    hp: 'Hull', speed: 'Speed', gun: 'Gun', turn: 'Turning',
    upgrades: 'Upgrades',
    upgrade: { hull: 'Armour', guns: 'Gunnery', engine: 'Engines', missiles: 'Missiles', flares: 'Countermeasures' },
    upgradeDesc: { hull: '+8% hull', guns: '+7% gun damage', engine: '+4% speed', missiles: '-6% reload', flares: '-7% reload' },
    max: 'MAX', level: 'Lv.', coins: 'Doubloons', back: 'Back', howto: 'How to play',
    help: [
      'Left side: engine telegraph and rudder.',
      'Drag in the middle to look around and aim: up and down changes the range.',
      'Gun: put the crosshair on the yellow diamond (where the target will be) and hold FIRE.',
      'Missiles: keep an enemy in view until the box turns red, then press FIRE.',
      'When the alarm sounds, drop FLARES. Islands give you cover.',
    ],
    soundOn: 'Sound on', soundOff: 'Sound off', hapticsOn: 'Vibration on', hapticsOff: 'Vibration off',
    lang: 'Italiano',
    gear: { astern: 'ASTERN', stop: 'STOP', quarter: '1/4', half: '1/2', full: 'AHEAD' },
    fire: 'FIRE', zoom: 'Zoom', flare: 'Flare', cannon: 'Gun', missile: 'Missiles',
    port: 'Rudder to port', starboard: 'Rudder to starboard',
    knots: 'kn', pause: 'Pause', resume: 'Resume', quit: 'Back to harbour',
    missileWarning: 'INCOMING MISSILE', locked: 'LOCKED', locking: 'LOCKING…', noLock: 'Put an enemy in view',
    outOfRange: 'Out of range',
    sunkEnemy: '{name} sunk!', sunkAlly: 'We lost {name}', youSunkIt: 'You sank {name}!',
    aground: 'Collision!', intercepted: 'Missile decoyed',
    youSank: 'Your ship has gone down', spectating: 'Following {name}', finish: 'Finish the battle',
    victory: 'VICTORY', defeat: 'DEFEAT', draw: 'DRAW',
    damage: 'Damage dealt', sunk: 'Ships sunk', fleet: 'Fleet score', earned: 'Doubloons earned',
    again: 'Rematch', harbour: 'Harbour',
    rotate: 'Turn your phone sideways',
    blue: 'Us', red: 'Them',
  },
};

interface I18n {
  t(key: string, vars?: Record<string, string | number>): string;
  getLang(): 'it' | 'en';
  setLang(lang: 'it' | 'en'): void;
  apply(root?: ParentNode): void;
  onChange(fn: () => void): void;
}

export const i18n: I18n = createI18n(STRINGS, navigator.language?.toLowerCase().startsWith('it') ? 'it' : 'en');
export const t = i18n.t;
