/* Soundscape Studio 3D — pure mix, preset and timer logic (no DOM, testable) */
import {
  DEFAULT_SETTINGS, DEFAULT_TIMER_MINUTES, LAYERS, LAYER_IDS, MAX_SAVED_MIXES,
  PRESETS, PRESET_IDS, TIMER_DURATIONS
} from './config.js';

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function clampVolume(value, fallback = 0.7) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(clamp(n, 0, 1) * 100) / 100;
}

export function clampMaster(value) {
  return clampVolume(value, DEFAULT_SETTINGS.master);
}

export function clampEq(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round(clamp(n, -12, 12));
}

export function clampPan(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round(clamp(n, -1, 1) * 100) / 100;
}

export function normalizeTimerMinutes(value) {
  const n = Number(value);
  if (TIMER_DURATIONS.includes(n)) return n;
  return DEFAULT_TIMER_MINUTES;
}

export function defaultLayers() {
  const out = {};
  for (const layer of LAYERS) out[layer.id] = { on: false, volume: layer.defaultVolume };
  return out;
}

export function normalizeLayers(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = {};
  for (const layer of LAYERS) {
    const entry = src[layer.id];
    if (entry && typeof entry === 'object') {
      out[layer.id] = {
        on: Boolean(entry.on),
        volume: clampVolume(entry.volume, layer.defaultVolume)
      };
    } else if (typeof entry === 'number') {
      // legacy shape: numeric volume means the layer is enabled
      out[layer.id] = { on: entry > 0, volume: clampVolume(entry, layer.defaultVolume) };
    } else {
      out[layer.id] = { on: false, volume: layer.defaultVolume };
    }
  }
  return out;
}

export function normalizeSettings(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    master: clampMaster(src.master),
    bass: clampEq(src.bass),
    treble: clampEq(src.treble),
    pan: clampPan(src.pan),
    timerMinutes: normalizeTimerMinutes(src.timerMinutes),
    layers: normalizeLayers(src.layers)
  };
}

export function getLayer(id) {
  return LAYERS.find((l) => l.id === id) || null;
}

export function getPreset(id) {
  return PRESETS.find((p) => p.id === id) || null;
}

export function activeLayerIds(layers) {
  const norm = normalizeLayers(layers);
  return LAYER_IDS.filter((id) => norm[id].on && norm[id].volume > 0);
}

export function hasActiveLayer(layers) {
  return activeLayerIds(layers).length > 0;
}

export function mixLayersFromPreset(presetId) {
  const preset = getPreset(presetId);
  const base = defaultLayers();
  if (!preset) return base;
  for (const layer of LAYERS) {
    const volume = preset.layers[layer.id];
    if (volume != null && Number(volume) > 0) {
      base[layer.id] = { on: true, volume: clampVolume(volume, layer.defaultVolume) };
    }
  }
  return base;
}

export function applyPresetToSettings(settings, presetId) {
  const current = normalizeSettings(settings);
  const preset = getPreset(presetId);
  if (!preset) return current;
  const layers = normalizeLayers(current.layers);
  for (const layer of LAYERS) {
    const volume = preset.layers[layer.id];
    if (volume != null && Number(volume) > 0) {
      layers[layer.id] = { on: true, volume: clampVolume(volume, layer.defaultVolume) };
    } else {
      layers[layer.id] = { on: false, volume: layers[layer.id].volume };
    }
  }
  return { ...current, layers };
}

export function toggleLayerInSettings(settings, layerId, force) {
  const current = normalizeSettings(settings);
  const layer = getLayer(layerId);
  if (!layer) return current;
  const entry = current.layers[layerId];
  const nextOn = force === undefined ? !entry.on : Boolean(force);
  current.layers = {
    ...current.layers,
    [layerId]: {
      on: nextOn,
      volume: nextOn && entry.volume < 0.05 ? layer.defaultVolume : entry.volume
    }
  };
  return current;
}

export function setLayerVolumeInSettings(settings, layerId, volume) {
  const current = normalizeSettings(settings);
  const layer = getLayer(layerId);
  if (!layer) return current;
  const entry = current.layers[layerId];
  current.layers = {
    ...current.layers,
    [layerId]: {
      on: current.layers[layerId].on || Number(volume) > 0,
      volume: clampVolume(volume, layer.defaultVolume)
    }
  };
  return current;
}

export function snapshotMix(settings) {
  const s = normalizeSettings(settings);
  const layers = {};
  for (const id of LAYER_IDS) layers[id] = { on: s.layers[id].on, volume: s.layers[id].volume };
  return { master: s.master, bass: s.bass, treble: s.treble, pan: s.pan, layers };
}

export function normalizeMix(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const s = normalizeSettings(src);
  return snapshotMix(s);
}

export function sanitizeMixName(raw, fallback = '') {
  const cleaned = String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
  return cleaned || fallback;
}

export function normalizeSavedMix(raw, index = 0) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const name = sanitizeMixName(src.name, `Mix ${index + 1}`);
  const mix = normalizeMix(src);
  return {
    id: typeof src.id === 'string' && src.id.trim() ? src.id.trim().slice(0, 64) : `mix-${index + 1}`,
    name,
    createdAt: Number.isFinite(Number(src.createdAt)) ? Number(src.createdAt) : Date.now(),
    ...mix
  };
}

export function mixFromSettings(settings) {
  return snapshotMix(settings);
}

export function appliesToSettings(settings, mix) {
  const current = normalizeSettings(settings);
  const normalized = normalizeMix(mix);
  return { ...current, ...normalized };
}

export function matchPresetId(settings) {
  const current = normalizeSettings(settings);
  const active = activeLayerIds(current.layers);
  for (const preset of PRESETS) {
    const pLayers = normalizeLayers(mixLayersFromPreset(preset.id));
    const pActive = activeLayerIds(pLayers);
    if (pActive.length !== active.length) continue;
    let same = true;
    for (const id of active) {
      if (!pActive.includes(id)) { same = false; break; }
      if (Math.abs(pLayers[id].volume - current.layers[id].volume) > 0.03) { same = false; break; }
    }
    if (same) return preset.id;
  }
  return null;
}

/* ------------------------------------------------------------------ timer (pure, timestamp based) */

export function createTimer(minutes = DEFAULT_TIMER_MINUTES) {
  const m = normalizeTimerMinutes(minutes);
  const durationMs = m * 60000;
  return { minutes: m, durationMs, remainingMs: durationMs, status: 'idle', endAt: null };
}

export function setTimerMinutes(timer, minutes) {
  const fresh = createTimer(minutes);
  Object.assign(timer, fresh);
  return timer;
}

export function startTimer(timer, now) {
  if (timer.status === 'running') return false;
  if (timer.status === 'done' || timer.remainingMs <= 0) {
    timer.remainingMs = timer.durationMs;
  }
  timer.status = 'running';
  timer.endAt = now + timer.remainingMs;
  return true;
}

export function pauseTimer(timer, now) {
  if (timer.status !== 'running') return false;
  timer.remainingMs = Math.max(0, timer.endAt - now);
  timer.endAt = null;
  if (timer.remainingMs <= 0) {
    timer.status = 'done';
    timer.remainingMs = 0;
  } else {
    timer.status = 'paused';
  }
  return true;
}

export function resetTimer(timer) {
  timer.remainingMs = timer.durationMs;
  timer.status = 'idle';
  timer.endAt = null;
  return timer;
}

export function tickTimer(timer, now) {
  if (timer.status !== 'running') return { changed: false, completed: false };
  const remaining = Math.max(0, timer.endAt - now);
  const changed = remaining !== timer.remainingMs;
  timer.remainingMs = remaining;
  if (remaining <= 0) {
    timer.status = 'done';
    timer.endAt = null;
    return { changed: true, completed: true };
  }
  return { changed, completed: false };
}

export function timerProgress(timer) {
  if (!timer || !timer.durationMs) return 0;
  return clamp(1 - timer.remainingMs / timer.durationMs, 0, 1);
}

export function formatTimer(ms) {
  const total = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function synthEnergy(playing, layers, time = 0) {
  const active = activeLayerIds(layers).map((id) => normalizeLayers(layers)[id].volume);
  if (!playing || !active.length) return 0.06;
  const avg = active.reduce((a, b) => a + b, 0) / active.length;
  const wave = 0.5 + 0.5 * Math.sin(time * 2.1) * Math.sin(time * 0.7 + 1.3);
  return clamp(0.2 + avg * 0.5 + wave * 0.18 * avg, 0, 1);
}

export { LAYERS, LAYER_IDS, PRESETS, PRESET_IDS, TIMER_DURATIONS, DEFAULT_TIMER_MINUTES, MAX_SAVED_MIXES };
