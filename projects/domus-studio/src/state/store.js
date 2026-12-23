/**
 * Domus Studio — Reactive Project State Store with Deterministic Undo/Redo History.
 * Single Source of Truth consumed by 2D Canvas Editor, 3D Three.js Viewer,
 * Inspector UI, Ergonomics Advisor and IndexedDB Autosave.
 */

import { cloneProject, createLevel, migrateProject } from '../core/schema.js';
import {
  addRectRoomWalls,
  addWallWithSplits,
  buildNodeMap,
  clampOpeningsOnWall,
  cleanupOrphanNodes,
  wallLength
} from '../core/geometry.js';
import { detectRooms } from '../core/rooms.js';
import { autoFurnishLevel, autoFurnishRoom } from '../core/auto-furnish.js';
import { getCatalogItem } from '../core/catalog.js';
import { uid } from '../core/schema.js';

const MAX_HISTORY = 80;

export function createStore(initialProject) {
  let project = migrateProject(initialProject);
  for (const lvl of project.levels) detectRooms(lvl);

  const undoStack = [];
  const redoStack = [];
  const listeners = new Set();

  const ui = {
    levelIndex: 0,
    viewMode: 'split', // '2d' | 'split' | '3d'
    cameraMode: 'orbit', // 'orbit' | 'walk'
    cutawayMode: 'auto', // 'auto' | 'high' | 'low'
    tool: 'select', // 'select' | 'wall' | 'room' | 'door' | 'window' | 'measure' | 'pan' | 'place' | 'calibrate'
    placeCatalogId: null,
    selection: null, // { type: 'wall'|'room'|'item'|'opening'|'node', id, wallId? }
    snapEnabled: true,
    gridMm: 100,
    showErgonomics: true,
    showDimensions: true,
    showGhostBelow: true,
    lightsOn: true,
    saveStatus: 'saved' // 'saved' | 'saving' | 'error'
  };

  function emit(reason = 'change') {
    const snapshot = {
      project,
      level: project.levels[ui.levelIndex] || project.levels[0],
      ui: { ...ui },
      canUndo: undoStack.length > 0,
      canRedo: redoStack.length > 0,
      reason
    };
    for (const fn of listeners) fn(snapshot);
  }

  function pushSnapshot() {
    undoStack.push(cloneProject(project));
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack.length = 0;
  }

  function touchProject() {
    project.meta.updatedAt = new Date().toISOString();
  }

  function activeLevel() {
    if (ui.levelIndex >= project.levels.length) ui.levelIndex = 0;
    return project.levels[ui.levelIndex];
  }

  function mutate(fn, { recordHistory = true, redetectRooms = false, reason = 'project' } = {}) {
    if (recordHistory) pushSnapshot();
    const level = activeLevel();
    const result = fn(project, level);
    if (redetectRooms) {
      detectRooms(activeLevel());
    }
    touchProject();
    emit(reason);
    return result;
  }

  return {
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    getState() {
      return {
        project,
        level: activeLevel(),
        ui: { ...ui },
        canUndo: undoStack.length > 0,
        canRedo: redoStack.length > 0
      };
    },

    loadProject(rawProject) {
      project = migrateProject(rawProject);
      for (const lvl of project.levels) detectRooms(lvl);
      undoStack.length = 0;
      redoStack.length = 0;
      ui.levelIndex = 0;
      ui.selection = null;
      ui.tool = 'select';
      ui.placeCatalogId = null;
      emit('load');
    },

    setUI(patch, reason = 'ui') {
      Object.assign(ui, patch);
      if (ui.levelIndex < 0 || ui.levelIndex >= project.levels.length) {
        ui.levelIndex = 0;
      }
      emit(reason);
    },

    undo() {
      if (!undoStack.length) return false;
      redoStack.push(cloneProject(project));
      project = undoStack.pop();
      if (ui.levelIndex >= project.levels.length) ui.levelIndex = 0;
      ui.selection = null;
      emit('history');
      return true;
    },

    redo() {
      if (!redoStack.length) return false;
      undoStack.push(cloneProject(project));
      project = redoStack.pop();
      if (ui.levelIndex >= project.levels.length) ui.levelIndex = 0;
      ui.selection = null;
      emit('history');
      return true;
    },

    // --- Architectural Commands ---
    addWall(x1, y1, x2, y2, props = {}) {
      return mutate(
        (_, level) => addWallWithSplits(level, x1, y1, x2, y2, props),
        { redetectRooms: true, reason: 'geometry' }
      );
    },

    addRectRoom(x1, y1, x2, y2, props = {}) {
      return mutate(
        (_, level) => addRectRoomWalls(level, x1, y1, x2, y2, props),
        { redetectRooms: true, reason: 'geometry' }
      );
    },

    moveNode(nodeId, x, y, { recordHistory = true } = {}) {
      return mutate(
        (_, level) => {
          const n = level.nodes.find((nd) => nd.id === nodeId);
          if (!n) return;
          n.x = Math.round(x);
          n.y = Math.round(y);
          const nm = buildNodeMap(level);
          for (const w of level.walls) {
            if (w.startNodeId === nodeId || w.endNodeId === nodeId) {
              clampOpeningsOnWall(w, nm);
            }
          }
        },
        { recordHistory, redetectRooms: true, reason: 'geometry' }
      );
    },

    checkpointHistory() {
      pushSnapshot();
    },

    updateWall(wallId, patch) {
      return mutate(
        (_, level) => {
          const w = level.walls.find((x) => x.id === wallId);
          if (!w) return;
          Object.assign(w, patch);
        },
        { redetectRooms: Boolean(patch.thicknessMm), reason: 'geometry' }
      );
    },

    deleteWall(wallId) {
      return mutate(
        (_, level) => {
          level.walls = level.walls.filter((w) => w.id !== wallId);
          cleanupOrphanNodes(level);
          if (ui.selection?.id === wallId) ui.selection = null;
        },
        { redetectRooms: true, reason: 'geometry' }
      );
    },

    addOpening(wallId, catalogId, offsetMm) {
      const def = getCatalogItem(catalogId);
      if (!def || def.kind !== 'opening') return null;
      return mutate(
        (_, level) => {
          const wall = level.walls.find((w) => w.id === wallId);
          if (!wall) return null;
          const nm = buildNodeMap(level);
          const len = wallLength(wall, nm);
          const widthMm = Math.min(def.w, Math.max(500, Math.round(len - 120)));
          if (widthMm + 80 > len) return null;
          const clampedOff = Math.round(
            Math.max(40, Math.min(len - widthMm - 40, offsetMm - widthMm / 2))
          );
          const opening = {
            id: uid('op'),
            type: def.openingType,
            offsetMm: clampedOff,
            widthMm,
            heightMm: Math.min(def.h, wall.heightMm - (def.sillMm || 0) - 80),
            sillHeightMm: def.sillMm || 0,
            swing: 'inward_left',
            frameMaterial: def.materials?.primary || 'wood_oak'
          };
          wall.openings.push(opening);
          ui.selection = { type: 'opening', id: opening.id, wallId: wall.id };
          return opening;
        },
        { reason: 'geometry' }
      );
    },

    updateOpening(wallId, openingId, patch, { recordHistory = true } = {}) {
      return mutate(
        (_, level) => {
          const wall = level.walls.find((w) => w.id === wallId);
          if (!wall) return;
          const op = wall.openings.find((o) => o.id === openingId);
          if (!op) return;
          Object.assign(op, patch);
          clampOpeningsOnWall(wall, buildNodeMap(level));
        },
        { recordHistory, reason: 'geometry' }
      );
    },

    deleteOpening(wallId, openingId) {
      return mutate(
        (_, level) => {
          const wall = level.walls.find((w) => w.id === wallId);
          if (!wall) return;
          wall.openings = wall.openings.filter((o) => o.id !== openingId);
          if (ui.selection?.id === openingId) ui.selection = null;
        },
        { reason: 'geometry' }
      );
    },

    updateRoom(roomId, patch) {
      return mutate(
        (_, level) => {
          const room = level.rooms.find((r) => r.id === roomId);
          if (!room) return;
          Object.assign(room, patch);
        },
        { reason: 'geometry' }
      );
    },

    // --- Furniture & Items Commands ---
    addItem(catalogId, xMm, yMm, opts = {}) {
      const def = getCatalogItem(catalogId);
      if (!def || def.kind === 'opening') return null;
      return mutate(
        (_, level) => {
          const item = {
            id: uid('it'),
            catalogId,
            customLabel: opts.customLabel || def.defaultPetName || '',
            xMm: Math.round(xMm),
            yMm: Math.round(yMm),
            zMm: opts.zMm ?? def.zMm ?? 0,
            rotationDeg: Math.round(opts.rotationDeg ?? 0),
            flipX: Boolean(opts.flipX),
            lightOn: opts.lightOn !== false,
            roamMode: opts.roamMode || (def.petBehavior === 'roam' ? 'house' : 'stay'),
            dimensionsMm: {
              w: Math.round(opts.w || def.w),
              d: Math.round(opts.d || def.d),
              h: Math.round(opts.h || def.h)
            },
            materials: { ...(def.materials || {}), ...(opts.materials || {}) },
            colors: { ...(def.defaultColors || {}), ...(opts.colors || {}) },
            hostWallId: opts.hostWallId || null,
            priceEur: def.price,
            locked: false
          };
          level.items.push(item);
          ui.selection = { type: 'item', id: item.id };
          return item;
        },
        { reason: 'items' }
      );
    },

    updateItem(itemId, patch, { recordHistory = true } = {}) {
      return mutate(
        (_, level) => {
          const it = level.items.find((x) => x.id === itemId);
          if (!it) return;
          if (patch.dimensionsMm) {
            it.dimensionsMm = { ...it.dimensionsMm, ...patch.dimensionsMm };
          }
          if (patch.materials) {
            it.materials = { ...it.materials, ...patch.materials };
          }
          if (patch.colors) {
            it.colors = { ...(it.colors || {}), ...patch.colors };
          }
          for (const [k, v] of Object.entries(patch)) {
            if (k !== 'dimensionsMm' && k !== 'materials' && k !== 'colors') it[k] = v;
          }
        },
        { recordHistory, reason: 'items' }
      );
    },

    duplicateItem(itemId) {
      return mutate(
        (_, level) => {
          const src = level.items.find((x) => x.id === itemId);
          if (!src) return null;
          const copy = {
            ...JSON.parse(JSON.stringify(src)),
            id: uid('it'),
            xMm: src.xMm + 350,
            yMm: src.yMm + 350,
            locked: false
          };
          level.items.push(copy);
          ui.selection = { type: 'item', id: copy.id };
          return copy;
        },
        { reason: 'items' }
      );
    },

    deleteItem(itemId) {
      return mutate(
        (_, level) => {
          level.items = level.items.filter((x) => x.id !== itemId);
          if (ui.selection?.id === itemId) ui.selection = null;
        },
        { reason: 'items' }
      );
    },

    // --- Levels, Environment, Auto-Furnish & Blueprint ---
    addLevel(copyPerimeter = true) {
      return mutate(
        (proj) => {
          const idx = proj.levels.length;
          const prev = proj.levels[idx - 1];
          const elev = prev ? prev.elevationMm + (prev.defaultCeilingMm || 2700) + 250 : 0;
          const name = idx === 1 ? 'Primo Piano' : idx === 2 ? 'Mansarda' : `Piano ${idx}`;
          const newLvl = createLevel(name, elev, 2700);

          if (copyPerimeter && prev && prev.walls.length > 0) {
            const idMap = new Map();
            for (const n of prev.nodes) {
              const nn = { id: uid('n'), x: n.x, y: n.y };
              idMap.set(n.id, nn.id);
              newLvl.nodes.push(nn);
            }
            for (const w of prev.walls) {
              newLvl.walls.push({
                id: uid('w'),
                startNodeId: idMap.get(w.startNodeId),
                endNodeId: idMap.get(w.endNodeId),
                thicknessMm: w.thicknessMm,
                heightMm: 2700,
                materialLeft: w.materialLeft,
                materialRight: w.materialRight,
                openings: []
              });
            }
            detectRooms(newLvl);
          }

          proj.levels.push(newLvl);
          ui.levelIndex = proj.levels.length - 1;
          ui.selection = null;
          return newLvl;
        },
        { reason: 'levels' }
      );
    },

    deleteLevel(index) {
      if (project.levels.length <= 1) return false;
      return mutate(
        (proj) => {
          proj.levels.splice(index, 1);
          ui.levelIndex = Math.max(0, Math.min(ui.levelIndex, proj.levels.length - 1));
          ui.selection = null;
          return true;
        },
        { reason: 'levels' }
      );
    },

    updateProjectMeta(patch) {
      return mutate(
        (proj) => {
          Object.assign(proj.meta, patch);
        },
        { reason: 'meta' }
      );
    },

    updateEnvironment(patch, { recordHistory = false } = {}) {
      return mutate(
        (proj) => {
          Object.assign(proj.environment, patch);
        },
        { recordHistory, reason: 'env' }
      );
    },

    setBlueprint(blueprintData) {
      return mutate(
        (_, level) => {
          level.blueprint = blueprintData;
        },
        { reason: 'blueprint' }
      );
    },

    autoFurnishRoom(roomId, styleId) {
      return mutate(
        (_, level) => autoFurnishRoom(level, roomId, styleId),
        { reason: 'items' }
      );
    },

    autoFurnishLevel(styleId) {
      return mutate(
        (_, level) => autoFurnishLevel(level, styleId),
        { reason: 'items' }
      );
    }
  };
}
