import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PLATES, plateFor } from '../src/film/plates';
import { SPRITES } from '../src/film/sprites';
import { CHAPTERS } from '../src/film/timeline';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));

describe('SELF / NON-SELF — the painted body', () => {
  it('gives every shot a plate', () => {
    for (const chapter of CHAPTERS) {
      for (const shot of chapter.shots) {
        const plate = plateFor(chapter.id, shot.id);
        expect(plate, `${chapter.id}/${shot.id}`).not.toBeNull();
      }
    }
  });

  it('has bilingual titles and notes for every plate', () => {
    for (const plate of PLATES) {
      expect(plate.title.en.trim().length).toBeGreaterThan(0);
      expect(plate.title.it.trim().length).toBeGreaterThan(0);
      expect(plate.note.en.trim().length).toBeGreaterThan(0);
      expect(plate.note.it.trim().length).toBeGreaterThan(0);
      expect(plate.file.endsWith('.webp')).toBe(true);
    }
  });

  it('ships every plate and sprite on disk', () => {
    for (const plate of PLATES) {
      expect(existsSync(resolve(PUBLIC, plate.file)), plate.file).toBe(true);
    }
    for (const file of Object.values(SPRITES)) {
      expect(existsSync(resolve(PUBLIC, file)), file).toBe(true);
    }
  });
});
