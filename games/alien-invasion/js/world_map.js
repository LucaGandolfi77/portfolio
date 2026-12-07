import { CAMPAIGN_CHAPTERS } from './campaign.js';

export const BIOPOD_POS = { x: 0, z: 0, radius: 3.4 };

export function getChapter(id) {
  return CAMPAIGN_CHAPTERS.find((c) => c.id === id) || CAMPAIGN_CHAPTERS[0];
}

export function getSectorAt(chapter, x) {
  for (const s of chapter.sectors) {
    if (x >= s.minX && x < s.maxX) return s;
  }
  return chapter.sectors[0];
}
