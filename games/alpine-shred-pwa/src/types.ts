export type GameMode = 'slopestyle' | 'endless' | 'daily';
export type Language = 'en' | 'it';
export type GearType = 'snowboard' | 'skis';
export type LightingPreset = 'noon' | 'sunset' | 'night';
export type GraphicsPreset = 'low' | 'medium' | 'high';
export type GrabType = 'none' | 'indy' | 'method' | 'tail' | 'mute' | 'japan';
export type ZoneType = 'SLALOM CURVES' | 'PINE GLADES' | 'CLIFF DROPS' | 'SNOW PARK';
export type MedalTier = 'NONE' | 'BRONZE' | 'SILVER' | 'GOLD';
export type CameraMode = 'chase' | 'close';
export type CuratedLineId =
  | 'spawn'
  | 'open-piste'
  | 'park-kicker-rail'
  | 'park-tabletop-line'
  | 'park-quarterpipe-rail'
  | 'slalom-gates'
  | 'glade-corridor'
  | 'cliff-drop';

export interface RiderSkin {
  id: string;
  name: string;
  unlockScore: number;
  jacketHex: number;
  accentHex: number;
  pantsHex: number;
  boardHex: number;
  swatchCss: string;
}

export const RIDER_SKINS: RiderSkin[] = [
  {
    id: 'alpine-pro',
    name: 'Alpine Pro',
    unlockScore: 0,
    jacketHex: 0xff5a1f,
    accentHex: 0x00e5ff,
    pantsHex: 0x162a45,
    boardHex: 0x00d9ff,
    swatchCss: '#ff5a1f'
  },
  {
    id: 'glacier-mint',
    name: 'Glacier Mint',
    unlockScore: 5000,
    jacketHex: 0x00d2a0,
    accentHex: 0xffd447,
    pantsHex: 0x102235,
    boardHex: 0xff6b2b,
    swatchCss: '#00d2a0'
  },
  {
    id: 'neon-park',
    name: 'Neon Park',
    unlockScore: 15000,
    jacketHex: 0xff2e88,
    accentHex: 0x00f0ff,
    pantsHex: 0x18142c,
    boardHex: 0xffe600,
    swatchCss: '#ff2e88'
  },
  {
    id: 'summit-gold',
    name: 'Summit Gold',
    unlockScore: 30000,
    jacketHex: 0xffc42e,
    accentHex: 0xffffff,
    pantsHex: 0x151922,
    boardHex: 0xff4757,
    swatchCss: '#ffc42e'
  }
];

export interface SaveData {
  bestScoreSlopestyle: number;
  bestScoreEndless: number;
  bestCombo: number;
  bestMedal: MedalTier;
  unlockedSkins: string[];
  selectedSkin: string;
  selectedGear: GearType;
  selectedMode: GameMode;
  lighting: LightingPreset;
  graphics: GraphicsPreset;
  muted: boolean;
  tutorialSeen: boolean;
  language: Language;
  /** YYYY-MM-DD of the last completed Daily Descent ('' if never). */
  dailyDate: string;
  dailyBestScore: number;
  dailyBestCombo: number;
  dailyStreak: number;
}

export interface InputState {
  /** Left-thumb horizontal [-1 left .. +1 right] */
  steerX: number;
  /** Left-thumb vertical [+1 up/tuck/frontflip .. -1 down/brake/backflip] */
  steerY: number;
  /** True while holding Jump/Ollie charge */
  jumpHeld: boolean;
  /** True on the frame Jump was released */
  jumpReleased: boolean;
  /** True on the frame Jump was pressed */
  jumpPressed: boolean;
  /** Active grab input while airborne */
  grab: GrabType;
  /** True while holding Boost */
  boostHeld: boolean;
}

export interface KickerData {
  id: string;
  kind: 'kicker' | 'tabletop' | 'quarterpipe';
  x: number;
  z: number;
  width: number;
  length: number;
  height: number;
  yaw: number;
}

export interface RailSplineData {
  id: string;
  kind: 'rail' | 'funbox';
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  heightAboveSnow: number;
  curveAmp: number;
  length: number;
}

export interface SlalomGateData {
  id: string;
  x: number;
  z: number;
  width: number;
  isRed: boolean;
  passed: boolean;
}

export interface PropPlacement {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  radius: number;
}

export interface ChunkFeatures {
  index: number;
  zStart: number;
  zEnd: number;
  zone: ZoneType;
  lineId: CuratedLineId;
  kickers: KickerData[];
  rails: RailSplineData[];
  gates: SlalomGateData[];
  trees: PropPlacement[];
  boulders: PropPlacement[];
  fences: PropPlacement[];
  hasFinishArch: boolean;
  finishArchX: number;
  finishArchZ: number;
}

export type RiderStateKind = 'grounded' | 'airborne' | 'grinding' | 'wipeout' | 'finished';

export interface RiderSnapshot {
  state: RiderStateKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  speed: number;
  speedKmh: number;
  heading: number;
  carveLean: number;
  edgeIntensity: number;
  pitch: number;
  roll: number;
  airSpinYaw: number;
  airFlipPitch: number;
  crouchCharge: number;
  tuckAmount: number;
  landCompress: number;
  activeGrab: GrabType;
  railBalance: number;
  heightAboveSnow: number;
  adrenaline: number;
  boosting: boolean;
  distanceTraveled: number;
  wipeoutTimer: number;
  zone: ZoneType;
}

export interface TrickPopupEvent {
  text: string;
  tone: 'trick' | 'stomp' | 'wipeout' | 'bonus';
}
