import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileScreenplay, validateFilm } from '../src/data/compileScreenplay';
import { ENVIRONMENT_ROSTER } from '../src/data/roster';
import { estimateSpokenDuration } from '../src/data/voices';
import type { CameraCuesData, ScreenplayData } from '../src/data/types';

const root = path.resolve(__dirname, '..');
const screenplay = JSON.parse(
  readFileSync(path.join(root, 'src/data/screenplay.json'), 'utf8'),
) as ScreenplayData;
const cues = JSON.parse(
  readFileSync(path.join(root, 'src/data/camera-cues.json'), 'utf8'),
) as CameraCuesData;

const film = compileScreenplay(screenplay, cues);
const allText = film.dialogue.map((line) => line.text);

describe('timeline e sceneggiatura', () => {
  it('compila senza errori di validazione', () => {
    expect(validateFilm(film)).toEqual([]);
  });

  it('ha sei atti e una durata da cortometraggio (8–15 minuti)', () => {
    expect(film.acts).toHaveLength(6);
    expect(film.duration).toBeGreaterThanOrEqual(480);
    expect(film.duration).toBeLessThanOrEqual(900);
    expect(film.stages.length).toBeGreaterThanOrEqual(7);
  });

  it('copre ogni istante senza buchi tra gli atti', () => {
    let cursor = 0;
    for (const act of film.acts) {
      expect(act.start).toBeCloseTo(cursor, 3);
      expect(act.end).toBeGreaterThan(act.start);
      cursor = act.end;
    }
    expect(cursor).toBeCloseTo(film.duration, 3);
  });

  it('attraversa tutti gli ambienti del viaggio di Astolfo', () => {
    const kinds = new Set(film.stages.map((stage) => stage.kind));
    for (const kind of [
      'valley',
      'ascent',
      'archive',
      'shore',
      'sea',
      'carnival',
      'dawn',
    ] as const) {
      expect(kinds.has(kind), `ambiente mancante: ${kind}`).toBe(true);
    }
  });

  it('contiene i momenti e le battute originali portanti', () => {
    const has = (fragment: string) =>
      allText.some((text) => text.toLowerCase().includes(fragment.toLowerCase()));
    expect(has('Non si alzi: tanto io sono già per terra.')).toBe(true);
    expect(has('lasciato su un muretto, a nove anni')).toBe(true);
    expect(has('Vado a chiedere se fanno i resi.')).toBe(true);
    expect(has('Nessuno sale mai per un bottone.')).toBe(true);
    expect(has('Ogni cosa persa pesa.')).toBe(true);
    expect(has('Una promessa pesa più di un armadio.')).toBe(true);
    expect(has('In fondo al mare. Lo abbiamo perso.')).toBe(true);
    expect(has('Però niente esce da qui senza qualcosa in cambio.')).toBe(true);
    expect(has('Lasciato su un muretto. Mai aperto.')).toBe(true);
    expect(has('Non mi chieda che cosa ho perso io. Non è in catalogo.')).toBe(true);
    expect(has('Diventa acqua.')).toBe(true);
    expect(has('Io resto qui. Qualcuno deve credere che torni.')).toBe(true);
    expect(has('Ti chiamerò... Lume.')).toBe(true);
    expect(has('questa la tengo')).toBe(true);
    expect(has('Esaurito')).toBe(true);
    expect(has('Orlando non l\'ha perso. L\'ha speso.')).toBe(true);
    expect(has('Me lo invento.')).toBe(true);
    expect(has('Le canzoni non valgono niente.')).toBe(true);
    expect(has('Appunto.')).toBe(true);
    expect(has('Tu sei il primo che lascia qualcosa.')).toBe(true);
    expect(has('Senno nuovo. Da bere fresco.')).toBe(true);
    expect(has('Sei ancora matto?')).toBe(true);
    expect(has('Meno male.')).toBe(true);
    expect(has('Guardatevi le mani. Di solito è lì.')).toBe(true);
    expect(has('Vuol dire che l\'avete usata bene.')).toBe(true);
    expect(has('Buongiorno, Terra. Buongiorno, Luna. A domani.')).toBe(true);
    expect(film.dialogue.length).toBeGreaterThanOrEqual(200);
  });

  it('rivela una sola volta che il senno è stato speso', () => {
    const spent = allText.filter((text) => /l'ha speso/i.test(text));
    expect(spent).toHaveLength(1);
  });

  it('dà alle voci lente una finestra più lunga', () => {
    const text = 'Una frase di prova con otto parole esatte.';
    expect(estimateSpokenDuration(text, 'DIMENTICATORE')).toBeGreaterThan(
      estimateSpokenDuration(text, 'ASTOLFO'),
    );
    for (const line of film.dialogue) {
      expect(line.end - line.start).toBeGreaterThanOrEqual(
        estimateSpokenDuration(line.text, line.speaker) - 0.001,
      );
    }
  });

  it('struttura il finale: vaso piantato e ultimo saluto', () => {
    const vaso = film.beats.find((beat) => beat.id === 'a6_09_vaso');
    const addio = film.beats.find((beat) => beat.id === 'a6_10_addio');
    const lastLine = film.dialogue[film.dialogue.length - 1];
    expect(vaso).toBeDefined();
    expect(addio).toBeDefined();
    expect(lastLine.text).toBe('Buongiorno, Terra. Buongiorno, Luna. A domani.');
    expect(lastLine.start).toBeGreaterThanOrEqual(addio!.start);
    expect(addio!.end).toBeCloseTo(film.duration, 3);
  });

  it('produce una battuta per ogni riga sottotitolata', () => {
    expect(film.captions).toHaveLength(film.dialogue.length);
    film.dialogue.forEach((line, index) => {
      const caption = film.captions[index];
      expect(caption.speaker).toBe(line.speaker);
      expect(caption.text).toBe(line.text);
      expect(caption.start).toBeCloseTo(line.start, 3);
      expect(caption.end).toBeCloseTo(line.end, 3);
    });
  });

  it('non sovrappone i sottotitoli e non supera la durata', () => {
    for (let index = 1; index < film.captions.length; index += 1) {
      expect(film.captions[index].start).toBeGreaterThanOrEqual(
        film.captions[index - 1].end - 0.001,
      );
    }
    for (const caption of film.captions) {
      expect(caption.end).toBeLessThanOrEqual(film.duration + 0.001);
    }
  });

  it('usa telecamere esistenti e ambienti coerenti per ogni beat', () => {
    for (const beat of film.beats) {
      const shot = cues.shots[beat.camera];
      expect(shot, `telecamera mancante: ${beat.camera}`).toBeDefined();
      expect(shot.environment).toBe(beat.scene);
      const roster = ENVIRONMENT_ROSTER[beat.scene];
      expect(roster.length).toBeGreaterThan(0);
    }
  });

  it('ha azioni valide solo su personaggi presenti nell’ambiente', () => {
    for (const action of film.actions) {
      const stage = film.stages.find((item) => item.id === action.stageId);
      expect(stage).toBeDefined();
      expect(ENVIRONMENT_ROSTER[stage!.kind]).toContain(action.character);
    }
  });

  it('batte i colpi di remo quando la pala entra in acqua (Sea.ts: sin(3.3 t))', () => {
    const strokes = film.sfx.filter((event) => event.name === 'row');
    expect(strokes.length).toBeGreaterThan(10);
    for (const stroke of strokes) {
      expect(Math.abs(Math.sin(stroke.time * 3.3))).toBeLessThan(0.01);
      expect(Math.cos(stroke.time * 3.3)).toBeLessThan(0);
    }
  });

  it('ogni inquadratura usata ha taglio e motivazione nella shot list', () => {
    const used = new Set(film.beats.flatMap((beat) => beat.shots.map((shot) => shot.camera)));
    for (const name of used) {
      expect(cues.shots[name].size, `taglio mancante: ${name}`).toBeTruthy();
      expect(cues.shots[name].note, `motivazione mancante: ${name}`).toBeTruthy();
    }
  });
});
