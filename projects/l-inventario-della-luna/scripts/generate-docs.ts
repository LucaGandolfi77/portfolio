import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileScreenplay } from '../src/data/compileScreenplay';
import { ENVIRONMENT_LABELS } from '../src/data/roster';
import type { CameraShotData, CameraCuesData, ScreenplayData, VecSpec } from '../src/data/types';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = <T>(relative: string): T =>
  JSON.parse(readFileSync(path.join(root, relative), 'utf8')) as T;

const screenplay = readJson<ScreenplayData>('src/data/screenplay.json');
const cues = readJson<CameraCuesData>('src/data/camera-cues.json');
const film = compileScreenplay(screenplay, cues);

const tc = (seconds: number): string => {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

const vecLabel = (spec: VecSpec): string => {
  if (Array.isArray(spec)) return `[${spec.join(', ')}]`;
  if (typeof spec === 'string') return spec;
  return `${spec.character}${spec.offset ? ` + [${spec.offset.join(', ')}]` : ''}`;
};

mkdirSync(path.join(root, 'docs'), { recursive: true });

// ---------------------------------------------------------------- screenplay
const lines: string[] = [];
lines.push(`# ${film.title}`, '', `*${film.subtitle}*`, '');
lines.push(`Durata: **${tc(film.duration)}** · ${film.captions.length} sottotitoli · ${film.beats.length} scene · ${film.beats.reduce((n, beat) => n + beat.shots.length, 0)} inquadrature · ${film.acts.length} atti.`, '');
lines.push('> Documento generato da `src/data/screenplay.json` con `npm run docs`. Non modificare a mano.', '');

for (const act of screenplay.acts) {
  const compiledAct = film.acts.find((a) => a.id === act.id)!;
  lines.push(`## ${act.number} — ${act.title}`, '');
  lines.push(`*${ENVIRONMENT_LABELS[act.scene]} · ${tc(compiledAct.start)} → ${tc(compiledAct.end)} (${compiledAct.duration.toFixed(1)}s)*`, '');
  for (const beat of act.beats) {
    const compiled = film.beats.find((b) => b.id === beat.id)!;
    const scene = beat.scene ?? act.scene;
    lines.push(`### ${tc(compiled.start)} · ${beat.id}`, '');
    lines.push(`**Ambiente:** ${ENVIRONMENT_LABELS[scene]} · **Telecamera:** \`${beat.camera}\` · **Durata:** ${compiled.duration.toFixed(1)}s`, '');
    for (const line of beat.dialogue ?? []) {
      lines.push(`- **${line.speaker}:** «${line.text}»`);
    }
    if (beat.dialogue?.length) lines.push('');
    if (beat.sfx?.length) {
      lines.push(`*Suoni:* ${beat.sfx.map((s) => `${s.at.toFixed(1)}s ${s.name}`).join(' · ')}`, '');
    }
  }
}
writeFileSync(path.join(root, 'docs', 'screenplay.md'), `${lines.join('\n')}\n`, 'utf8');

// ---------------------------------------------------------------- storyboard
/** Vertical FOV → focal length on a full-frame (24 mm tall) sensor. */
const lensMm = (fov: number): number => Math.round(12 / Math.tan(((fov * Math.PI) / 180) / 2));
const movement = (shot: CameraShotData): string => {
  if (!shot.positionTo && !shot.targetTo) return 'fisso';
  if (shot.positionTo && !shot.targetTo) return 'carrello';
  if (!shot.positionTo && shot.targetTo) return 'panoramica';
  return 'carrello + panoramica';
};
const sb: string[] = [];
sb.push(`# ${film.title} — Shot list`, '');
const totalShots = film.beats.reduce((sum, beat) => sum + beat.shots.length, 0);
sb.push(
  `Una riga per inquadratura montata (${totalShots} inquadrature in ${film.beats.length} beat). Obiettivo in mm equivalenti full frame. Generato da \`npm run docs\`.`,
  '',
  'Regole: la camera si muove solo se il movimento ha un motivo (un personaggio che arriva, una promessa, un carro che scende); i dialoghi sono coperti a camera ferma, con campo e controcampo sullo stesso lato dell\'asse. Il «respiro a mano» è spento ovunque: resta solo la scossa motivata (tempesta, atterraggio).',
  '',
);
sb.push('| # | Timecode | Beat | Camera | Taglio | Obiettivo | Movimento | Perché |', '|---|---|---|---|---|---|---|---|');
let shotIndex = 0;
for (const beat of film.beats) {
  for (const segment of beat.shots) {
    shotIndex += 1;
    const shot = cues.shots[segment.camera];
    const fov = shot.fov ?? 40;
    const why = (shot.note ?? '').replace(/\|/g, '/');
    sb.push(
      `| ${shotIndex} | ${tc(segment.start)}–${tc(segment.end)} | \`${beat.id}\` | \`${segment.camera}\` | ${shot.size ?? '—'} | ${lensMm(fov)} mm (${fov}°) | ${movement(shot)}${shot.shake ? ', scossa' : ''} | ${why} |`,
    );
  }
}
sb.push('', '## Dettaglio telecamere', '');
for (const [id, shot] of Object.entries(cues.shots)) {
  sb.push(
    `- **${id}** (${shot.environment}) — da ${vecLabel(shot.position)}${shot.positionTo ? ` → ${vecLabel(shot.positionTo)}` : ''}; guarda ${vecLabel(shot.target)}${shot.targetTo ? ` → ${vecLabel(shot.targetTo)}` : ''}; ${lensMm(shot.fov ?? 40)} mm${shot.shake ? `; scossa ${shot.shake}` : ''}${shot.faceLight !== undefined ? `; luce volto ${shot.faceLight}` : ''}.`,
  );
}
writeFileSync(path.join(root, 'docs', 'storyboard.md'), `${sb.join('\n')}\n`, 'utf8');

console.log(`Docs generati: docs/screenplay.md, docs/storyboard.md (${film.beats.length} scene, ${film.beats.reduce((n, beat) => n + beat.shots.length, 0)} inquadrature, ${film.captions.length} battute).`);
