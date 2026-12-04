import type { LocalizedText } from './cast-data';

export interface CameraKeyframe {
  t: number; // seconds 0..60
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
  bezier?: [number, number, number, number]; // [x1, y1, x2, y2]
}

export interface SubtitleCue {
  id: string;
  start: number;
  end: number;
  speaker?: string;
  text: LocalizedText;
}

export interface DirectorPin {
  id: string;
  t: number;
  shot: number;
  title: LocalizedText;
  note: LocalizedText;
}

export interface ShotCue {
  shot: number;
  start: number;
  end: number;
  mood: 'midnight' | 'golden' | 'alert' | 'studio';
  label: LocalizedText;
}

export const TRAILER_DURATION = 60.0;

export const TRAILER_KEYFRAMES: CameraKeyframe[] = [
  { t: 0, pos: [0, 2.8, 7.2], target: [0, 0.9, 0], fov: 45, bezier: [0.42, 0, 0.58, 1] },
  { t: 10, pos: [2.4, 1.4, 3.1], target: [0, 1.0, 0], fov: 38, bezier: [0.25, 0.1, 0.25, 1] },
  { t: 20, pos: [-2.8, 1.6, 2.9], target: [0.2, 0.9, 0], fov: 35, bezier: [0.42, 0, 0.58, 1] },
  { t: 32, pos: [0.4, 2.2, 4.8], target: [0, 1.0, 0], fov: 50, bezier: [0.22, 1, 0.36, 1] },
  { t: 44, pos: [-1.8, 0.9, 3.4], target: [0, 1.1, 0], fov: 32, bezier: [0.42, 0, 0.58, 1] },
  { t: 54, pos: [0, 2.0, 5.2], target: [0, 1.0, 0], fov: 42, bezier: [0.16, 1, 0.3, 1] },
  { t: 60, pos: [0, 2.6, 6.8], target: [0, 1.1, 0], fov: 48 },
];

export const TRAILER_SHOTS: ShotCue[] = [
  { shot: 1, start: 0, end: 10, mood: 'golden', label: { en: '01 · Crater 04 Dawn', it: '01 · Alba sul Cratere 04' } },
  { shot: 2, start: 10, end: 20, mood: 'midnight', label: { en: '02 · The Glass Sprout', it: '02 · Il Germoglio Vitreo' } },
  { shot: 3, start: 20, end: 32, mood: 'studio', label: { en: '03 · Terminator Crossing', it: '03 · Traversata del Terminatore' } },
  { shot: 4, start: 32, end: 44, mood: 'alert', label: { en: '04 · Sentinel-0 Awakening', it: '04 · Risveglio Sentinella-0' } },
  { shot: 5, start: 44, end: 54, mood: 'midnight', label: { en: '05 · Night-Sea Chorus', it: '05 · Coro del Mare Notturno' } },
  { shot: 6, start: 54, end: 60, mood: 'midnight', label: { en: '06 · Title Card · 2027', it: '06 · Titolo · 2027' } },
];

export const TRAILER_SUBTITLES: SubtitleCue[] = [
  {
    id: 'sub-1',
    start: 1.0,
    end: 8.5,
    text: {
      en: 'Three hundred years after the evacuation, one gardener refused to power down.',
      it: 'Trecento anni dopo l’evacuazione, un giardiniere si rifiutò di spegnersi.',
    },
  },
  {
    id: 'sub-2',
    start: 10.5,
    end: 19.0,
    speaker: 'BRAMBLE-7',
    text: {
      en: '[Aperture click · Soft Lydian chime] — "Specimen 001... alive."',
      it: '[Scatto otturatore · Rintocco lidio] — "Esemplare 001... vivo."',
    },
  },
  {
    id: 'sub-3',
    start: 21.0,
    end: 30.5,
    text: {
      en: 'Across the Twilight Terminator, where stone sings and glass remembers...',
      it: 'Oltre il Terminatore del Crepuscolo, dove la pietra canta e il vetro ricorda...',
    },
  },
  {
    id: 'sub-4',
    start: 33.0,
    end: 42.5,
    speaker: 'SENTINEL-0',
    text: {
      en: '"UNAUTHORIZED BIOLOGICAL SIGNAL. STERILIZATION PROTOCOL ENGAGED."',
      it: '"SEGNALE BIOLOGICO NON AUTORIZZATO. PROTOCOLLO DI STERILIZZAZIONE ATTIVO."',
    },
  },
  {
    id: 'sub-5',
    start: 44.5,
    end: 53.0,
    text: {
      en: 'One impossible bloom can awaken an entire world.',
      it: 'Un solo fiore impossibile può risvegliare un mondo intero.',
    },
  },
  {
    id: 'sub-6',
    start: 54.0,
    end: 59.5,
    text: {
      en: 'SOLARIS-9: THE LAST GARDENER · LUMENFRAME PICTURES · 2027',
      it: 'SOLARIS-9: L’ULTIMO GIARDINIERE · LUMENFRAME PICTURES · 2027',
    },
  },
];

export const DIRECTOR_PINS: DirectorPin[] = [
  {
    id: 'pin-1',
    t: 4.0,
    shot: 1,
    title: { en: 'Golden-Hour Rim & Dust', it: 'Rim Light Dorato & Pulviscolo' },
    note: {
      en: 'Low-angle 45mm key light catches Bramble-7’s weathered brass edges while ACESFilmic preserves highlight roll-off.',
      it: 'Luce radente a 45mm evidenzia i bordi in ottone di Bramble-7 mentre ACESFilmic preserva i dettagli nelle alte luci.',
    },
  },
  {
    id: 'pin-2',
    t: 14.0,
    shot: 2,
    title: { en: 'Bioluminescent Subsurface', it: 'Subsurface Bioluminescente' },
    note: {
      en: 'Pip’s inner Lydian heart drives a real-time point light illuminating Bramble-7’s porcelain chest plate.',
      it: 'Il cuore lidio di Pip guida una luce puntiforme in tempo reale sullo scafo in porcellana di Bramble-7.',
    },
  },
  {
    id: 'pin-3',
    t: 36.0,
    shot: 4,
    title: { en: 'Crimson Parallax Dolly', it: 'Carrellata Parallasse Cremisi' },
    note: {
      en: 'Sentinel-0’s counter-rotating gyro rings frame the optical core against deep crimson fog.',
      it: 'Gli anelli giroscopici controrotanti di Sentinella-0 incorniciano il nucleo ottico nella nebbia cremisi.',
    },
  },
  {
    id: 'pin-4',
    t: 50.0,
    shot: 5,
    title: { en: 'Night-Sea Crescendo', it: 'Crescendo Mare Notturno' },
    note: {
      en: 'Camera pulls back on an ease-out cubic bezier as the procedural celesta & synth strings swell to C6.',
      it: 'La camera arretra su curva bezier mentre celesta e archi synth procedurali salgono fino al Do6.',
    },
  },
];
