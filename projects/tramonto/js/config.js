/* Sunset Compass — configuration, phases and bilingual strings */

export const STR = {
  it: {
    appTitle: 'Sunset Compass',
    homeTitle: 'Sunset Compass',
    homeDesc: 'Segui il sole fino all’orizzonte. Bussola 3D, realtà aumentata e un diorama del tramonto calcolato in tempo reale sul tuo dispositivo.',
    homeFoot: 'Calcoli sul dispositivo · nessun dato lascia il telefono · funziona offline',
    permPrivate: 'Servono permessi di posizione e orientamento. I dati restano sul tuo dispositivo.',
    start: 'Inizia', loading: 'Preparazione…',
    featureGps: 'GPS', featureCompass: 'Bussola', featureAR: 'AR', feature3d: 'Scena 3D',
    navCompass: 'Bussola', navCamera: 'Camera AR', navTracker: 'Timeline',
    nextSunset: 'Prossimo tramonto', nextSunrise: 'Prossima alba', nightFallback: 'Notte',
    sunsetAt: 'Tramonto alle', sunriseAt: 'Alba alle', sunriseIn: 'Alba tra',
    gpsDenied: 'GPS non disponibile · Milano', gpsUnknown: 'Posizione sconosciuta',
    demoTitle: 'Modalità demo', demoText: 'Posizione o sensori non disponibili: uso Milano come riferimento.',
    sun: 'Sole', obstacles: 'ostacoli', obstacleOne: 'ostacolo', obstacleCount: 'Ostacoli segnati',
    altitude: 'Altitudine', azimuth: 'Azimut', declination: 'Declinazione',
    sunset: 'Tramonto', sunrise: 'Alba', goldenHour: 'Golden hour', blueHour: 'Blue hour', belowObstacle: 'sotto ostacolo',
    day: 'Giorno', golden: 'Luce dorata', blue: 'Blue hour', night: 'Notte',
    daysShort: 'g', hoursShort: 'h', minutesShort: 'm', secondsShort: 's',
    tapHint: 'Tocca l’orizzonte per segnare · tocca un segno per rimuoverlo', dragHint: 'Trascina per ruotare · tocca un ostacolo per rimuoverlo',
    cameraUnavailable: 'Camera non disponibile', cameraHint: 'Abilita i permessi della fotocamera per usare la realtà aumentata.',
    clearObstacles: 'Cancella ostacoli', cleared: 'Ostacoli cancellati', obstacleSaved: 'Ostacolo segnato', obstacleRemoved: 'Ostacolo rimosso',
    timeTravel: 'Viaggio nel tempo', resetNow: 'Ora',
    now: 'ORA', phase: 'Fase', ok: 'OK', close: 'Chiudi', lang: 'Lingua',
    timelineSub: 'Percorso solare delle prossime 12 ore', loading3d: 'Caricando la scena 3D…',
    sceneFallback: 'Scena 3D non disponibile · bussola vettoriale'
  },
  en: {
    appTitle: 'Sunset Compass',
    homeTitle: 'Sunset Compass',
    homeDesc: 'Follow the sun down to the horizon. A 3D compass, augmented reality and a live sunset diorama computed on your device.',
    homeFoot: 'On-device calculations · nothing leaves your phone · works offline',
    permPrivate: 'Location and orientation permissions are required. Your data stays on your device.',
    start: 'Start', loading: 'Preparing…',
    featureGps: 'GPS', featureCompass: 'Compass', featureAR: 'AR', feature3d: '3D scene',
    navCompass: 'Compass', navCamera: 'AR Camera', navTracker: 'Timeline',
    nextSunset: 'Next sunset', nextSunrise: 'Next sunrise', nightFallback: 'Night',
    sunsetAt: 'Sunset at', sunriseAt: 'Sunrise at', sunriseIn: 'Sunrise in',
    gpsDenied: 'GPS unavailable · Milan', gpsUnknown: 'Unknown location',
    demoTitle: 'Demo mode', demoText: 'Location or sensors unavailable: using Milan as a reference.',
    sun: 'Sun', obstacles: 'obstacles', obstacleOne: 'obstacle', obstacleCount: 'Marked obstacles',
    altitude: 'Altitude', azimuth: 'Azimuth', declination: 'Declination',
    sunset: 'Sunset', sunrise: 'Sunrise', goldenHour: 'Golden hour', blueHour: 'Blue hour', belowObstacle: 'below obstacle',
    day: 'Day', golden: 'Golden light', blue: 'Blue hour', night: 'Night',
    daysShort: 'd', hoursShort: 'h', minutesShort: 'm', secondsShort: 's',
    tapHint: 'Tap the horizon to mark · tap a marker to remove', dragHint: 'Drag to rotate · tap an obstacle to remove',
    cameraUnavailable: 'Camera unavailable', cameraHint: 'Enable camera permissions to use augmented reality.',
    clearObstacles: 'Clear obstacles', cleared: 'Obstacles cleared', obstacleSaved: 'Obstacle marked', obstacleRemoved: 'Obstacle removed',
    timeTravel: 'Time travel', resetNow: 'Now',
    now: 'NOW', phase: 'Phase', ok: 'OK', close: 'Close', lang: 'Language',
    timelineSub: 'Solar path for the next 12 hours', loading3d: 'Loading the 3D scene…',
    sceneFallback: '3D scene unavailable · vector compass'
  }
};

/* Sky palettes by sun altitude (used for fallback vector compass and meta colors). */
export const PHASES = {
  day: { sky: ['#0b2c55', '#225d92', '#7d5d86'], glow: 'rgba(255,236,180,.55)', horizon: '#1c3550', accent: '#ffd27a', txt: '#f7f4ff', dim: '#c9d7ef', meta: '#0b2c55' },
  golden: { sky: ['#1a1038', '#6e2b54', '#c45a37'], glow: 'rgba(255,160,90,.72)', horizon: '#3a2030', accent: '#ffb45c', txt: '#fff4ea', dim: '#e3c7b8', meta: '#1a1038' },
  blue: { sky: ['#040920', '#0e2149', '#343c7c'], glow: 'rgba(125,170,255,.48)', horizon: '#101a38', accent: '#8fbcff', txt: '#eef2ff', dim: '#aebbe0', meta: '#040920' },
  night: { sky: ['#03040f', '#080b22', '#151238'], glow: 'rgba(160,140,255,.38)', horizon: '#08091c', accent: '#b3a1ff', txt: '#eeeaff', dim: '#aaa8cf', meta: '#03040f' }
};

export const CARDINALS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
  'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

export const DEFAULT_POS = { lat: 45.4642, lon: 9.1900, name: 'Milano, IT' };
