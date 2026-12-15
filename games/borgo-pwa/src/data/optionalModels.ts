import packs from './historicalPacks.json';
/** Cached on first use, or explicitly from the offline preparation settings. */
export const OPTIONAL_MODELS = [
  'donnino-miracle.glb', 'donnino-journey.glb', 'fidenza-cattedrale-low.glb', 'fidenza-cattedrale.glb',
  ...Object.keys(packs).map(era => 'history/' + era + '.glb')
] as const;
