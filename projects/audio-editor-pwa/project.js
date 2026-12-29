/* ===================================================
   🎚 Audio Editor PWA — Modello progetto (modulo puro)
   Track, clip, regione, serializzazione. Nessun DOM,
   nessuna Web Audio: solo dati e matematica timeline.
   UMD: browser + Node (per i test).
   =================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AudioProject = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MIN_CLIP = 0.05;          // durata minima di un clip in secondi
  const DEFAULT_GRID = 0.5;       // snap grid in secondi

  const VERSION = 1;

  function nextId(project, type) {
    project.counters[type] = (project.counters[type] || 0) + 1;
    return `${type}_${project.counters[type]}`;
  }

  function createProject() {
    return {
      version: VERSION,
      name: '',
      counters: { track: 0, clip: 0 },
      tracks: [],
      master: {
        volume: 0.9, low: 0, mid: 0, high: 0,
        reverbOn: true, reverbWet: 0.18, reverbDecay: 1.8,
        compOn: true, compThreshold: -18, compRatio: 4, compKnee: 22, compAttack: 0.003, compRelease: 0.25,
      },
      snap: true,
      grid: DEFAULT_GRID,
    };
  }

  function createTrack(project, name) {
    const track = {
      id: nextId(project, 'track'),
      name: name || `Track ${project.tracks.length + 1}`,
      muted: false, solo: false,
      volume: 1, pan: 0,
      low: 0, mid: 0, high: 0,
      hp: 20, lp: 20000,
      reverb: 0.25,
      color: TRACK_COLORS[project.tracks.length % TRACK_COLORS.length],
      clips: [],
    };
    project.tracks.push(track);
    return track;
  }

  const TRACK_COLORS = ['#3aa0ff', '#ff6b9d', '#35d0ba', '#f6c63f', '#b18cff', '#ff8c42', '#57c7ff', '#9ddc55'];

  function defaultClip(project, assetId, opts) {
    const o = opts || {};
    return {
      id: nextId(project, 'clip'),
      assetId,
      name: o.name || 'Clip',
      offset: o.offset != null ? o.offset : 0,
      trimStart: o.trimStart != null ? o.trimStart : 0,
      trimEnd: o.trimEnd != null ? o.trimEnd : 0,
      volume: o.volume != null ? o.volume : 1,
      fadeIn: o.fadeIn != null ? o.fadeIn : 0,
      fadeOut: o.fadeOut != null ? o.fadeOut : 0,
      tempo: o.tempo != null ? o.tempo : 1,
      pitch: o.pitch != null ? o.pitch : 0,   // semitoni
    };
  }

  function addClip(project, trackId, clip) {
    const track = project.tracks.find(t => t.id === trackId);
    if (!track) return null;
    track.clips.push(clip);
    track.clips.sort((a, b) => a.offset - b.offset);
    return clip;
  }

  function removeClip(project, clipId) {
    for (const t of project.tracks) {
      const i = t.clips.findIndex(c => c.id === clipId);
      if (i >= 0) {
        t.clips.splice(i, 1);
        return true;
      }
    }
    return false;
  }

  function findClip(project, clipId) {
    for (const t of project.tracks) {
      const c = t.clips.find(c => c.id === clipId);
      if (c) return c;
    }
    return null;
  }

  function findTrackByClip(project, clipId) {
    return project.tracks.find(t => t.clips.some(c => c.id === clipId)) || null;
  }

  /* Durata di un clip sulla timeline (tempo != 1 cambia la lunghezza). */
  function clipSourceLength(clip) {
    return Math.max(0, clip.trimEnd - clip.trimStart);
  }

  function clipEffectiveDuration(clip) {
    return clipSourceLength(clip) / (clip.tempo || 1);
  }

  function trackDuration(track) {
    let end = 0;
    for (const c of track.clips) end = Math.max(end, c.offset + clipEffectiveDuration(c));
    return end;
  }

  function projectDuration(project) {
    let end = 0;
    for (const t of project.tracks) end = Math.max(end, trackDuration(t));
    return end;
  }

  function clampTrim(trimStart, trimEnd, assetDuration, minLen) {
    const min = minLen || MIN_CLIP;
    let a = Math.max(0, trimStart);
    let b = Math.min(assetDuration || trimEnd + min, trimEnd);
    if (b - a < min) {
      if (a + min <= (assetDuration || Infinity)) b = a + min;
      else if (b - min >= 0) a = b - min;
    }
    return { trimStart: a, trimEnd: b };
  }

  /* Split di un clip al tempo t (tempo assoluto sulla timeline). */
  function splitClip(project, clipId, t) {
    const clip = findClip(project, clipId);
    if (!clip) return null;
    const rel = t - clip.offset;
    const sourcePos = clip.trimStart + rel * clip.tempo;
    const clipLen = clipSourceLength(clip);
    if (sourcePos - clip.trimStart < MIN_CLIP) return null;
    if (clip.trimEnd - sourcePos < MIN_CLIP) return null;

    const b = JSON.parse(JSON.stringify(clip));
    b.id = nextId(project, 'clip');
    clip.trimEnd = sourcePos;
    b.trimStart = sourcePos;
    b.offset = clip.offset + clipEffectiveDuration(clip);
    return b;
  }

  function snapValue(t, grid) {
    const g = grid || DEFAULT_GRID;
    return Math.round(t / g) * g;
  }

  function regionOfSelection(project) {
    const end = projectDuration(project);
    return { start: 0, end: Math.max(end, 0) };
  }

  /* Una traccia e' silenziata se l'utente l'ha mutata oppure se un'altra
     traccia e' in solo. Il flag `muted` resta la scelta dell'utente. */
  function effectiveMuted(track, project) {
    if (!track) return true;
    const anySolo = !!(project && project.tracks && project.tracks.some(t => t.solo));
    return Boolean(track.muted) || (anySolo && !track.solo);
  }

  function clampNum(value, fallback, min, max) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function normalizeId(value, prefix, counters) {
    if (typeof value === 'string' && value.trim()) return value.trim();
    counters[prefix] = (counters[prefix] || 0) + 1;
    return `${prefix}_${counters[prefix]}`;
  }

  function maxSuffix(ids, prefix) {
    let max = 0;
    for (const id of ids) {
      const m = new RegExp('^' + prefix + '_(\\d+)$').exec(String(id || ''));
      if (m) max = Math.max(max, Number(m[1]));
    }
    return max;
  }

  function normalizeTrack(raw, index, counters) {
    if (!raw || typeof raw !== 'object') return null;
    const track = {
      id: normalizeId(raw.id, 'track', counters),
      name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 80) : `Track ${index + 1}`,
      muted: Boolean(raw.muted),
      solo: Boolean(raw.solo),
      volume: clampNum(raw.volume, 1, 0, 2),
      pan: clampNum(raw.pan, 0, -1, 1),
      low: clampNum(raw.low, 0, -12, 12),
      mid: clampNum(raw.mid, 0, -12, 12),
      high: clampNum(raw.high, 0, -12, 12),
      hp: clampNum(raw.hp, 20, 20, 20000),
      lp: clampNum(raw.lp, 20000, 100, 20000),
      reverb: clampNum(raw.reverb, 0.25, 0, 1),
      color: typeof raw.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.color)
        ? raw.color
        : TRACK_COLORS[index % TRACK_COLORS.length],
      clips: [],
    };
    if (Array.isArray(raw.clips)) {
      for (const rawClip of raw.clips) {
        if (!rawClip || typeof rawClip !== 'object' || typeof rawClip.assetId !== 'string' || !rawClip.assetId.trim()) continue;
        const trimStart = Math.max(0, clampNum(rawClip.trimStart, 0, 0, 86400));
        let trimEnd = Math.max(trimStart, clampNum(rawClip.trimEnd, trimStart + 1, 0, 86400));
        if (trimEnd - trimStart < MIN_CLIP) trimEnd = trimStart + MIN_CLIP;
        track.clips.push({
          id: normalizeId(rawClip.id, 'clip', counters),
          assetId: rawClip.assetId,
          name: typeof rawClip.name === 'string' && rawClip.name.trim() ? rawClip.name.trim().slice(0, 120) : 'Clip',
          offset: Math.max(0, clampNum(rawClip.offset, 0, 0, 86400)),
          trimStart,
          trimEnd,
          volume: clampNum(rawClip.volume, 1, 0, 2),
          fadeIn: clampNum(rawClip.fadeIn, 0, 0, 60),
          fadeOut: clampNum(rawClip.fadeOut, 0, 0, 60),
          tempo: clampNum(rawClip.tempo, 1, 0.5, 2),
          pitch: Math.round(clampNum(rawClip.pitch, 0, -12, 12)),
        });
      }
      track.clips.sort((a, b) => a.offset - b.offset);
    }
    return track;
  }

  /* Accetta progetti salvati/importati anche parziali o di versioni vecchie:
     riempie i campi mancanti, valida i numeri e rigenera gli id rotti. */
  function normalizeProject(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.tracks)) {
      throw new Error('Progetto non valido: mancano le tracce');
    }
    const base = createProject();
    const counters = {
      track: Math.max(0, Math.floor(Number(raw.counters && raw.counters.track) || 0)),
      clip: Math.max(0, Math.floor(Number(raw.counters && raw.counters.clip) || 0)),
    };
    const tracks = raw.tracks
      .map((track, i) => normalizeTrack(track, i, counters))
      .filter(Boolean);
    counters.track = Math.max(counters.track, maxSuffix(tracks.map(t => t.id), 'track'), tracks.length);
    counters.clip = Math.max(
      counters.clip,
      maxSuffix(tracks.flatMap(t => t.clips.map(c => c.id)), 'clip'),
      tracks.reduce((n, t) => n + t.clips.length, 0)
    );
    const m = raw.master && typeof raw.master === 'object' ? raw.master : {};
    const dm = base.master;
    const master = {
      volume: clampNum(m.volume, dm.volume, 0, 2),
      low: clampNum(m.low, dm.low, -12, 12),
      mid: clampNum(m.mid, dm.mid, -12, 12),
      high: clampNum(m.high, dm.high, -12, 12),
      reverbOn: m.reverbOn === undefined ? dm.reverbOn : Boolean(m.reverbOn),
      reverbWet: clampNum(m.reverbWet, dm.reverbWet, 0, 1),
      reverbDecay: clampNum(m.reverbDecay, dm.reverbDecay, 0.3, 5),
      compOn: m.compOn === undefined ? dm.compOn : Boolean(m.compOn),
      compThreshold: clampNum(m.compThreshold, dm.compThreshold, -48, 0),
      compRatio: clampNum(m.compRatio, dm.compRatio, 1, 20),
      compKnee: clampNum(m.compKnee, dm.compKnee, 0, 40),
      compAttack: clampNum(m.compAttack, dm.compAttack, 0.001, 1),
      compRelease: clampNum(m.compRelease, dm.compRelease, 0.05, 1),
    };
    return {
      version: VERSION,
      name: typeof raw.name === 'string' ? raw.name.trim().slice(0, 80) : '',
      counters,
      tracks,
      master,
      snap: raw.snap !== false,
      grid: Number.isFinite(Number(raw.grid)) && Number(raw.grid) > 0
        ? clampNum(raw.grid, DEFAULT_GRID, 0.05, 10)
        : DEFAULT_GRID,
    };
  }

  /* Serializzazione: solo dati, niente AudioBuffer. */
  function serialize(project, assetMeta) {
    return {
      app: 'audio-editor-pwa',
      exportedAt: new Date().toISOString(),
      project: project,
      assets: assetMeta.map(a => ({
        id: a.id, name: a.name, mime: a.mime, size: a.size,
        duration: a.duration, sampleRate: a.sampleRate, channels: a.channels,
      })),
    };
  }

  function deserialize(json) {
    if (!json || typeof json !== 'object' || !json.project || !Array.isArray(json.assets)) {
      throw new Error('File di progetto non valido');
    }
    return { ...json, project: normalizeProject(json.project) };
  }

  return {
    VERSION,
    MIN_CLIP,
    DEFAULT_GRID,
    TRACK_COLORS,
    createProject,
    createTrack,
    defaultClip,
    addClip,
    removeClip,
    findClip,
    findTrackByClip,
    clipSourceLength,
    clipEffectiveDuration,
    trackDuration,
    projectDuration,
    clampTrim,
    splitClip,
    snapValue,
    regionOfSelection,
    effectiveMuted,
    normalizeProject,
    serialize,
    deserialize,
  };
});
