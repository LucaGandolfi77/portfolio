import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_TIMER_MINUTES, LAYERS, LAYER_IDS, MAX_SAVED_MIXES, PRESETS, PRESET_IDS, TIMER_DURATIONS,
  activeLayerIds, applyPresetToSettings, appliesToSettings, clampEq, clampMaster, clampPan, clampVolume,
  createTimer, defaultLayers, formatTimer, getLayer, getPreset, hasActiveLayer, matchPresetId,
  mixFromSettings, mixLayersFromPreset, normalizeLayers, normalizeMix, normalizeSavedMix,
  normalizeSettings, normalizeTimerMinutes, pauseTimer, resetTimer, sanitizeMixName,
  setLayerVolumeInSettings, setTimerMinutes, snapshotMix, startTimer, synthEnergy, tickTimer,
  timerProgress, toggleLayerInSettings
} from '../js/model.js';

test('model: six ambient layers and eight curated presets are coherent', () => {
  assert.equal(LAYERS.length, 6);
  assert.deepEqual(LAYER_IDS, ['rain', 'forest', 'ocean', 'fire', 'night', 'stream']);
  assert.equal(PRESETS.length, 8);
  assert.equal(new Set(PRESET_IDS).size, 8);
  for (const layer of LAYERS) {
    assert.ok(layer.en && layer.it && layer.descEn && layer.descIt, layer.id);
    assert.ok(layer.icon && !/[\u{1F300}-\u{1FAFF}]/u.test(layer.icon), layer.id);
    assert.match(layer.color, /^#[0-9a-f]{6}$/i);
    assert.equal(layer.zone, `Zone${layer.id[0].toUpperCase()}${layer.id.slice(1)}`);
    assert.ok(layer.defaultVolume > 0 && layer.defaultVolume <= 1);
    assert.ok(getLayer(layer.id));
  }
  assert.equal(getLayer('nope'), null);
  for (const preset of PRESETS) {
    assert.ok(preset.nameEn && preset.nameIt && preset.descEn && preset.descIt, preset.id);
    const keys = Object.keys(preset.layers);
    assert.ok(keys.length >= 2 && keys.length <= 6, preset.id);
    for (const [id, vol] of Object.entries(preset.layers)) {
      assert.ok(LAYER_IDS.includes(id), `${preset.id} unknown layer ${id}`);
      assert.ok(vol > 0 && vol <= 1, `${preset.id} volume`);
    }
    assert.ok(getPreset(preset.id));
  }
  assert.equal(getPreset('nope'), null);
});

test('model: glass-garden preset uses all six layers and is the balanced default', () => {
  const layers = mixLayersFromPreset('glass-garden');
  assert.deepEqual(activeLayerIds(layers), LAYER_IDS);
  const settings = normalizeSettings({ layers });
  assert.equal(matchPresetId(settings), 'glass-garden');
  assert.equal(matchPresetId(normalizeSettings({})), null);
  assert.deepEqual(mixLayersFromPreset('nope'), defaultLayers());
});

test('model: clamps and normalization guard every value', () => {
  assert.equal(clampVolume(2), 1);
  assert.equal(clampVolume(-1), 0);
  assert.equal(clampVolume('x', 0.4), 0.4);
  assert.equal(clampVolume(0.456), 0.46);
  assert.equal(clampMaster(5), 1);
  assert.equal(clampEq(-40), -12);
  assert.equal(clampEq(40), 12);
  assert.equal(clampEq('x'), 0);
  assert.equal(clampPan(-4), -1);
  assert.equal(clampPan(4), 1);
  assert.equal(clampPan('x'), 0);
  assert.equal(normalizeTimerMinutes(25), 25);
  assert.equal(normalizeTimerMinutes(99), DEFAULT_TIMER_MINUTES);
  assert.equal(normalizeTimerMinutes('x'), 25);

  const layers = normalizeLayers({
    rain: { on: true, volume: 2 },
    forest: { on: 0, volume: 'x' },
    ocean: 0.5,
    fire: -3,
    night: null
  });
  assert.equal(layers.rain.on, true);
  assert.equal(layers.rain.volume, 1);
  assert.equal(layers.forest.on, false);
  assert.ok(layers.forest.volume >= 0 && layers.forest.volume <= 1);
  assert.equal(layers.ocean.on, true);
  assert.equal(layers.ocean.volume, 0.5);
  assert.equal(layers.fire.on, false);
  assert.equal(layers.fire.volume, 0);
  assert.equal(layers.night.on, false);
  assert.equal(layers.stream.on, false);

  const s = normalizeSettings({ master: 9, bass: -99, treble: 99, pan: 9, timerMinutes: 15, layers });
  assert.equal(s.master, 1);
  assert.equal(s.bass, -12);
  assert.equal(s.treble, 12);
  assert.equal(s.pan, 1);
  assert.equal(s.timerMinutes, 15);
  assert.deepEqual(normalizeSettings(null), normalizeSettings({}));
});

test('model: toggling and volume edits keep layer state consistent', () => {
  let settings = normalizeSettings({});
  assert.deepEqual(activeLayerIds(settings.layers), []);
  settings = toggleLayerInSettings(settings, 'rain');
  assert.equal(settings.layers.rain.on, true);
  assert.equal(settings.layers.rain.volume, 0.72);
  assert.deepEqual(activeLayerIds(settings.layers), ['rain']);
  settings = toggleLayerInSettings(settings, 'rain', false);
  assert.equal(settings.layers.rain.on, false);
  assert.equal(hasActiveLayer(settings.layers), false);
  // toggling only an unknown layer returns equivalent settings
  assert.deepEqual(toggleLayerInSettings(settings, 'nope'), settings);
  // volume above zero enables the layer
  settings = setLayerVolumeInSettings(normalizeSettings({}), 'rain', 0);
  assert.equal(settings.layers.rain.on, false);
  settings = setLayerVolumeInSettings(settings, 'rain', 0.4);
  assert.equal(settings.layers.rain.on, true);
  assert.equal(settings.layers.rain.volume, 0.4);
  settings = setLayerVolumeInSettings(settings, 'rain', 0);
  assert.equal(settings.layers.rain.volume, 0);
  assert.deepEqual(activeLayerIds(settings.layers), []);
  assert.deepEqual(setLayerVolumeInSettings(settings, 'nope', 1), settings);
});

test('model: presets replace the active set while preserving unused volumes', () => {
  let settings = normalizeSettings({});
  settings = setLayerVolumeInSettings(settings, 'rain', 0.9);
  settings = applyPresetToSettings(settings, 'forest-morning');
  assert.deepEqual(activeLayerIds(settings.layers), ['forest', 'stream']);
  assert.equal(settings.layers.forest.volume, 0.7);
  assert.equal(settings.layers.stream.volume, 0.35);
  assert.equal(settings.layers.rain.on, false);
  assert.equal(settings.layers.rain.volume, 0.9);
  assert.equal(matchPresetId(settings), 'forest-morning');
  assert.deepEqual(applyPresetToSettings(settings, 'nope'), settings);
});

test('model: mix snapshots, sanitization and applying saved mixes', () => {
  let settings = applyPresetToSettings(normalizeSettings({ master: 0.6, bass: 3, pan: -0.5 }), 'campfire');
  const snap = snapshotMix(settings);
  assert.equal(snap.master, 0.6);
  assert.equal(snap.bass, 3);
  assert.equal(snap.treble, 0);
  assert.equal(snap.pan, -0.5);
  assert.equal(snap.layers.fire.on, true);
  const mix = normalizeMix({ ...snap, layers: { fire: { on: true, volume: 4 } } });
  assert.equal(mix.layers.fire.volume, 1);
  assert.equal(mix.layers.rain.on, false);

  const applied = appliesToSettings(normalizeSettings({ master: 0.2 }), mix);
  assert.equal(applied.master, 0.6);
  assert.equal(applied.layers.fire.on, true);
  assert.equal(applied.layers.rain.on, false);
  assert.equal(matchPresetId(applied), null);

  assert.equal(sanitizeMixName('  My   quiet\tmix  '), 'My quiet mix');
  assert.equal(sanitizeMixName('', 'Fallback'), 'Fallback');
  assert.equal(sanitizeMixName('x'.repeat(80)).length, 40);
  const saved = normalizeSavedMix({ name: '  Evening  ', master: 9, bass: 2, layers: { rain: { on: true, volume: 0.5 } }, id: 'abc', createdAt: 123 }, 0);
  assert.equal(saved.name, 'Evening');
  assert.equal(saved.id, 'abc');
  assert.equal(saved.createdAt, 123);
  assert.equal(saved.master, 1);
  assert.equal(saved.layers.rain.on, true);
  assert.equal(saved.layers.rain.volume, 0.5);
  const fallback = normalizeSavedMix(null, 2);
  assert.equal(fallback.name, 'Mix 3');
  assert.equal(fallback.id, 'mix-3');
  assert.deepEqual(normalizeMix(mixFromSettings(settings)), snapshotMix(settings));
});

test('model: timer is timestamp based with start, pause, resume, reset and completion', () => {
  assert.deepEqual(TIMER_DURATIONS, [5, 15, 25, 50]);
  const timer = createTimer(25);
  assert.equal(timer.status, 'idle');
  assert.equal(timer.durationMs, 25 * 60000);
  assert.equal(timer.remainingMs, timer.durationMs);
  assert.equal(timerProgress(timer), 0);
  assert.equal(formatTimer(timer.remainingMs), '25:00');

  assert.equal(startTimer(timer, 1000), true);
  assert.equal(timer.status, 'running');
  assert.equal(timer.endAt, 1000 + 25 * 60000);
  assert.equal(startTimer(timer, 1500), false);
  let res = tickTimer(timer, 1000 + 60000);
  assert.equal(res.completed, false);
  assert.equal(res.changed, true);
  assert.equal(timer.remainingMs, 24 * 60000);
  assert.equal(formatTimer(timer.remainingMs), '24:00');
  assert.ok(Math.abs(timerProgress(timer) - 0.04) < 1e-9);

  assert.equal(pauseTimer(timer, 1000 + 90000), true);
  assert.equal(timer.status, 'paused');
  assert.equal(timer.remainingMs, 25 * 60000 - 90000);
  assert.equal(timer.endAt, null);
  assert.equal(tickTimer(timer, 999999).changed, false);
  assert.equal(pauseTimer(timer, 999999), false);

  assert.equal(startTimer(timer, 200000), true);
  assert.equal(timer.status, 'running');
  assert.equal(timer.endAt, 200000 + timer.remainingMs);
  res = tickTimer(timer, timer.endAt + 10);
  assert.equal(res.completed, true);
  assert.equal(timer.status, 'done');
  assert.equal(timer.remainingMs, 0);
  assert.equal(timerProgress(timer), 1);
  // starting after done restarts a full session
  assert.equal(startTimer(timer, 500000), true);
  assert.equal(timer.status, 'running');
  assert.equal(timer.remainingMs, timer.durationMs);

  assert.equal(pauseTimer(timer, timer.endAt + 5), true);
  assert.equal(timer.status, 'done');
  resetTimer(timer);
  assert.equal(timer.status, 'idle');
  assert.equal(timer.remainingMs, timer.durationMs);
  assert.equal(timer.endAt, null);

  setTimerMinutes(timer, 50);
  assert.equal(timer.minutes, 50);
  assert.equal(timer.durationMs, 50 * 60000);
  assert.equal(timer.status, 'idle');
  setTimerMinutes(timer, 999);
  assert.equal(timer.minutes, 25);

  // pausing exactly at the end completes
  const t2 = createTimer(5);
  startTimer(t2, 0);
  assert.equal(pauseTimer(t2, 5 * 60000), true);
  assert.equal(t2.status, 'done');
  assert.equal(t2.remainingMs, 0);
  assert.equal(formatTimer(-5000), '00:00');
  assert.equal(formatTimer(61000), '01:01');
});

test('model: synthEnergy follows playing state and active layer volumes', () => {
  const layers = mixLayersFromPreset('glass-garden');
  const off = synthEnergy(false, layers, 1);
  assert.equal(off, 0.06);
  const on = synthEnergy(true, layers, 1);
  assert.ok(on > 0.2 && on <= 1);
  const quiet = synthEnergy(true, rset('rain', 0.05), 1);
  const loud = synthEnergy(true, rset('rain', 1), 1);
  assert.ok(loud > quiet);
  assert.equal(synthEnergy(true, defaultLayers(), 1), 0.06);
  function rset(id, vol) {
    return normalizeLayers({ [id]: { on: true, volume: vol } });
  }
});

test('model: constants are bounded', () => {
  assert.equal(MAX_SAVED_MIXES, 12);
  assert.equal(DEFAULT_TIMER_MINUTES, 25);
  assert.ok(PRESETS.length >= 7);
});
