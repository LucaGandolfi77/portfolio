import type { AmbienceId, EnvironmentKind } from './types';

export const ENVIRONMENT_ROSTER: Record<EnvironmentKind, readonly string[]> = {
  valley: ['astolfo', 'giovanni', 'orlando', 'pastore', 'ippogrifo'],
  ascent: ['astolfo', 'giovanni', 'ippogrifo'],
  archive: ['astolfo', 'giovanni', 'indice'],
  shore: ['astolfo', 'giovanni', 'indice'],
  sea: ['astolfo', 'dimenticatore'],
  carnival: ['astolfo', 'giovanni', 'indice'],
  dawn: ['astolfo', 'orlando', 'ippogrifo'],
};

export const ENVIRONMENT_LABELS: Record<EnvironmentKind, string> = {
  valley: 'La valle di Orlando',
  ascent: 'Il cielo del carro',
  archive: "L'archivio lunare",
  shore: "Il porto dell'Oblio",
  sea: "Il Mare dell'Oblio",
  carnival: 'Il carnevale dei perduti',
  dawn: "L'alba del ritorno",
};

export const DEFAULT_AMBIENCE: Record<EnvironmentKind, AmbienceId> = {
  valley: 'valleyStorm',
  ascent: 'nightSky',
  archive: 'lunarArchive',
  shore: 'oblivionShore',
  sea: 'oblivionSea',
  carnival: 'carnivalNight',
  dawn: 'dawnCalm',
};
