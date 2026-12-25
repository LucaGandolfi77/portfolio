/**
 * Domus Studio — Application Bootstrap & Orchestrator.
 * Connects Store, IndexedDB Autosave, 2D Floorplan Editor, 3D Three.js Viewer,
 * Catalog Drawer, Inspector, Modals, Touch Walkthrough Joystick and ProjectShell.
 */

import { CATALOG_CATEGORIES, CATALOG_ITEMS, getMaterial } from './core/catalog.js';
import { analyzeErgonomics } from './core/ergonomics.js';
import { createStore } from './state/store.js';
import { getLastProjectId, loadBlob, loadProject, saveProject } from './storage/db.js';
import { createCozyCottagePreset } from './storage/templates.js';
import { createViewport2D } from './editor2d/viewport2d.js';
import { createViewer3D } from './viewer3d/engine3d.js';
import { createCozyAudio } from './audio/ambience.js';
import { exportHousePostcardPNG, exportSceneToOBJ } from './export/house-card.js';
import { renderInspector } from './ui/inspector.js';
import { createModalHost } from './ui/modals.js';
import { applyStaticI18n, getLang, setLang, t } from './ui/i18n.js';

function toast(msg) {
  if (window.ProjectShell?.toast) {
    window.ProjectShell.toast(msg);
    return;
  }
  const el = document.getElementById('ds-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('is-visible');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.remove('is-visible'), 2400);
}

async function bootstrap() {
  // Sync initial language with ProjectShell or documentElement
  const initialLang = window.__PROJECT_LANG__ || document.documentElement.lang || 'it';
  setLang(initialLang);
  applyStaticI18n();

  // Load last saved project or starter Bilocale
  let initialProject = null;
  const lastId = getLastProjectId();
  if (lastId) {
    try {
      initialProject = await loadProject(lastId);
    } catch {
      initialProject = null;
    }
  }
  if (!initialProject) {
    initialProject = createCozyCottagePreset();
  }

  const store = createStore(initialProject);
  const isDesktop = window.innerWidth >= 1024;
  store.setUI({ viewMode: isDesktop ? 'split' : '2d' }, 'init');

  // DOM references
  const workspaceEl = document.getElementById('ds-workspace');
  const canvas2d = document.getElementById('ds-canvas-2d');
  const pane3d = document.getElementById('ds-canvas-3d-host');
  const inspectorEl = document.getElementById('ds-inspector-body');
  const catalogListEl = document.getElementById('ds-catalog-list');
  const catalogCatsEl = document.getElementById('ds-catalog-cats');
  const catalogSearchEl = document.getElementById('ds-catalog-search');
  const levelTabsEl = document.getElementById('ds-level-tabs');
  const hintBarEl = document.getElementById('ds-hint-bar');
  const savePillEl = document.getElementById('ds-save-pill');
  const offlinePillEl = document.getElementById('ds-offline-pill');
  const ergoBadgeEl = document.getElementById('ds-ergo-badge');
  const modalEl = document.getElementById('ds-modal');
  const walkHudEl = document.getElementById('ds-walk-hud');
  const joyEl = document.getElementById('ds-joystick');
  const joyKnobEl = document.getElementById('ds-joystick-knob');

  // Mobile sheet state
  const leftPanelEl = document.getElementById('ds-panel-catalog');
  const rightPanelEl = document.getElementById('ds-panel-inspector');

  let modals = null;
  let beforeSnapshot = null;
  const cozyAudio = createCozyAudio();

  function getAudioMixState() {
    const { project, level, ui } = store.getState();
    const env = project.environment || {};
    const items = level.items || [];
    return {
      hasFire: ui.lightsOn && items.some((i) => (i.catalogId === 'fireplace' || i.catalogId === 'fireplace_wood') && i.lightOn !== false),
      hasRain: env.weather === 'rain',
      hasFish: items.some((i) => i.catalogId === 'pet_aquarium' || i.catalogId === 'garden_koi_pond' || i.catalogId === 'pet_fishbowl'),
      hasBirds: items.some((i) => i.catalogId === 'pet_parrot_perch' || i.catalogId === 'pet_canary_cage')
    };
  }

  // Mount 2D & 3D viewports
  const view2d = createViewport2D(canvas2d, store, {
    onCalibrateMeasured(measuredMm) {
      modals?.openCalibrateConfirmModal(measuredMm);
    }
  });

  const view3d = createViewer3D(pane3d, store, {
    onDoorToggle() {
      cozyAudio.playDoorClick();
    }
  });

  async function hydrateBlueprints() {
    const { project } = store.getState();
    for (const lvl of project.levels || []) {
      if (lvl.blueprint?.assetId) {
        const dataUrl = await loadBlob(lvl.blueprint.assetId);
        if (dataUrl) view2d.setBlueprintImage(lvl.blueprint.assetId, dataUrl);
      }
    }
  }

  modals = createModalHost(modalEl, store, {
    toast,
    onProjectLoaded() {
      hydrateBlueprints();
      setTimeout(() => {
        view2d.fitToContent();
        view3d.fitCameraToHouse();
      }, 40);
    },
    onBlueprintImage(assetId, dataUrl) {
      view2d.setBlueprintImage(assetId, dataUrl);
    },
    onFocusPoint(xMm, yMm) {
      if (store.getState().ui.viewMode === '3d') store.setUI({ viewMode: 'split' });
      view2d.focusWorldPoint(xMm, yMm, 0.1);
    },
    onSnapshot3D() {
      if (store.getState().ui.viewMode === '2d') {
        store.setUI({ viewMode: '3d' });
        setTimeout(() => {
          view3d.resize();
          const name = (store.getState().project.meta.name || 'domus').toLowerCase().replace(/[^a-z0-9]+/g, '-');
          view3d.captureSnapshotPNG(`${name}-3d.png`);
          toast(t('downloadPng'));
        }, 120);
      } else {
        const name = (store.getState().project.meta.name || 'domus').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        view3d.captureSnapshotPNG(`${name}-3d.png`);
        toast(t('downloadPng'));
      }
    },
    onHousePostcard() {
      const { project, ui } = store.getState();
      exportHousePostcardPNG({
        project,
        levelIndex: ui.levelIndex,
        dataUrl3d: view3d.captureDataUrl(),
        dataUrl2d: view2d.captureThumbnail()
      }).then(() => toast(t('postcardBtn')));
    },
    onExportOBJ() {
      const name = (store.getState().project.meta.name || 'domus-house').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      exportSceneToOBJ(view3d.getSceneForExport(), `${name}.obj`);
      toast(t('objBtn'));
    },
    onCaptureBefore() {
      beforeSnapshot = view3d.captureDataUrl();
      toast('Scatto "Prima" salvato ✓');
    }
  });

  // --- Catalog Drawer Rendering ---
  let activeCategory = 'all';
  let searchQuery = '';

  function renderCatalogCategories() {
    const lang = getLang();
    catalogCatsEl.innerHTML = '';
    for (const cat of CATALOG_CATEGORIES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ds-chip${cat.id === activeCategory ? ' is-active' : ''}`;
      btn.textContent = lang === 'en' ? cat.nameEn : cat.nameIt;
      btn.addEventListener('click', () => {
        activeCategory = cat.id;
        renderCatalogCategories();
        renderCatalogItems();
      });
      catalogCatsEl.appendChild(btn);
    }
  }

  function renderCatalogItems() {
    const lang = getLang();
    const { ui } = store.getState();
    const q = searchQuery.trim().toLowerCase();
    const filtered = CATALOG_ITEMS.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      if (!q) return true;
      return (
        item.nameIt.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        item.category.includes(q)
      );
    });

    catalogListEl.innerHTML = '';
    for (const item of filtered) {
      const card = document.createElement('button');
      card.type = 'button';
      const isSelectedTool = ui.tool === 'place' && ui.placeCatalogId === item.id;
      card.className = `ds-cat-card${isSelectedTool ? ' is-active' : ''}`;

      const sw = document.createElement('span');
      sw.className = 'ds-cat-card__swatch';
      sw.style.background = item.defaultColors?.primary || getMaterial(item.materials?.primary).color;

      const title = document.createElement('span');
      title.className = 'ds-cat-card__title';
      title.textContent = lang === 'en' ? item.nameEn : item.nameIt;

      const meta = document.createElement('span');
      meta.className = 'ds-cat-card__meta';
      meta.textContent =
        item.meshType === 'glb_pet'
          ? `Blender 3D · ${Math.round(item.w / 10)}×${Math.round(item.d / 10)} cm${item.price ? ` · €${item.price}` : ''}`
          : `${Math.round(item.w / 10)}×${Math.round(item.d / 10)} cm · €${item.price}`;

      card.append(sw, title, meta);
      card.addEventListener('click', () => {
        const state = store.getState();
        // If user is in pure 3D mode and picks furniture, drop directly into active room center!
        if (state.ui.viewMode === '3d' && item.kind !== 'opening') {
          const room = state.level.rooms[0];
          const cx = room?.centroidMm?.x ?? 3500;
          const cy = room?.centroidMm?.y ?? 3000;
          store.addItem(item.id, cx, cy);
          toast(`${lang === 'en' ? item.nameEn : item.nameIt} ✓`);
          closeMobileDrawers();
          return;
        }
        if (state.ui.viewMode === '3d' && item.kind === 'opening') {
          store.setUI({ viewMode: isDesktop ? 'split' : '2d' });
        }
        store.setUI({ tool: 'place', placeCatalogId: item.id });
        closeMobileDrawers();
      });
      catalogListEl.appendChild(card);
    }
  }

  catalogSearchEl.addEventListener('input', () => {
    searchQuery = catalogSearchEl.value;
    renderCatalogItems();
  });

  // --- Level Switcher ---
  function renderLevelTabs() {
    const { project, ui } = store.getState();
    levelTabsEl.innerHTML = '';
    project.levels.forEach((lvl, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ds-lvl-btn${idx === ui.levelIndex ? ' is-active' : ''}`;
      btn.textContent = lvl.name;
      btn.addEventListener('click', () => {
        store.setUI({ levelIndex: idx, selection: null }, 'levels');
        setTimeout(() => view2d.fitToContent(), 30);
      });
      levelTabsEl.appendChild(btn);
    });

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'ds-lvl-btn ds-lvl-btn--add';
    addBtn.textContent = t('addLevel');
    addBtn.addEventListener('click', () => {
      store.addLevel(true);
      toast(store.getState().level.name);
    });
    levelTabsEl.appendChild(addBtn);
  }

  // --- Toolbar & Controls Wiring ---
  document.querySelectorAll('[data-view-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-view-mode');
      store.setUI({ viewMode: mode });
      setTimeout(() => {
        view2d.resize();
        view3d.resize();
      }, 30);
    });
  });

  document.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tool = btn.getAttribute('data-tool');
      store.setUI({ tool, placeCatalogId: null });
      if (store.getState().ui.viewMode === '3d' && tool !== 'select') {
        store.setUI({ viewMode: window.innerWidth >= 1024 ? 'split' : '2d' });
      }
    });
  });

  document.getElementById('btn-undo').addEventListener('click', () => store.undo());
  document.getElementById('btn-redo').addEventListener('click', () => store.redo());
  document.getElementById('btn-snap').addEventListener('click', () => {
    store.setUI({ snapEnabled: !store.getState().ui.snapEnabled });
  });
  document.getElementById('btn-fit-2d').addEventListener('click', () => view2d.fitToContent());
  document.getElementById('btn-zoom-in').addEventListener('click', () => view2d.zoomBy(1.22));
  document.getElementById('btn-zoom-out').addEventListener('click', () => view2d.zoomBy(0.82));

  document.getElementById('btn-cam-mode').addEventListener('click', () => {
    const next = store.getState().ui.cameraMode === 'orbit' ? 'walk' : 'orbit';
    store.setUI({ cameraMode: next });
    if (next === 'walk') toast(t('walkHint'));
  });

  document.getElementById('btn-cutaway').addEventListener('click', () => {
    const order = ['auto', 'high', 'low'];
    const cur = store.getState().ui.cutawayMode;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    store.setUI({ cutawayMode: next });
  });

  document.getElementById('btn-lights').addEventListener('click', () => {
    store.setUI({ lightsOn: !store.getState().ui.lightsOn }, 'env');
  });

  document.getElementById('btn-fit-3d').addEventListener('click', () => view3d.fitCameraToHouse());
  document.getElementById('btn-snap-3d').addEventListener('click', () => {
    const name = (store.getState().project.meta.name || 'domus').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    view3d.captureSnapshotPNG(`${name}-3d.png`);
    toast(t('downloadPng'));
  });

  // Top action buttons (Modals)
  document.getElementById('btn-projects').addEventListener('click', () => modals.openProjectsModal());
  document.getElementById('btn-blueprint').addEventListener('click', () => modals.openBlueprintModal());
  document.getElementById('btn-ergonomics').addEventListener('click', () => modals.openErgonomicsModal());
  document.getElementById('btn-bom').addEventListener('click', () => modals.openBOMModal());
  document.getElementById('btn-compare').addEventListener('click', () => {
    modals.openCompareModal(beforeSnapshot, view3d.captureDataUrl());
  });
  document.getElementById('btn-audio').addEventListener('click', (e) => {
    const next = !cozyAudio.isEnabled();
    cozyAudio.setEnabled(next, getAudioMixState());
    e.currentTarget.classList.toggle('is-active', next);
    e.currentTarget.textContent = next ? t('audioOn') : t('audioOff');
  });
  document.getElementById('btn-export').addEventListener('click', () => modals.openExportModal());

  // Mobile sheet toggles
  function closeMobileDrawers() {
    leftPanelEl.classList.remove('is-open');
    rightPanelEl.classList.remove('is-open');
  }

  document.getElementById('btn-toggle-catalog').addEventListener('click', () => {
    const opening = !leftPanelEl.classList.contains('is-open');
    closeMobileDrawers();
    if (opening) leftPanelEl.classList.add('is-open');
  });

  document.getElementById('btn-toggle-inspector').addEventListener('click', () => {
    const opening = !rightPanelEl.classList.contains('is-open');
    closeMobileDrawers();
    if (opening) rightPanelEl.classList.add('is-open');
  });

  document.querySelectorAll('[data-close-drawer]').forEach((b) => {
    b.addEventListener('click', closeMobileDrawers);
  });

  // Virtual touch joystick for 3D First-Person Walkthrough
  let joyPointerId = null;
  let joyCenter = { x: 0, y: 0 };
  const joyRadius = 38;

  joyEl.addEventListener('pointerdown', (e) => {
    joyPointerId = e.pointerId;
    joyEl.setPointerCapture?.(e.pointerId);
    const rect = joyEl.getBoundingClientRect();
    joyCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  });
  joyEl.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return;
    updateJoy(e.clientX, e.clientY);
  });
  const resetJoy = (e) => {
    if (e.pointerId !== joyPointerId) return;
    joyPointerId = null;
    joyKnobEl.style.transform = 'translate(0px, 0px)';
    view3d.setWalkJoystick(0, 0);
  };
  joyEl.addEventListener('pointerup', resetJoy);
  joyEl.addEventListener('pointercancel', resetJoy);

  function updateJoy(cx, cy) {
    let dx = cx - joyCenter.x;
    let dy = cy - joyCenter.y;
    const d = Math.hypot(dx, dy);
    if (d > joyRadius) {
      dx = (dx / d) * joyRadius;
      dy = (dy / d) * joyRadius;
    }
    joyKnobEl.style.transform = `translate(${dx}px, ${dy}px)`;
    view3d.setWalkJoystick(dx / joyRadius, dy / joyRadius);
  }

  // Global keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) store.redo();
      else store.undo();
      return;
    }
    if (mod && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      store.redo();
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      const sel = store.getState().ui.selection;
      if (!sel) return;
      e.preventDefault();
      if (sel.type === 'item') store.deleteItem(sel.id);
      else if (sel.type === 'wall') store.deleteWall(sel.id);
      else if (sel.type === 'opening') store.deleteOpening(sel.wallId, sel.id);
      return;
    }
    if (!mod) {
      const k = e.key.toLowerCase();
      if (k === 'v') store.setUI({ tool: 'select', placeCatalogId: null });
      else if (k === 'w') store.setUI({ tool: 'wall', placeCatalogId: null });
      else if (k === 'm') store.setUI({ tool: 'measure', placeCatalogId: null });
      else if (k === 'd') store.setUI({ tool: 'door', placeCatalogId: null });
      else if (k === 'f') store.setUI({ tool: 'window', placeCatalogId: null });
    }
  });

  // --- Reactive UI Sync + Debounced IndexedDB Autosave ---
  let saveTimer = null;

  function scheduleSave() {
    savePillEl.textContent = t('saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      try {
        const thumb = view2d.captureThumbnail();
        await saveProject(store.getState().project, thumb);
        savePillEl.textContent = t('saved');
      } catch {
        savePillEl.textContent = '⚠';
      }
    }, 800);
  }

  function syncUI(snap) {
    const { project, level, ui, canUndo, canRedo, reason } = snap;

    // Workspace layout mode
    workspaceEl.dataset.view = ui.viewMode;

    // Active view buttons
    document.querySelectorAll('[data-view-mode]').forEach((b) => {
      b.classList.toggle('is-active', b.getAttribute('data-view-mode') === ui.viewMode);
    });

    // Active tool buttons
    document.querySelectorAll('[data-tool]').forEach((b) => {
      b.classList.toggle('is-active', b.getAttribute('data-tool') === ui.tool);
    });

    document.getElementById('btn-undo').disabled = !canUndo;
    document.getElementById('btn-redo').disabled = !canRedo;

    const snapBtn = document.getElementById('btn-snap');
    snapBtn.classList.toggle('is-active', ui.snapEnabled);
    snapBtn.textContent = ui.snapEnabled ? t('snapOn') : t('snapOff');

    const camBtn = document.getElementById('btn-cam-mode');
    camBtn.classList.toggle('is-active', ui.cameraMode === 'walk');
    camBtn.textContent = ui.cameraMode === 'walk' ? t('walkCam') : t('orbitCam');
    walkHudEl.hidden = ui.cameraMode !== 'walk';

    const cutBtn = document.getElementById('btn-cutaway');
    cutBtn.textContent =
      ui.cutawayMode === 'auto' ? t('cutAuto') : ui.cutawayMode === 'high' ? t('cutHigh') : t('cutLow');

    const lightBtn = document.getElementById('btn-lights');
    lightBtn.classList.toggle('is-active', ui.lightsOn);
    lightBtn.textContent = ui.lightsOn ? t('lightsOn') : t('lightsOff');

    // Contextual hint bar
    let hint = '';
    if (ui.tool === 'wall') hint = t('wallHint');
    else if (ui.tool === 'room') hint = t('roomHint');
    else if (ui.tool === 'door' || ui.tool === 'window') hint = t('openingHint');
    else if (ui.tool === 'place') hint = t('clickToPlace');
    else if (ui.tool === 'calibrate') hint = t('calibrateHint');
    else if (ui.cameraMode === 'walk') hint = t('walkHint');
    hintBarEl.textContent = hint;
    hintBarEl.hidden = !hint;

    // Project title readout
    const titleEl = document.getElementById('ds-project-title');
    if (titleEl) titleEl.textContent = project.meta.name || 'Domus Studio';

    // Ergonomics live badge
    const ergo = analyzeErgonomics(level);
    ergoBadgeEl.textContent = `${ergo.score}`;
    ergoBadgeEl.className = `ds-ergo-dot ${ergo.score >= 85 ? 'is-ok' : ergo.score >= 60 ? 'is-warn' : 'is-bad'}`;

    renderLevelTabs();
    renderInspector(inspectorEl, store, {
      onToast: toast,
      onFocusPoint: (x, y) => view2d.focusWorldPoint(x, y, 0.09),
      onSitItem: (it) => view3d.sitAtItem(it),
      onPetHappy: (id) => {
        view3d.petHappy(id);
        const it = store.getState().level.items.find((x) => x.id === id);
        const sp = it ? CATALOG_ITEMS.find((c) => c.id === it.catalogId)?.petSpecies : 'dog';
        cozyAudio.playPetSound(sp || 'dog');
      }
    });

    cozyAudio.updateMix(getAudioMixState());

    if (reason === 'geometry' || reason === 'items' || reason === 'levels' || reason === 'meta' || reason === 'blueprint' || reason === 'history') {
      scheduleSave();
    }
  }

  store.subscribe(syncUI);

  // Sync language changes from ProjectShell
  window.addEventListener('project:langchange', (e) => {
    if (e.detail?.lang) {
      setLang(e.detail.lang);
      applyStaticI18n();
      renderCatalogCategories();
      renderCatalogItems();
      syncUI(store.getState());
    }
  });

  // Offline readiness indicator from SW
  window.addEventListener('domus:sw-ready', () => {
    offlinePillEl.hidden = false;
  });

  renderCatalogCategories();
  renderCatalogItems();
  syncUI(store.getState());
  await hydrateBlueprints();

  // Fit cameras after layout stabilizes
  requestAnimationFrame(() => {
    view2d.resize();
    view2d.fitToContent();
    view3d.resize();
    view3d.fitCameraToHouse();
  });

  // Save initial starter project on first visit
  scheduleSave();
}

bootstrap();
