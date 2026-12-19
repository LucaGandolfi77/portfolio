/** Labels like «Prima persona · B» name a key; on a touch screen the key means nothing. */
export function withKey(label: string, key: string, touch: boolean): string {
  return touch ? label : `${label} · ${key}`;
}
/** True when the page runs with the touch controls (TouchControls adds the class). */
export const touchScreen = (): boolean =>
  typeof document !== 'undefined' && document.body.classList.contains('is-touch');
