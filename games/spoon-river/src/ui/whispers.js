/* Voices from the hill: standing near a stone not read yet, its opening line drifts by.
 * No name is given, so the pilgrimage keeps its mystery. */
import { MONUMENTS } from '../data/anthology.js';

const REACH = 6.5;
const DWELL = 0.7;   // seconds near the stone before it speaks
const PAUSE = 7;     // silence between two voices
const FORGET = 120;  // the same stone waits this long

export const firstLine = m => {
  // stage directions and editor's notes sit in [brackets]: they are nobody's voice
  const text = m.poem.replace(/\[[^\]]*\]/g, '').replace(/^\s*\w+ Voice:\s*/, '');
  const line = text.split('\n').map(s => s.trim()).find(s => s.length > 12) || '';
  return line.length > 90 ? `${line.slice(0, 87).replace(/\s+\S*$/, '').replace(/[\s,;:]+$/, '')}…` : line;
};

/** The nearest unread stone within reach that has not spoken lately. */
export function pickWhisper(x, z, isRead, spokenAt, now) {
  let best = null;
  let bestD = REACH;
  for (const m of MONUMENTS) {
    const d = Math.hypot(m.x - x, m.z - z);
    if (d < bestD && !isRead(m.id) && now - (spokenAt.get(m.id) ?? -Infinity) > FORGET) { best = m; bestD = d; }
  }
  return best;
}

export function createWhispers(state, audio) {
  const el = document.getElementById('whisper');
  const spokenAt = new Map();
  let now = 0;
  let near = null;
  let dwell = 0;
  let quietUntil = 3;
  let hideAt = 0;

  return {
    /** @param {{x:number,z:number}|null} pose null while a panel is open */
    update(dt, pose) {
      now += dt;
      if (hideAt && (now > hideAt || !pose)) { el.classList.remove('show'); hideAt = 0; }
      if (!pose || !state.whispers || now < quietUntil) { dwell = 0; return; }
      const m = pickWhisper(pose.x, pose.z, state.isRead, spokenAt, now);
      if (m?.id !== near?.id) { near = m; dwell = 0; }
      if (!m) return;
      dwell += dt;
      if (dwell < DWELL) return;
      const line = firstLine(m);
      spokenAt.set(m.id, now);
      quietUntil = now + PAUSE;
      hideAt = now + 5.5;
      el.textContent = `“${line}”`;
      el.classList.add('show');
      audio.whisper(m.x, m.z, Math.min(9, 3 + Math.round(line.length / 9)));
    },
  };
}
