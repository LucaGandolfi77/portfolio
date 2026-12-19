import { CuratedLineId, Language, LightingPreset, MedalTier, ZoneType } from './types';

/**
 * Tiny zero-dependency IT/EN dictionary + DOM translator for ALPINE SHRED.
 * Default language is English (used by unit tests and e2e runners); the real
 * browser language is detected on first load and can be switched in the menu.
 */
const EN = {
  'app.title': 'ALPINE SHRED — Alpenglow Freeride 3D',

  'rotate.title': 'ROTATE TO LANDSCAPE',
  'rotate.body': 'Alpine Shred is tuned for wide dual-thumb landscape carving.',
  'rotate.force': 'Play Anyway',

  'hud.score': 'SCORE',
  'hud.adrenaline': 'ADRENALINE',
  'hud.railBalance': 'RAIL BALANCE',
  'hud.tuck': 'TUCK',
  'hud.brake': 'BRAKE',
  'hud.hold': 'HOLD',
  'hud.boostAria': 'Adrenaline Boost',
  'hud.ollieAria': 'Hold to Crouch, Release to Ollie',
  'hud.lightingTitle': 'Cycle Lighting',
  'hud.lightingCycleAria': 'Cycle lighting preset',
  'hud.cameraTitle': 'Toggle Camera',
  'hud.cameraAria': 'Toggle camera mode',
  'hud.audioTitle': 'Toggle Audio',
  'hud.pauseTitle': 'Pause',
  'hud.pauseAria': 'Pause run',
  'hud.lightingAria': 'Lighting preset: {preset}',
  'hud.audioMuteAria': 'Mute audio',
  'hud.audioUnmuteAria': 'Enable audio',
  'hud.distanceLeft': '{distance}m LEFT',
  'hud.banked': '{points} BANKED',
  'hud.comboZero': '0 PTS',
  'hud.line': 'LINE · {line}',
  'hud.mode.slopestyle': 'SLOPESTYLE',
  'hud.mode.endless': 'ENDLESS',
  'hud.mode.daily': 'DAILY',

  'mode.slopestyle': 'Slopestyle',
  'mode.slopestyleSub': '2,500m Medals',
  'mode.endless': 'Endless',
  'mode.endlessSub': 'Freeride Peak',
  'mode.daily': 'Daily',
  'mode.dailyAria': 'Daily Descent — {theme}, {distance} m',

  'gear.snowboard': 'Snowboard',
  'gear.snowboardSub': '+Spin / Wide Carve',
  'gear.skis': 'Twin-Tip Skis',
  'gear.skisSub': '+Top Speed / Slalom',

  'lighting.noon': 'Noon',
  'lighting.sunset': 'Sunset',
  'lighting.night': 'Night Park',

  'graphics.low': 'Low',
  'graphics.medium': 'Medium',
  'graphics.high': 'High',

  'menu.sub':
    'Carve powder, launch big air kickers, lock into rails & stomp massive combos under the alpenglow.',
  'menu.mode': 'MODE',
  'menu.gear': 'GEAR',
  'menu.lighting': 'LIGHTING',
  'menu.graphics': 'GRAPHICS',
  'menu.riderKit': 'RIDER KIT (UNLOCK BY SCORING)',
  'menu.bestRun': 'BEST RUN',
  'menu.bestCombo': 'BEST COMBO',
  'menu.bestMedal': 'BEST MEDAL',
  'menu.dailyToday': 'DAILY TODAY',
  'menu.dropIn': 'DROP IN',
  'menu.howToPlay': 'HOW TO PLAY',
  'menu.map': 'MOUNTAIN MAP',
  'menu.reset': 'RESET PROGRESS',
  'menu.confirmReset': 'CONFIRM RESET?',
  'menu.progressCleared': 'PROGRESS CLEARED',
  'menu.language': 'Language',
  'menu.controlsHint':
    'Mobile: left thumb carve / spin / balance · right thumb OLLIE, GRABS, BOOST | Desktop: WASD / Arrows + Space + J/K/L + Shift',
  'menu.pts': 'pts',

  'daily.theme.noon': 'High Noon',
  'daily.theme.sunset': 'Alpenglow Sunset',
  'daily.theme.night': 'Midnight Park',

  'medal.NONE': 'NONE',
  'medal.BRONZE': 'BRONZE',
  'medal.SILVER': 'SILVER',
  'medal.GOLD': 'GOLD',

  'zone.SNOW PARK': 'SNOW PARK',
  'zone.SLALOM CURVES': 'SLALOM CURVES',
  'zone.PINE GLADES': 'PINE GLADES',
  'zone.CLIFF DROPS': 'CLIFF DROPS',

  'line.spawn': 'START GATE',
  'line.open-piste': 'OPEN PISTE',
  'line.park-kicker-rail': 'KICKER → RAIL',
  'line.park-tabletop-line': 'TABLETOP LINE',
  'line.park-quarterpipe-rail': 'QUARTERPIPE → RAIL',
  'line.slalom-gates': 'SLALOM GATES',
  'line.glade-corridor': 'GLADE CORRIDOR',
  'line.cliff-drop': 'CLIFF DROP',

  'tut.1.kicker': 'STEP 1 · CARVE',
  'tut.1.title': 'CARVE THE MOUNTAIN',
  'tut.1.body':
    'Lean into turns and stay on the bright piste. Tuck for speed, brake to scrub it off, and line up the orange flags marking every jump and rail.',
  'tut.1.hint': 'Left thumb joystick: left / right to carve, up to tuck, down to brake.',
  'tut.2.kicker': 'STEP 2 · BIG AIR',
  'tut.2.title': 'OLLIE, SPIN & LAND CLEAN',
  'tut.2.body':
    'Hold then release OLLIE to pop higher, or ride kickers and cliff drops for free air. Steer left / right in the air to spin, up / down to flip — land straight to bank the combo.',
  'tut.2.hint': 'Right thumb OLLIE button: hold to crouch, release to pop. Left thumb steers in the air.',
  'tut.3.kicker': 'STEP 3 · STYLE',
  'tut.3.title': 'GRABS, RAILS & BOOST',
  'tut.3.body':
    'Hold a grab in the air for style points (combine it with steering for Mute and Japan grabs). Lock onto rails and keep the balance dot in the middle. Spend Adrenaline with BOOST when the meter hits 30%.',
  'tut.3.hint':
    'Right thumb: INDY / METHOD / TAIL grabs, orange BOOST, blue OLLIE. Left thumb balances on rails.',
  'tut.prev': 'BACK',
  'tut.next': 'NEXT',
  'tut.skip': 'SKIP',
  'tut.close': 'CLOSE',
  'tut.gotIt': 'GOT IT',
  'tut.dropIn': 'DROP IN',

  'trick.stomped': 'STOMPED! +{points}',
  'trick.wipeout': 'WIPEOUT!',
  'trick.gate': 'SLALOM GATE +300',
  'combo.broken': 'COMBO BROKEN',

  'result.pausedKicker': 'PAUSED',
  'result.pausedTitle': 'LODGE BREAK',
  'result.slopestyleKicker': 'SLOPESTYLE FINISH',
  'result.gold': 'GOLD MEDAL!',
  'result.silver': 'SILVER MEDAL!',
  'result.bronze': 'BRONZE MEDAL!',
  'result.complete': 'RUN COMPLETE',
  'result.score': 'TOTAL SCORE',
  'result.combo': 'BEST COMBO',
  'result.topSpeed': 'TOP SPEED',
  'result.distance': 'DISTANCE',
  'result.unlock': 'NEW RIDER KIT UNLOCKED: {kits}!',
  'result.resume': 'RESUME',
  'result.retry': 'RIDE AGAIN',
  'result.menu': 'LODGE MENU',
  'result.map': 'MAP',
  'result.share': 'SHARE',
  'result.shareAria': 'Share this run as a PNG card',
  'share.saved': 'SAVED!',
  'share.shared': 'SHARED!',
  'share.failed': 'SHARE FAILED',
  'result.dailyKicker': 'DAILY DESCENT',
  'result.dailyBest': 'NEW DAILY BEST!',
  'result.dailyComplete': 'DAILY COMPLETE',
  'result.dailyStreak': '{theme} · {streak}-day streak',
  'result.dailyStreakOne': '{theme} · 1-day streak',

  'map.kicker': 'TRAIL MAP',
  'map.title': 'MOUNTAIN MAP',
  'map.close': 'CLOSE',
  'map.closeAria': 'Close mountain map',
  'map.start': 'START',
  'map.finish': 'FINISH',
  'map.loop': 'LOOP',
  'map.you': 'YOU',
  'map.aria': 'Mountain map for {mode}',
  'map.drop': 'Drop {drop} m',
  'map.distance': '{distance} m',
  'map.zones': '{n} zones',
  'map.dailyMeta': 'Daily · {theme} · {date}',
  'map.seed': 'Seed {seed}',
  'map.linesTitle': 'Curated lines',
  'map.legendKicker': 'Kicker',
  'map.legendRail': 'Rail',
  'map.legendGate': 'Slalom gate',
  'map.endlessNote': 'Endless · looping mountain'
} as const;

export type MessageKey = keyof typeof EN;

const IT: Record<MessageKey, string> = {
  'app.title': 'ALPINE SHRED — Freeride Alpenglow 3D',

  'rotate.title': 'RUOTA IN ORIZZONTALE',
  'rotate.body': 'Alpine Shred è tarato per il carving in orizzontale con due pollici.',
  'rotate.force': 'Gioca comunque',

  'hud.score': 'PUNTI',
  'hud.adrenaline': 'ADRENALINA',
  'hud.railBalance': 'EQUILIBRIO RAIL',
  'hud.tuck': 'TUCK',
  'hud.brake': 'FRENA',
  'hud.hold': 'TIENI',
  'hud.boostAria': 'Boost adrenalina',
  'hud.ollieAria': "Tieni per accovacciarti, rilascia per l'ollie",
  'hud.lightingTitle': 'Cambia luci',
  'hud.lightingCycleAria': 'Cambia preset luci',
  'hud.cameraTitle': 'Cambia visuale',
  'hud.cameraAria': 'Cambia modalità visuale',
  'hud.audioTitle': 'Attiva/disattiva audio',
  'hud.pauseTitle': 'Pausa',
  'hud.pauseAria': 'Metti in pausa la run',
  'hud.lightingAria': 'Preset luci: {preset}',
  'hud.audioMuteAria': 'Disattiva audio',
  'hud.audioUnmuteAria': 'Attiva audio',
  'hud.distanceLeft': '{distance}m ALLA FINE',
  'hud.banked': '{points} INCASSATI',
  'hud.comboZero': '0 PT',
  'hud.line': 'LINEA · {line}',
  'hud.mode.slopestyle': 'SLOPESTYLE',
  'hud.mode.endless': 'ENDLESS',
  'hud.mode.daily': 'DAILY',

  'mode.slopestyle': 'Slopestyle',
  'mode.slopestyleSub': '2.500m · Medaglie',
  'mode.endless': 'Endless',
  'mode.endlessSub': 'Libera in quota',
  'mode.daily': 'Daily',
  'mode.dailyAria': 'Discesa del giorno — {theme}, {distance} m',

  'gear.snowboard': 'Snowboard',
  'gear.snowboardSub': '+Spin / Carve ampio',
  'gear.skis': 'Sci Twin-Tip',
  'gear.skisSub': '+Velocità / Slalom',

  'lighting.noon': 'Mezzogiorno',
  'lighting.sunset': 'Tramonto',
  'lighting.night': 'Parco notturno',

  'graphics.low': 'Bassa',
  'graphics.medium': 'Media',
  'graphics.high': 'Alta',

  'menu.sub':
    "Inca neve fresca, stacca sui big air, aggancia i rail e incassa combo enormi sotto l'alpenglow.",
  'menu.mode': 'MODALITÀ',
  'menu.gear': 'ATTREZZO',
  'menu.lighting': 'LUCI',
  'menu.graphics': 'GRAFICA',
  'menu.riderKit': 'KIT RIDER (SBLOCCA COL PUNTEGGIO)',
  'menu.bestRun': 'MIGLIOR RUN',
  'menu.bestCombo': 'MIGLIOR COMBO',
  'menu.bestMedal': 'MIGLIOR MEDAGLIA',
  'menu.dailyToday': 'DAILY DI OGGI',
  'menu.dropIn': 'PARTENZA',
  'menu.howToPlay': 'COME SI GIOCA',
  'menu.map': 'CARTA DELLA MONTAGNA',
  'menu.reset': 'AZZERA PROGRESSI',
  'menu.confirmReset': "CONFERMI L'AZZERAMENTO?",
  'menu.progressCleared': 'PROGRESSI AZZERATI',
  'menu.language': 'Lingua',
  'menu.controlsHint':
    'Mobile: pollice sinistro carve / spin / equilibrio · pollice destro OLLIE, GRAB, BOOST | Desktop: WASD / Frecce + Spazio + J/K/L + Shift',
  'menu.pts': 'pt',

  'daily.theme.noon': 'Mezzogiorno',
  'daily.theme.sunset': 'Tramonto Alpenglow',
  'daily.theme.night': 'Parco Notturno',

  'medal.NONE': 'NESSUNA',
  'medal.BRONZE': 'BRONZO',
  'medal.SILVER': 'ARGENTO',
  'medal.GOLD': 'ORO',

  'zone.SNOW PARK': 'SNOW PARK',
  'zone.SLALOM CURVES': 'CURVE SLALOM',
  'zone.PINE GLADES': 'BOSCO DI PINI',
  'zone.CLIFF DROPS': 'SALTI DI ROCCIA',

  'line.spawn': 'CANCELLO DI PARTENZA',
  'line.open-piste': 'PISTA APERTA',
  'line.park-kicker-rail': 'KICKER → RAIL',
  'line.park-tabletop-line': 'LINEA TABLETOP',
  'line.park-quarterpipe-rail': 'QUARTERPIPE → RAIL',
  'line.slalom-gates': 'PORTE SLALOM',
  'line.glade-corridor': 'CORRIDOIO NEL BOSCO',
  'line.cliff-drop': 'SALTO DI ROCCIA',

  'tut.1.kicker': 'PASSO 1 · CARVE',
  'tut.1.title': 'SCAVA LA MONTAGNA',
  'tut.1.body':
    'Inclina nelle curve e resta sulla pista illuminata. Compattati per la velocità, frena per rallentare e allinea le bandierine arancio che segnano gobbe e rail.',
  'tut.1.hint': 'Joystick sinistro: sinistra / destra per curvare, su per compattarti, giù per frenare.',
  'tut.2.kicker': 'PASSO 2 · BIG AIR',
  'tut.2.title': 'OLLIE, SPIN E ATTERRA PULITO',
  'tut.2.body':
    'Tieni e rilascia OLLIE per saltare più alto, oppure usa gobbe e salti di roccia per aria gratis. In aria sterza a destra / sinistra per girare, su / giù per fare flip — atterra dritto per incassare la combo.',
  'tut.2.hint':
    'Pollice destro OLLIE: tieni per accovacciarti, rilascia per saltare. Il pollice sinistro sterza in aria.',
  'tut.3.kicker': 'PASSO 3 · STILE',
  'tut.3.title': 'GRAB, RAIL E BOOST',
  'tut.3.body':
    'Tieni un grab in aria per punti stile (con lo sterzo combini Mute e Japan). Aggancia i rail e tieni il punto di equilibrio al centro. Usa Adrenalina con BOOST quando la barra arriva al 30%.',
  'tut.3.hint':
    'Pollice destro: grab INDY / METHOD / TAIL, BOOST arancio, OLLIE blu. Il pollice sinistro bilancia sui rail.',
  'tut.prev': 'INDIETRO',
  'tut.next': 'AVANTI',
  'tut.skip': 'SALTA',
  'tut.close': 'CHIUDI',
  'tut.gotIt': 'CAPITO',
  'tut.dropIn': 'PARTENZA',

  'trick.stomped': 'STOMPATO! +{points}',
  'trick.wipeout': 'WIPEOUT!',
  'trick.gate': 'PORTA SLALOM +300',
  'combo.broken': 'COMBO PERSO',

  'result.pausedKicker': 'IN PAUSA',
  'result.pausedTitle': 'PAUSA IN BAITA',
  'result.slopestyleKicker': 'TRAGUARDO SLOPESTYLE',
  'result.gold': "MEDAGLIA D'ORO!",
  'result.silver': "MEDAGLIA D'ARGENTO!",
  'result.bronze': 'MEDAGLIA DI BRONZO!',
  'result.complete': 'RUN COMPLETATA',
  'result.score': 'PUNTEGGIO',
  'result.combo': 'MIGLIOR COMBO',
  'result.topSpeed': 'VELOCITÀ MAX',
  'result.distance': 'DISTANZA',
  'result.unlock': 'NUOVO KIT RIDER SBLOCCATO: {kits}!',
  'result.resume': 'RIPRENDI',
  'result.retry': 'RIPROVA',
  'result.menu': 'MENU BAITA',
  'result.map': 'MAPPA',
  'result.share': 'CONDIVIDI',
  'result.shareAria': 'Condividi questa run come card PNG',
  'share.saved': 'SALVATA!',
  'share.shared': 'CONDIVISA!',
  'share.failed': 'CONDIVISIONE NON RIUSCITA',
  'result.dailyKicker': 'DISCESA DEL GIORNO',
  'result.dailyBest': 'NUOVO RECORD DEL GIORNO!',
  'result.dailyComplete': 'DISCESA COMPLETATA',
  'result.dailyStreak': '{theme} · serie di {streak} giorni',
  'result.dailyStreakOne': '{theme} · 1 giorno di fila',

  'map.kicker': 'MAPPA DELLA MONTAGNA',
  'map.title': 'CARTA DELLA MONTAGNA',
  'map.close': 'CHIUDI',
  'map.closeAria': 'Chiudi la carta della montagna',
  'map.start': 'PARTENZA',
  'map.finish': 'ARRIVO',
  'map.loop': 'GIRO',
  'map.you': 'TU',
  'map.aria': 'Carta della montagna per {mode}',
  'map.drop': 'Dislivello {drop} m',
  'map.distance': '{distance} m',
  'map.zones': '{n} zone',
  'map.dailyMeta': 'Daily · {theme} · {date}',
  'map.seed': 'Seed {seed}',
  'map.linesTitle': 'Linee curate',
  'map.legendKicker': 'Gobba',
  'map.legendRail': 'Rail',
  'map.legendGate': 'Porta slalom',
  'map.endlessNote': 'Endless · montagna infinita'
};

const DICTIONARIES: Record<Language, Record<MessageKey, string>> = { en: EN, it: IT };

let currentLanguage: Language = 'en';

export function getLanguage(): Language {
  return currentLanguage;
}

export function setLanguage(language: Language): void {
  currentLanguage = language;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = language;
  }
}

export function detectLanguage(tag?: string): Language {
  const raw =
    tag ??
    (typeof navigator !== 'undefined' && typeof navigator.language === 'string' ? navigator.language : '');
  return /^it(?:-|$)/i.test(raw.trim()) ? 'it' : 'en';
}

export function t(key: MessageKey, vars?: Record<string, string | number>): string {
  const dict = DICTIONARIES[currentLanguage] ?? EN;
  let text: string = dict[key] ?? EN[key] ?? key;
  if (vars) {
    text = text.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in vars ? String(vars[name]) : match
    );
  }
  return text;
}

export function formatNumber(value: number): string {
  const n = Number.isFinite(value) ? Math.round(value) : 0;
  return n.toLocaleString(currentLanguage === 'it' ? 'it-IT' : 'en-US');
}

/** Formats a YYYY-MM-DD date key as a short localised day (e.g. "Dec 19" / "19 dic"). */
export function formatShortDate(dateKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return dateKey;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return new Intl.DateTimeFormat(currentLanguage === 'it' ? 'it-IT' : 'en-US', {
    day: 'numeric',
    month: 'short'
  }).format(date);
}

export function zoneLabel(zone: ZoneType): string {
  return t(`zone.${zone}` as MessageKey);
}

export function medalLabel(medal: MedalTier): string {
  return t(`medal.${medal}` as MessageKey);
}

export function lineLabel(lineId: CuratedLineId): string {
  return t(`line.${lineId}` as MessageKey);
}

export function dailyThemeLabel(lighting: LightingPreset): string {
  return t(`daily.theme.${lighting}` as MessageKey);
}

export function dailyStreakNote(themeLabel: string, streak: number): string {
  return streak <= 1
    ? t('result.dailyStreakOne', { theme: themeLabel })
    : t('result.dailyStreak', { theme: themeLabel, streak });
}

/** Applies data-i18n / data-i18n-aria-label / data-i18n-title to the static DOM. */
export function applyStaticTranslations(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n as MessageKey | undefined;
    if (key && key in EN) el.textContent = t(key);
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-aria-label]').forEach((el) => {
    const key = el.dataset.i18nAriaLabel as MessageKey | undefined;
    if (key && key in EN) el.setAttribute('aria-label', t(key));
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach((el) => {
    const key = el.dataset.i18nTitle as MessageKey | undefined;
    if (key && key in EN) el.setAttribute('title', t(key));
  });
  if (typeof document !== 'undefined') {
    document.documentElement.lang = currentLanguage;
    document.title = t('app.title');
  }
}

/** Exposed for unit tests: every key must exist and be non-empty in both locales. */
export const MESSAGE_DICTIONARIES = DICTIONARIES;
