/**
 * Domus Studio — Project schema, factories, validation and migrations.
 * All spatial coordinates and dimensions are stored in integer millimetres (mm).
 * Supports custom hex color overrides, flipX mirroring, per-item light toggles,
 * custom labels, baseboard colors, and 3D cozy atmosphere presets.
 */

export const SCHEMA_VERSION = 2;

let idCounter = 0;

export function uid(prefix = 'id') {
  idCounter = (idCounter + 1) % 100000;
  const rnd = Math.floor(Math.random() * 0xffffff).toString(36).padStart(4, '0');
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}${rnd}`;
}

export function createLevel(name = 'Piano Terra', elevationMm = 0, defaultCeilingMm = 2700) {
  return {
    id: uid('lvl'),
    name,
    elevationMm: Math.round(elevationMm),
    defaultCeilingMm: Math.round(defaultCeilingMm),
    blueprint: null,
    nodes: [],
    walls: [],
    rooms: [],
    items: []
  };
}

export function createEmptyProject(name = 'Nuova Casa') {
  const now = new Date().toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    id: uid('proj'),
    meta: {
      name,
      createdAt: now,
      updatedAt: now,
      unit: 'm',
      northAngleDeg: 25,
      budgetTargetEur: 18000,
      baseboardMaterial: 'wood_honey',
      roofStyle: 'none', // 'none' | 'pitched' | 'chalet' | 'flat_skylight'
      exposedBeams: false
    },
    environment: {
      sunHour: 16.5,
      atmosphere: 'golden_garden', // 'golden_garden' | 'tuscan_sunset' | 'winter_snow' | 'cozy_night' | 'mediterranean'
      weather: 'auto', // 'auto' | 'clear' | 'rain' | 'snow' | 'fireflies' | 'petals'
      warmth: 0.72, // 0 = neutral crisp, 1 = extra warm candlelit honey glow
      skyPreset: 'clear',
      groundStyle: 'lawn'
    },
    levels: [createLevel('Piano Terra', 0, 2700)]
  };
}

export function cloneProject(project) {
  if (typeof structuredClone === 'function') {
    return structuredClone(project);
  }
  return JSON.parse(JSON.stringify(project));
}

export function validateProject(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Progetto non valido o vuoto.'] };
  }
  if (!raw.meta || typeof raw.meta.name !== 'string') {
    errors.push('Metadati del progetto mancanti.');
  }
  if (!Array.isArray(raw.levels) || raw.levels.length === 0) {
    errors.push('Il progetto deve contenere almeno un piano.');
  } else {
    raw.levels.forEach((lvl, i) => {
      if (!lvl || typeof lvl !== 'object') {
        errors.push(`Piano ${i} non valido.`);
        return;
      }
      if (!Array.isArray(lvl.nodes)) errors.push(`Piano ${i}: elenco nodi mancante.`);
      if (!Array.isArray(lvl.walls)) errors.push(`Piano ${i}: elenco muri mancante.`);
      if (!Array.isArray(lvl.items)) errors.push(`Piano ${i}: elenco arredi mancante.`);
    });
  }
  return { valid: errors.length === 0, errors };
}

export function migrateProject(raw) {
  const base = createEmptyProject(raw?.meta?.name || 'Casa Importata');
  if (!raw || typeof raw !== 'object') return base;

  const project = cloneProject(raw);
  project.schemaVersion = SCHEMA_VERSION;
  project.id = typeof project.id === 'string' && project.id ? project.id : base.id;
  project.meta = {
    ...base.meta,
    ...(project.meta || {}),
    updatedAt: new Date().toISOString()
  };
  project.environment = {
    ...base.environment,
    ...(project.environment || {})
  };

  if (!Array.isArray(project.levels) || project.levels.length === 0) {
    project.levels = base.levels;
  } else {
    project.levels = project.levels.map((lvl, idx) => ({
      id: lvl.id || uid('lvl'),
      name: lvl.name || (idx === 0 ? 'Piano Terra' : `Piano ${idx}`),
      elevationMm: Math.round(Number(lvl.elevationMm) || idx * 2950),
      defaultCeilingMm: Math.round(Number(lvl.defaultCeilingMm) || 2700),
      blueprint: lvl.blueprint || null,
      nodes: Array.isArray(lvl.nodes)
        ? lvl.nodes.map((n) => ({
            id: n.id || uid('n'),
            x: Math.round(Number(n.x) || 0),
            y: Math.round(Number(n.y) || 0)
          }))
        : [],
      walls: Array.isArray(lvl.walls)
        ? lvl.walls.map((w) => ({
            id: w.id || uid('w'),
            startNodeId: w.startNodeId,
            endNodeId: w.endNodeId,
            thicknessMm: Math.max(60, Math.round(Number(w.thicknessMm) || 180)),
            heightMm: Math.max(300, Math.round(Number(w.heightMm) || 2700)),
            materialLeft: w.materialLeft || 'plaster_cream',
            materialRight: w.materialRight || 'plaster_warm_white',
            colorLeft: w.colorLeft || null,
            colorRight: w.colorRight || null,
            openings: Array.isArray(w.openings)
              ? w.openings.map((op) => ({
                  id: op.id || uid('op'),
                  type: op.type || 'door_hinged',
                  offsetMm: Math.max(0, Math.round(Number(op.offsetMm) || 0)),
                  widthMm: Math.max(400, Math.round(Number(op.widthMm) || 900)),
                  heightMm: Math.max(400, Math.round(Number(op.heightMm) || 2100)),
                  sillHeightMm: Math.max(0, Math.round(Number(op.sillHeightMm) || 0)),
                  swing: op.swing || 'inward_left',
                  frameMaterial: op.frameMaterial || 'wood_honey',
                  frameColor: op.frameColor || null,
                  isOpen: op.isOpen !== false
                }))
              : []
          }))
        : [],
      rooms: Array.isArray(lvl.rooms)
        ? lvl.rooms.map((r) => ({
            ...r,
            floorColor: r.floorColor || null
          }))
        : [],
      items: Array.isArray(lvl.items)
        ? lvl.items.map((it) => ({
            id: it.id || uid('it'),
            catalogId: it.catalogId,
            customLabel: it.customLabel || '',
            xMm: Math.round(Number(it.xMm) || 0),
            yMm: Math.round(Number(it.yMm) || 0),
            zMm: Math.round(Number(it.zMm) || 0),
            rotationDeg: Number(it.rotationDeg) || 0,
            flipX: Boolean(it.flipX),
            lightOn: it.lightOn !== false,
            roamMode: it.roamMode || 'house',
            customImage: it.customImage || null,
            dimensionsMm: {
              w: Math.max(100, Math.round(Number(it.dimensionsMm?.w) || 800)),
              d: Math.max(50, Math.round(Number(it.dimensionsMm?.d) || 800)),
              h: Math.max(20, Math.round(Number(it.dimensionsMm?.h) || 800))
            },
            materials: { ...(it.materials || {}) },
            colors: { ...(it.colors || {}) }, // custom hex overrides: { primary?, secondary?, accent? }
            hostWallId: it.hostWallId || null,
            priceEur: Math.max(0, Number(it.priceEur) || 0),
            locked: Boolean(it.locked)
          }))
        : []
    }));
  }

  return project;
}
