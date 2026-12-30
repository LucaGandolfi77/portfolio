/* Matcha Gacha — versioned local save */
import { sanitizeState, newState } from './economy.js';

export const KEY = 'pf.matcha.save.v1';

function read(now) {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return newState(now);
    return sanitizeState(JSON.parse(raw), now);
  } catch (e) {
    return newState(now);
  }
}

export let state = read(Date.now());

export function save(persistNow = Date.now()) {
  try {
    state.lastSeen = persistNow;
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    return false;
  }
}

export function loadFresh(now = Date.now()) {
  state = read(now);
  return state;
}

export function replaceState(next) {
  state = next;
  return state;
}

export function clearSave(now = Date.now()) {
  state = newState(now);
  save(now);
  return state;
}
