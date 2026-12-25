/**
 * Domus Studio — Cozy Real-Time 3D Engine (Three.js r160).
 * Features 5 cozy atmospheres (Golden Garden, Tuscan Sunset, Winter Snow,
 * Cozy Night, Mediterranean), warmth slider, soft surrounding diorama trees,
 * Orbit + Auto-Cutaway, First-Person Walkthrough, 3D dragging, and PNG snapshot.
 */

import * as THREE from '../../../../games/_vendor/three.module.js';
import { buildArchitectureGroup } from './arch-builder.js';
import { buildFurnitureItem3D } from './furniture-builder.js';
import { createPetManager } from './pet-manager.js';
import { createWeatherSystem } from './weather.js';
import { buildNodeMap, pointToSegmentProjection, snapItemToWall, wallEndpoints } from '../core/geometry.js';
import { getCatalogItem } from '../core/catalog.js';

export const ATMOSPHERES = [
  {
    id: 'golden_garden',
    nameIt: 'Giardino Dorato',
    nameEn: 'Golden Garden',
    sky: 0xe6d9c5,
    ground: 0x76965d,
    sun: 0xffe4b8,
    hemiSky: 0xfff3df,
    hemiGround: 0x856d54,
    sunIntensity: 1.32,
    hemiIntensity: 0.86,
    treeLeaf: 0x5c8c4c,
    forceLights: false
  },
  {
    id: 'tuscan_sunset',
    nameIt: 'Tramonto Toscano',
    nameEn: 'Tuscan Sunset',
    sky: 0xeeb088,
    ground: 0x8a7d52,
    sun: 0xffa65c,
    hemiSky: 0xffd7b3,
    hemiGround: 0x6e513e,
    sunIntensity: 1.24,
    hemiIntensity: 0.78,
    treeLeaf: 0x6d7f46,
    forceLights: true
  },
  {
    id: 'winter_snow',
    nameIt: 'Sera Invernale',
    nameEn: 'Winter Snow',
    sky: 0x9cb3c9,
    ground: 0xe6edf4,
    sun: 0xffe8cc,
    hemiSky: 0xd4e2f0,
    hemiGround: 0x7d8a99,
    sunIntensity: 0.95,
    hemiIntensity: 0.76,
    treeLeaf: 0x3b634b,
    forceLights: true
  },
  {
    id: 'cozy_night',
    nameIt: 'Notte Intima',
    nameEn: 'Cozy Night',
    sky: 0x161c2b,
    ground: 0x2a3329,
    sun: 0x7b96c4,
    hemiSky: 0x364362,
    hemiGround: 0x221b18,
    sunIntensity: 0.3,
    hemiIntensity: 0.45,
    treeLeaf: 0x263d2d,
    forceLights: true
  },
  {
    id: 'mediterranean',
    nameIt: 'Sole Mediterraneo',
    nameEn: 'Mediterranean Sun',
    sky: 0xcbe5f5,
    ground: 0xcab89a,
    sun: 0xfff6e5,
    hemiSky: 0xf4f9ff,
    hemiGround: 0x9c886c,
    sunIntensity: 1.42,
    hemiIntensity: 0.88,
    treeLeaf: 0x6c8c58,
    forceLights: false
  }
];

export function createViewer3D(container, store, callbacks = {}) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe6d9c5);
  scene.fog = new THREE.Fog(0xe6d9c5, 24, 65);

  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 140);

  // Exterior ground
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x76965d, roughness: 0.96 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.056;
  ground.receiveShadow = true;
  scene.add(ground);

  // Cozy diorama perimeter trees & garden ambiance
  const sceneryGroup = new THREE.Group();
  const treeLeafMat = new THREE.MeshStandardMaterial({ color: 0x5c8c4c, roughness: 0.88 });
  const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4b34, roughness: 0.9 });
  scene.add(sceneryGroup);

  function rebuildPerimeterScenery(cx, cz, radius) {
    sceneryGroup.clear();
    const ring = Math.max(9, radius + 4.5);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.23;
      const distR = ring + (i % 3) * 2.8;
      const tx = cx + Math.cos(a) * distR;
      const tz = cz + Math.sin(a) * distR;
      const scale = 0.85 + (i % 4) * 0.25;
      const tree = new THREE.Group();
      tree.position.set(tx, -0.05, tz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.2 * scale, 1.5 * scale, 7), treeTrunkMat);
      trunk.position.y = 0.75 * scale;
      trunk.castShadow = true;
      const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05 * scale, 1), treeLeafMat);
      crown1.position.y = 1.9 * scale;
      crown1.castShadow = true;
      const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75 * scale, 1), treeLeafMat);
      crown2.position.set(0.45 * scale, 2.55 * scale, 0.2 * scale);
      tree.add(trunk, crown1, crown2);
      sceneryGroup.add(tree);
    }
  }

  // Warm daylight rig
  const hemiLight = new THREE.HemisphereLight(0xfff3df, 0x856d54, 0.86);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffe4b8, 1.32);
  sunLight.castShadow = true;
  const isMobile = window.matchMedia?.('(max-width: 768px)').matches;
  const shadowSize = isMobile ? 1024 : 2048;
  sunLight.shadow.mapSize.set(shadowSize, shadowSize);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 55;
  sunLight.shadow.camera.left = -18;
  sunLight.shadow.camera.right = 18;
  sunLight.shadow.camera.top = 18;
  sunLight.shadow.camera.bottom = -18;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const contentGroup = new THREE.Group();
  scene.add(contentGroup);
  const petManager = createPetManager(scene);
  const weatherSystem = createWeatherSystem(scene);
  let cutawayWalls = [];

  const orbit = {
    target: new THREE.Vector3(5, 0.8, 3.5),
    radius: 13.5,
    theta: 0.72,
    phi: 0.92,
    desiredTarget: new THREE.Vector3(5, 0.8, 3.5),
    desiredRadius: 13.5,
    desiredTheta: 0.72,
    desiredPhi: 0.92
  };

  const walk = {
    pos: new THREE.Vector3(2.8, 1.65, 3.2),
    yaw: 0.4,
    pitch: -0.05,
    keys: new Set(),
    joyX: 0,
    joyY: 0
  };

  const raycaster = new THREE.Raycaster();
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const pointerState = {
    pointers: new Map(),
    mode: null,
    lastX: 0,
    lastY: 0,
    downX: 0,
    downY: 0,
    pinchDist: 0,
    dragItemId: null,
    dragOffset: new THREE.Vector3()
  };

  function disposeObject(obj) {
    obj.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
    });
  }

  function updateEnvironment() {
    const { project } = store.getState();
    const env = project.environment || {};
    const hour = env.sunHour ?? 16.5;
    const warmth = env.warmth ?? 0.72;
    const atmo = ATMOSPHERES.find((a) => a.id === env.atmosphere) || ATMOSPHERES[0];
    const northRad = ((project.meta?.northAngleDeg || 0) * Math.PI) / 180;

    const t = Math.max(0, Math.min(1, (hour - 6) / 14));
    const sunElev = Math.sin(t * Math.PI) * 1.15 + 0.1;
    const sunAzim = northRad + (t - 0.5) * Math.PI * 1.15;
    const distSun = 24;

    sunLight.position.set(
      orbit.target.x + Math.cos(sunElev) * Math.sin(sunAzim) * distSun,
      Math.max(1.8, Math.sin(sunElev) * distSun),
      orbit.target.z + Math.cos(sunElev) * Math.cos(sunAzim) * distSun
    );
    sunLight.target.position.copy(orbit.target);

    const isHourNight = hour < 6.2 || hour > 19.8;
    const isHourGolden = (hour >= 6.2 && hour < 8.4) || (hour > 17.0 && hour <= 19.8);

    const skyCol = new THREE.Color(atmo.sky);
    const sunCol = new THREE.Color(atmo.sun);
    const hemiSkyCol = new THREE.Color(atmo.hemiSky);
    const hemiGndCol = new THREE.Color(atmo.hemiGround);

    if (atmo.id === 'golden_garden' || atmo.id === 'mediterranean') {
      if (isHourNight) {
        skyCol.setHex(0x161d2b);
        sunCol.setHex(0x7894c2);
        hemiSkyCol.setHex(0x323f5c);
      } else if (isHourGolden) {
        skyCol.lerp(new THREE.Color(0xefb48b), 0.6);
        sunCol.lerp(new THREE.Color(0xffa459), 0.65);
      }
    }

    // Apply user warmth slider (0 = crisp daylight, 1 = extra cozy golden amber glow)
    const cozyAmber = new THREE.Color(0xffc985);
    sunCol.lerp(cozyAmber, warmth * 0.35);
    hemiSkyCol.lerp(new THREE.Color(0xffe9c7), warmth * 0.28);

    scene.background.copy(skyCol);
    scene.fog.color.copy(skyCol);
    sunLight.color.copy(sunCol);
    sunLight.intensity = isHourNight && atmo.id !== 'cozy_night' ? 0.32 : atmo.sunIntensity;
    hemiLight.color.copy(hemiSkyCol);
    hemiLight.groundColor.copy(hemiGndCol);
    hemiLight.intensity = isHourNight && atmo.id !== 'cozy_night' ? 0.48 : atmo.hemiIntensity;
    groundMat.color.setHex(atmo.ground);
    treeLeafMat.color.setHex(atmo.treeLeaf);
    renderer.toneMappingExposure = 1.06 + warmth * 0.08;
  }

  function rebuildScene() {
    disposeObject(contentGroup);
    contentGroup.clear();

    const { project, ui } = store.getState();
    const { root, cutawayWalls: cw } = buildArchitectureGroup(project, ui.levelIndex, { showAllLevels: true });
    cutawayWalls = cw;
    contentGroup.add(root);

    const hour = project.environment?.sunHour ?? 16.5;
    const atmo = ATMOSPHERES.find((a) => a.id === project.environment?.atmosphere) || ATMOSPHERES[0];
    const autoLights = ui.lightsOn || atmo.forceLights || hour < 7.0 || hour > 18.2;

    for (let li = 0; li <= ui.levelIndex; li++) {
      const lvl = project.levels[li];
      if (!lvl) continue;
      const elevM = (lvl.elevationMm || 0) / 1000;
      for (const item of lvl.items || []) {
        const def = getCatalogItem(item.catalogId);
        if (def?.meshType === 'glb_pet') continue; // managed live by Blender PetManager
        const isSel = li === ui.levelIndex && ui.selection?.type === 'item' && ui.selection.id === item.id;
        const mesh = buildFurnitureItem3D(item, {
          lightsOn: autoLights,
          selected: isSel,
          levelElevM: elevM
        });
        contentGroup.add(mesh);
      }
    }

    petManager.syncWithProject(project, ui.levelIndex, ui);
    updateEnvironment();

    // Update weather & rising chimney/hearth smoke sources
    const envWeather = project.environment?.weather || 'auto';
    let resolvedWeather = envWeather;
    if (envWeather === 'auto') {
      const atmoId = project.environment?.atmosphere || 'golden_garden';
      if (atmoId === 'winter_snow') resolvedWeather = 'snow';
      else if (atmoId === 'cozy_night') resolvedWeather = 'fireflies';
      else resolvedWeather = 'clear';
    }
    weatherSystem.setMode(resolvedWeather);
    weatherSystem.setCenter(orbit.desiredTarget);

    const smokeSources = [];
    const activeLvl = project.levels[ui.levelIndex];
    if (activeLvl && ui.lightsOn) {
      for (const it of activeLvl.items || []) {
        if ((it.catalogId === 'fireplace' || it.catalogId === 'fireplace_wood') && it.lightOn !== false) {
          smokeSources.push({
            x: it.xMm / 1000,
            y: (activeLvl.elevationMm || 0) / 1000 + (it.catalogId === 'fireplace_wood' ? 2.25 : 1.38),
            z: it.yMm / 1000
          });
        }
      }
    }
    weatherSystem.setSmokeSources(smokeSources);
  }

  function fitCameraToHouse() {
    const { level } = store.getState();
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const n of level.nodes || []) {
      const x = n.x / 1000;
      const z = n.y / 1000;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    if (!Number.isFinite(minX)) {
      minX = 0; maxX = 8; minZ = 0; maxZ = 6;
    }
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const elev = (level.elevationMm || 0) / 1000;
    const span = Math.max(5, Math.hypot(maxX - minX, maxZ - minZ));

    orbit.desiredTarget.set(cx, elev + 0.9, cz);
    orbit.desiredRadius = span * 1.12;
    orbit.desiredPhi = 0.9;
    orbit.desiredTheta = 0.65;

    rebuildPerimeterScenery(cx, cz, span * 0.65);

    const firstRoom = level.rooms?.[0];
    if (firstRoom?.centroidMm) {
      walk.pos.set(firstRoom.centroidMm.x / 1000, elev + 1.65, firstRoom.centroidMm.y / 1000);
    } else {
      walk.pos.set(cx, elev + 1.65, cz);
    }
  }

  function updateCutaway(dt) {
    const { ui } = store.getState();
    const mode = ui.cameraMode === 'walk' ? 'high' : ui.cutawayMode;
    const camPos = camera.position;

    for (const cw of cutawayWalls) {
      let targetScaleY = 1;
      if (mode === 'low') {
        targetScaleY = 0.16;
      } else if (mode === 'auto' && cw.isExterior) {
        const toCam = new THREE.Vector3().subVectors(camPos, cw.mid).normalize();
        const dot = cw.normal.dot(toCam);
        if (dot > 0.25 && orbit.phi > 0.35) {
          targetScaleY = 0.14;
        }
      }
      const next = THREE.MathUtils.lerp(cw.group.scale.y, targetScaleY, Math.min(1, dt * 10));
      cw.group.scale.y = next;
      if (cw.openingGroup) cw.openingGroup.visible = next > 0.55;
    }
  }

  function stepWalkthrough(dt) {
    const { level } = store.getState();
    const elev = (level.elevationMm || 0) / 1000;
    const speed = 3.2;

    let fwd = 0;
    let strafe = 0;
    if (walk.keys.has('KeyW') || walk.keys.has('ArrowUp')) fwd += 1;
    if (walk.keys.has('KeyS') || walk.keys.has('ArrowDown')) fwd -= 1;
    if (walk.keys.has('KeyD') || walk.keys.has('ArrowRight')) strafe += 1;
    if (walk.keys.has('KeyA') || walk.keys.has('ArrowLeft')) strafe -= 1;

    fwd -= walk.joyY;
    strafe += walk.joyX;

    if (Math.abs(fwd) > 0.01 || Math.abs(strafe) > 0.01) {
      const len = Math.hypot(fwd, strafe);
      if (len > 1) { fwd /= len; strafe /= len; }
      const sin = Math.sin(walk.yaw);
      const cos = Math.cos(walk.yaw);
      const dx = (-sin * fwd + cos * strafe) * speed * dt;
      const dz = (-cos * fwd - sin * strafe) * speed * dt;

      const candX = walk.pos.x + dx;
      const candZ = walk.pos.z + dz;
      if (!collidesWithSolidWall(candX * 1000, candZ * 1000, level)) {
        walk.pos.x = candX;
        walk.pos.z = candZ;
      } else if (!collidesWithSolidWall(candX * 1000, walk.pos.z * 1000, level)) {
        walk.pos.x = candX;
      } else if (!collidesWithSolidWall(walk.pos.x * 1000, candZ * 1000, level)) {
        walk.pos.z = candZ;
      }
    }

    walk.pos.y = THREE.MathUtils.lerp(walk.pos.y, elev + 1.65, Math.min(1, dt * 8));
    camera.position.copy(walk.pos);
    camera.quaternion.setFromEuler(new THREE.Euler(walk.pitch, walk.yaw, 0, 'YXZ'));
  }

  function collidesWithSolidWall(xMm, yMm, level) {
    const nm = buildNodeMap(level);
    const radius = 230;
    for (const w of level.walls || []) {
      const ep = wallEndpoints(w, nm);
      if (!ep) continue;
      const proj = pointToSegmentProjection(xMm, yMm, ep.a.x, ep.a.y, ep.b.x, ep.b.y);
      if (proj.dist < w.thicknessMm / 2 + radius) {
        const len = Math.hypot(ep.b.x - ep.a.x, ep.b.y - ep.a.y);
        const along = proj.t * len;
        const inDoor = (w.openings || []).some(
          (op) => op.sillHeightMm === 0 && along >= op.offsetMm + 80 && along <= op.offsetMm + op.widthMm - 80
        );
        if (!inDoor) return true;
      }
    }
    return false;
  }

  function updateOrbitCamera(dt) {
    const k = Math.min(1, dt * 12);
    orbit.target.lerp(orbit.desiredTarget, k);
    orbit.radius = THREE.MathUtils.lerp(orbit.radius, orbit.desiredRadius, k);
    orbit.theta = THREE.MathUtils.lerp(orbit.theta, orbit.desiredTheta, k);
    orbit.phi = THREE.MathUtils.lerp(orbit.phi, orbit.desiredPhi, k);

    const sinPhi = Math.sin(orbit.phi);
    camera.position.set(
      orbit.target.x + orbit.radius * sinPhi * Math.sin(orbit.theta),
      orbit.target.y + orbit.radius * Math.cos(orbit.phi),
      orbit.target.z + orbit.radius * sinPhi * Math.cos(orbit.theta)
    );
    camera.lookAt(orbit.target);
  }

  function setRayFromClient(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
  }

  function pickAt(clientX, clientY) {
    setRayFromClient(clientX, clientY);
    const petsRoot = scene.getObjectByName('pets_root');
    const targets = petsRoot ? [petsRoot, ...contentGroup.children] : contentGroup.children;
    const hits = raycaster.intersectObjects(targets, true);
    for (const h of hits) {
      const ud = h.object.userData;
      if (ud?.selectType) return { ...ud, point: h.point };
    }
    return null;
  }

  function onPointerDown(e) {
    const dom = renderer.domElement;
    dom.setPointerCapture?.(e.pointerId);
    pointerState.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    pointerState.lastX = e.clientX;
    pointerState.lastY = e.clientY;
    pointerState.downX = e.clientX;
    pointerState.downY = e.clientY;

    if (pointerState.pointers.size === 2) {
      const pts = [...pointerState.pointers.values()];
      pointerState.pinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      pointerState.mode = 'pinch';
      return;
    }

    const { ui, level } = store.getState();
    if (ui.cameraMode === 'walk') {
      pointerState.mode = 'walkLook';
      return;
    }
    if (e.button === 2 || e.button === 1 || e.shiftKey) {
      pointerState.mode = 'pan';
      return;
    }

    const picked = pickAt(e.clientX, e.clientY);
    if (picked?.selectType === 'item' && ui.selection?.type === 'item' && ui.selection.id === picked.itemId) {
      const item = level.items.find((i) => i.id === picked.itemId);
      if (item && !item.locked) {
        dragPlane.constant = -((level.elevationMm || 0) / 1000);
        const hitPt = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(dragPlane, hitPt)) {
          store.checkpointHistory();
          pointerState.mode = 'dragItem';
          pointerState.dragItemId = item.id;
          pointerState.dragOffset.set(item.xMm / 1000 - hitPt.x, 0, item.yMm / 1000 - hitPt.z);
          return;
        }
      }
    }

    pointerState.mode = 'orbit';
  }

  function onPointerMove(e) {
    if (!pointerState.pointers.has(e.pointerId)) return;
    pointerState.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointerState.mode === 'pinch' && pointerState.pointers.size === 2) {
      const pts = [...pointerState.pointers.values()];
      const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      orbit.desiredRadius = Math.max(3, Math.min(36, orbit.desiredRadius * (pointerState.pinchDist / d)));
      pointerState.pinchDist = d;
      return;
    }

    const dx = e.clientX - pointerState.lastX;
    const dy = e.clientY - pointerState.lastY;
    pointerState.lastX = e.clientX;
    pointerState.lastY = e.clientY;

    if (pointerState.mode === 'walkLook') {
      walk.yaw -= dx * 0.0055;
      walk.pitch = Math.max(-1.0, Math.min(1.0, walk.pitch - dy * 0.0045));
      return;
    }
    if (pointerState.mode === 'orbit') {
      orbit.desiredTheta -= dx * 0.007;
      orbit.desiredPhi = Math.max(0.18, Math.min(1.48, orbit.desiredPhi - dy * 0.006));
      return;
    }
    if (pointerState.mode === 'pan') {
      const panSpeed = orbit.desiredRadius * 0.0014;
      const right = new THREE.Vector3(Math.cos(orbit.theta), 0, -Math.sin(orbit.theta));
      const forward = new THREE.Vector3(-Math.sin(orbit.theta), 0, -Math.cos(orbit.theta));
      orbit.desiredTarget.addScaledVector(right, -dx * panSpeed);
      orbit.desiredTarget.addScaledVector(forward, dy * panSpeed);
      return;
    }
    if (pointerState.mode === 'dragItem' && pointerState.dragItemId) {
      const { level, ui } = store.getState();
      const item = level.items.find((i) => i.id === pointerState.dragItemId);
      if (!item) return;
      setRayFromClient(e.clientX, e.clientY);
      const hitPt = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(dragPlane, hitPt)) {
        let nx = (hitPt.x + pointerState.dragOffset.x) * 1000;
        let ny = (hitPt.z + pointerState.dragOffset.z) * 1000;
        let rot = item.rotationDeg;
        let hostWallId = null;
        const def = getCatalogItem(item.catalogId);
        if (ui.snapEnabled && def?.wallSnap) {
          const ws = snapItemToWall(nx, ny, item.dimensionsMm.d, level);
          if (ws) {
            nx = ws.xMm; ny = ws.yMm; rot = ws.rotationDeg; hostWallId = ws.hostWallId;
          }
        }
        store.updateItem(
          item.id,
          { xMm: Math.round(nx / 25) * 25, yMm: Math.round(ny / 25) * 25, rotationDeg: rot, hostWallId },
          { recordHistory: false }
        );
      }
    }
  }

  function onPointerUp(e) {
    pointerState.pointers.delete(e.pointerId);
    const moved = Math.hypot(e.clientX - pointerState.downX, e.clientY - pointerState.downY);
    if (moved < 6 && pointerState.mode !== 'dragItem' && pointerState.mode !== 'pinch') {
      if (store.getState().ui.cameraMode === 'orbit') {
        const picked = pickAt(e.clientX, e.clientY);
        if (picked?.selectType === 'item') store.setUI({ selection: { type: 'item', id: picked.itemId } });
        else if (picked?.selectType === 'opening') {
          const lvl = store.getState().level;
          const wall = lvl.walls.find((w) => w.id === picked.wallId);
          const op = wall?.openings.find((o) => o.id === picked.openingId);
          if (wall && op && op.type.startsWith('door')) {
            store.updateOpening(wall.id, op.id, { isOpen: op.isOpen === false });
            callbacks?.onDoorToggle?.();
          }
          store.setUI({ selection: { type: 'opening', id: picked.openingId, wallId: picked.wallId } });
        }
        else if (picked?.selectType === 'wall') store.setUI({ selection: { type: 'wall', id: picked.wallId } });
        else if (picked?.selectType === 'room') store.setUI({ selection: { type: 'room', id: picked.roomId } });
        else store.setUI({ selection: null });
      }
    }
    if (pointerState.pointers.size < 2) {
      pointerState.mode = null;
      pointerState.dragItemId = null;
    }
  }

  function onWheel(e) {
    e.preventDefault();
    if (store.getState().ui.cameraMode !== 'orbit') return;
    orbit.desiredRadius = Math.max(3, Math.min(38, orbit.desiredRadius * (e.deltaY > 0 ? 1.1 : 0.91)));
  }

  function onKeyDown(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    walk.keys.add(e.code);
  }
  function onKeyUp(e) {
    walk.keys.delete(e.code);
  }

  const dom = renderer.domElement;
  dom.addEventListener('pointerdown', onPointerDown);
  dom.addEventListener('pointermove', onPointerMove);
  dom.addEventListener('pointerup', onPointerUp);
  dom.addEventListener('pointercancel', onPointerUp);
  dom.addEventListener('wheel', onWheel, { passive: false });
  dom.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function resize() {
    const rect = container.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
    renderer.setSize(rect.width, rect.height, false);
  }

  const ro = new ResizeObserver(() => resize());
  ro.observe(container);

  let lastTime = performance.now();
  let animId = 0;

  function animate(now) {
    animId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const rect = container.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const { project, ui } = store.getState();
    if (ui.cameraMode === 'walk') stepWalkthrough(dt);
    else updateOrbitCamera(dt);
    updateCutaway(dt);
    petManager.update(dt, now * 0.001, project);
    weatherSystem.update(dt, now * 0.001);
    renderer.render(scene, camera);
  }

  const unsub = store.subscribe((snap) => {
    if (snap.reason === 'env') {
      updateEnvironment();
      rebuildScene();
    } else if (snap.reason !== 'ui' || snap.ui.selection !== undefined) {
      rebuildScene();
    }
    if (snap.reason === 'load') {
      fitCameraToHouse();
    }
  });

  rebuildScene();
  fitCameraToHouse();
  resize();
  animId = requestAnimationFrame(animate);

  return {
    resize,
    fitCameraToHouse,
    setWalkJoystick(x, y) {
      walk.joyX = x;
      walk.joyY = y;
    },
    captureSnapshotPNG(filename = 'domus-3d-render.png') {
      renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      return url;
    },
    petHappy(itemId) {
      petManager.triggerHappy(itemId);
    },
    sitAtItem(item) {
      const elev = (store.getState().level.elevationMm || 0) / 1000;
      const rad = -((item.rotationDeg || 0) * Math.PI) / 180;
      walk.pos.set(item.xMm / 1000, elev + 1.15, item.yMm / 1000);
      walk.yaw = rad + Math.PI;
      walk.pitch = -0.05;
      store.setUI({ cameraMode: 'walk' });
    },
    getSceneForExport() {
      return contentGroup;
    },
    captureDataUrl() {
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL('image/png');
    },
    destroy() {
      cancelAnimationFrame(animId);
      unsub();
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      petManager.destroy();
      weatherSystem.destroy();
      disposeObject(contentGroup);
      renderer.dispose();
    }
  };
}
