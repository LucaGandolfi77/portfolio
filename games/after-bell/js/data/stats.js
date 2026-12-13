/* The five Social Stats. Points accumulate; levels unlock dialogue options, jobs, link ranks and combat perks. */
export const STAT_IDS = ['smarts', 'guts', 'charm', 'kindness', 'cool'];
export const STAT_THRESHOLDS = [0, 12, 32, 62, 105];       // points needed for level 1..5
export const STAT_ICON = { smarts: '📚', guts: '🔥', charm: '✨', kindness: '💛', cool: '😎' };
export const STAT_COLOR = { smarts: '#2f6fd6', guts: '#d9482b', charm: '#d6458f', kindness: '#e8a21a', cool: '#17a392' };
export const statLevel = (pts) => { let l = 1; for (let i = 0; i < STAT_THRESHOLDS.length; i++) if (pts >= STAT_THRESHOLDS[i]) l = i + 1; return l; };
export const statProgress = (pts) => {
  const l = statLevel(pts);
  if (l >= 5) return 1;
  const a = STAT_THRESHOLDS[l - 1], b = STAT_THRESHOLDS[l];
  return (pts - a) / (b - a);
};
export const emptyStats = () => ({ smarts: 3, guts: 2, charm: 2, kindness: 3, cool: 1 });
