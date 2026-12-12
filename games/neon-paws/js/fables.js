/* Six short fables of Aesop for the bedtime reader: four little beats and the moral. They are told in our own words (the old stories
   belong to everyone). Pure: ids and the keys of their texts. */
export const FABLES = [
  { id: 'hare', beats: 4 }, { id: 'grapes', beats: 4 }, { id: 'lion', beats: 4 }, { id: 'crow', beats: 4 }, { id: 'wind', beats: 4 }, { id: 'ant', beats: 4 },
];
export const FABLE_IDS = FABLES.map((f) => f.id);
export const STORY_PREFIX = 'fable:';
export const storyId = (id) => STORY_PREFIX + id;
export const isFable = (storyKey) => typeof storyKey === 'string' && storyKey.startsWith(STORY_PREFIX) && FABLE_IDS.includes(storyKey.slice(STORY_PREFIX.length));
export const fableOf = (storyKey) => (isFable(storyKey) ? storyKey.slice(STORY_PREFIX.length) : null);
/** The beats of a fable as the reader wants them: { key, kind, credit } with the moral last, as a quote. */
export function fableBeats(id) {
  const f = FABLES.find((x) => x.id === id); if (!f) return [];
  return [...Array.from({ length: f.beats }, (_, i) => ({ n: i, kind: 'told', key: `fable.${id}.${i + 1}` })), { n: f.beats, kind: 'quote', key: `fable.${id}.moral`, credit: '' }];
}
export const titleKey = (id) => `fable.${id}.title`;
