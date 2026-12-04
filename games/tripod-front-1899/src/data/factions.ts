export type FactionId = 'coalition' | 'martians';

export interface FactionMeta {
  id: FactionId;
  primaryColor: string;
  accentColor: string;
  glowColor: string;
  emblem: string;
}

export const FACTIONS: Record<FactionId, FactionMeta> = {
  coalition: {
    id: 'coalition',
    primaryColor: '#d49a3a',
    accentColor: '#38bdf8',
    glowColor: '#60a5fa',
    emblem: '⚙',
  },
  martians: {
    id: 'martians',
    primaryColor: '#dc2626',
    accentColor: '#fb923c',
    glowColor: '#f97316',
    emblem: '🜂',
  },
};
