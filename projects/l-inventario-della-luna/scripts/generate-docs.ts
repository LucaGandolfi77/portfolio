import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileScreenplay } from '../src/data/compileScreenplay';
import { ENVIRONMENT_LABELS } from '../src/data/roster';
import type { CameraCuesData, ScreenplayData, VecSpec } from '../src/data/types';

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
lines.push(`Durata: **${tc(film.duration)}** · ${film.captions.length} sottotitoli · ${film.beats.length} inquadrature · ${film.acts.length} atti.`, '');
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
const sb: string[] = [];
sb.push(`# ${film.title} — Storyboard tecnico`, '');
sb.push(`Una riga per inquadratura (${film.beats.length} beat, ${film.stages.length} stage). Generato da \`npm run docs\`.`, '');
sb.push('| # | Atto | Timecode | Beat | Ambiente | Telecamera | Movimento / FOV | Battute |', '|---|---|---|---|---|---|---|---|');
film.beats.forEach((beat, index) => {
  const shot = cues.shots[beat.camera];
  const move = shot.positionTo || shot.targetTo ? 'movimento' : 'fisso';
  sb.push(
    `| ${index + 1} | ${beat.actId} | ${tc(beat.start)}–${tc(beat.end)} | \`${beat.id}\` | ${beat.scene} | \`${beat.camera}\` | ${move}, ${shot.fov ?? 40}° | ${film.dialogue.filter((d) => d.beatId === beat.id).length} |`,
  );
});
sb.push('', '## Dettaglio telecamere', '');
for (const [id, shot] of Object.entries(cues.shots)) {
  sb.push(
    `- **${id}** (${shot.environment}) — da ${vecLabel(shot.position)}${shot.positionTo ? ` → ${vecLabel(shot.positionTo)}` : ''}; guarda ${vecLabel(shot.target)}${shot.targetTo ? ` → ${vecLabel(shot.targetTo)}` : ''}; FOV ${shot.fov ?? 40}°${shot.shake ? `; shake ${shot.shake}` : ''}.`,
  );
}
writeFileSync(path.join(root, 'docs', 'storyboard.md'), `${sb.join('\n')}\n`, 'utf8');

console.log(`Docs generati: docs/screenplay.md, docs/storyboard.md (${film.beats.length} inquadrature, ${film.captions.length} battute).`);
