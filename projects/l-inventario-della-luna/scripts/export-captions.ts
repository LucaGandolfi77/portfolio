import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileScreenplay } from '../src/data/compileScreenplay';
import { captionsToSrt } from '../src/subtitles/srt';
import type { CameraCuesData, ScreenplayData } from '../src/data/types';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function readJson<T>(relativePath: string): T {
  return JSON.parse(readFileSync(path.join(root, relativePath), 'utf8')) as T;
}

const screenplay = readJson<ScreenplayData>('src/data/screenplay.json');
const cues = readJson<CameraCuesData>('src/data/camera-cues.json');
const film = compileScreenplay(screenplay, cues);

const captionsPayload = {
  language: 'it',
  title: film.title,
  subtitle: film.subtitle,
  generatedFrom: 'src/data/screenplay.json',
  duration: film.duration,
  captions: film.captions,
};

const captionsPath = path.join(root, 'src/subtitles/captions.it.json');
mkdirSync(path.dirname(captionsPath), { recursive: true });
writeFileSync(captionsPath, `${JSON.stringify(captionsPayload, null, 2)}\n`, 'utf8');

const srtPath = path.join(root, 'public/assets/captions.it.srt');
mkdirSync(path.dirname(srtPath), { recursive: true });
writeFileSync(srtPath, captionsToSrt(film.captions), 'utf8');

/* Traduzione inglese: i testi vivono in captions.en.json e vengono riallineati
   ai nuovi tempi della sceneggiatura, mantenendo le traduzioni esistenti. */
const enPath = path.join(root, 'src/subtitles/captions.en.json');
if (existsSync(enPath)) {
  const previous = readJson<{
    subtitle?: string;
    captions?: Array<{ speaker?: string; text?: string; source?: string }>;
  }>('src/subtitles/captions.en.json');
  const prev = previous.captions ?? [];
  if (prev.length !== film.captions.length) {
    throw new Error(
      `captions.en.json ha ${prev.length} sottotitoli ma il film ne ha ${film.captions.length}: aggiorna le traduzioni inglesi.`,
    );
  }
  // ogni traduzione ricorda la battuta italiana da cui viene: se il copione
  // cambia, la build si ferma invece di mettere un testo vecchio su una battuta nuova
  const stale = film.captions
    .map((caption, index) => (prev[index]?.source === caption.text ? -1 : index))
    .filter((index) => index >= 0);
  if (stale.length) {
    throw new Error(
      `captions.en.json: ${stale.length} traduzioni non corrispondono più al copione (sottotitoli ${stale.slice(0, 12).join(', ')}${stale.length > 12 ? ', …' : ''}). Traducile e aggiorna il campo "source".`,
    );
  }
  const enCaptions = film.captions.map((caption, index) => {
    const old = prev[index];
    if (!old || typeof old.text !== 'string' || old.text.trim().length === 0) {
      throw new Error(`Traduzione inglese mancante per il sottotitolo ${index}.`);
    }
    return { ...caption, text: old.text, source: caption.text };
  });
  const enPayload = {
    language: 'en',
    title: film.title,
    subtitle: previous.subtitle ?? "Astolfo's journey in six acts (and a return)",
    generatedFrom: 'src/subtitles/captions.en.json',
    duration: film.duration,
    captions: enCaptions,
  };
  writeFileSync(enPath, `${JSON.stringify(enPayload, null, 2)}\n`, 'utf8');
  const enSrtPath = path.join(root, 'public/assets/captions.en.srt');
  writeFileSync(enSrtPath, captionsToSrt(enCaptions), 'utf8');
  console.log(`EN — ${enCaptions.length} sottotitoli → captions.en.json + captions.en.srt`);
}

const minutes = Math.floor(film.duration / 60);
const seconds = Math.round(film.duration % 60);
console.log(
  `L'INVENTARIO DELLA LUNA — ${film.captions.length} sottotitoli · durata ${minutes}:${String(seconds).padStart(2, '0')}`,
);

for (const act of film.acts) {
  const actMinutes = Math.floor(act.duration / 60);
  const actSeconds = Math.round(act.duration % 60);
  console.log(`  ${act.number}: ${actMinutes}:${String(actSeconds).padStart(2, '0')}`);
}

if (film.duration < 480 || film.duration > 900) {
  console.warn(
    `ATTENZIONE: durata ${film.duration.toFixed(1)}s fuori dall'intervallo richiesto (480–900s).`,
  );
}
