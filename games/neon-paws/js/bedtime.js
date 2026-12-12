/* Bedtime story: Dot reads one of the dream-stories slowly, then a soft lullaby plays until the timer ends. Pure state machine (no DOM, no audio):
   the screen (bedtimeui.js) gives it time and draws what it says. The story is the same picture-book text as the dream, read at a sleepy pace. */
import { COLLECTIBLE, beatsOf } from './dreams.js';
import { FABLE_IDS, storyId, isFable, fableOf, fableBeats, titleKey as fableTitle } from './fables.js';

export const STORY_IDS = ['prologue', ...COLLECTIBLE, ...FABLE_IDS.map(storyId)];
/** The key of a story's title (a dream or a fable). */
export const storyTitleKey = (id) => (isFable(id) ? fableTitle(fableOf(id)) : `dream.${STORY_IDS.includes(id) ? id : 'prologue'}.title`);
export const MINUTES = [10, 20, 30, 0];                       // 0: only the story, then goodnight
export const LULL_AFTER = 45;                                  // seconds of lullaby after a story when no timer is set
export const FADE_SECS = 75;                                   // the last seconds fade the sound out
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** How long a beat stays on the page: slow, about a breath per word. */
export const holdFor = (text = '', quote = false) => clamp(5 + String(text).length * 0.12 + (quote ? 3 : 0), 7, 26);

/** The beats of a story with their text and hold time. textOf(key) -> string. */
export function planStory(id, textOf) {
  const beats = isFable(id) ? fableBeats(fableOf(id)) : beatsOf(STORY_IDS.includes(id) ? id : 'prologue');
  return beats.map((b) => { const text = textOf(b.key) || ''; return { key: b.key, kind: b.kind, text, credit: isFable(id) && b.kind === 'quote' ? textOf('fable.credit') : b.credit || '', hold: holdFor(text, b.kind === 'quote') }; });
}
export const storySeconds = (beats) => beats.reduce((s, b) => s + b.hold, 0);
/** The full length of the evening in seconds: the timer, but never shorter than the story plus a little lullaby. */
export const totalSeconds = (beats, minutes) => { const st = storySeconds(beats); return minutes > 0 ? Math.max(minutes * 60, st + 30) : st + LULL_AFTER; };

export function createBedtime(beats, minutes = 20) {
  const total = totalSeconds(beats, minutes), story = storySeconds(beats);
  const q = { t: 0, total, story, beats, done: false };
  q.step = (dt) => { if (!q.done) { q.t = Math.min(total, q.t + Math.max(0, dt)); if (q.t >= total) q.done = true; } return q; };
  q.phase = () => (q.done ? 'done' : q.t < story ? 'story' : 'lull');
  q.index = () => { let a = 0; for (let i = 0; i < beats.length; i++) { a += beats[i].hold; if (q.t < a) return i; } return -1; };
  /** 0 (bright) .. 1 (black): the room darkens slowly all evening, and is dark at the end. */
  q.dim = () => (q.done ? 1 : clamp(0.1 + 0.8 * Math.pow(q.t / total, 0.8), 0, 0.97));
  /** 1 .. 0: the sound fades out over the last seconds. */
  q.volume = () => (q.done ? 0 : clamp((total - q.t) / FADE_SECS, 0, 1));
  q.remaining = () => Math.max(0, Math.ceil(total - q.t));
  q.skip = () => { q.t = total; q.done = true; return q; };
  return q;
}
