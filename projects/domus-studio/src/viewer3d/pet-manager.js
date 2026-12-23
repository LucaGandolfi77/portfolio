/**
 * Domus Studio — Blender GLB Pet & Aquatic Habitat Loader + Autonomous Roaming AI.
 * Loads sculpted Blender 5.3 GLB models via vendored GLTFLoader, applies live per-slot
 * custom colors (primary, secondary, accent, eyes), and drives species-specific animations:
 * - Dogs, cats, bunnies, tortoises, hamsters & guinea pigs roaming freely through rooms & doorways
 * - Schooling swimming fish + rising bubbles in tropical aquariums & goldfish bowls
 * - Spinning hamster wheel + nibbling rodents
 * - Perching/fluttering parrots & caged canaries
 * - Basking & swimming water turtles in aqua-terrariums
 */

import * as THREE from '../../../../games/_vendor/three.module.js';
import { GLTFLoader } from '../../../../games/_vendor/three-addons/GLTFLoader.js';
import { getCatalogItem } from '../core/catalog.js';
import { buildNodeMap, pointInPolygon, pointToSegmentProjection, wallEndpoints } from '../core/geometry.js';
import { getRoomPolygon } from '../core/rooms.js';

const loader = new GLTFLoader();
const templateCache = new Map(); // glbUrl -> Promise<THREE.Group>

function loadGLBTemplate(url) {
  if (!templateCache.has(url)) {
    templateCache.set(
      url,
      new Promise((resolve, reject) => {
        loader.load(
          url,
          (gltf) => resolve(gltf.scene),
          undefined,
          (err) => {
            console.warn('[PetManager] Failed to load GLB:', url, err);
            reject(err);
          }
        );
      })
    );
  }
  return templateCache.get(url);
}

function applyPetMaterials(root, item, def, lightsOn) {
  const colors = { ...(def.defaultColors || {}), ...(item.colors || {}) };
  const isLit = lightsOn && item.lightOn !== false;

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    obj.castShadow = true;
    obj.receiveShadow = true;

    const srcMat = obj.material;
    const mat = srcMat.clone();
    const name = (mat.name || '').toLowerCase();

    if (name.includes('mat_primary') && colors.primary) {
      mat.color.set(colors.primary);
    } else if (name.includes('mat_secondary') && colors.secondary) {
      mat.color.set(colors.secondary);
    } else if (name.includes('mat_accent') && colors.accent) {
      mat.color.set(colors.accent);
    } else if (name.includes('mat_eyes') && colors.eyes) {
      mat.color.set(colors.eyes);
    } else if (name.includes('mat_glass')) {
      mat.transparent = true;
      mat.opacity = 0.22;
      mat.roughness = 0.06;
      mat.depthWrite = false;
      mat.side = THREE.DoubleSide;
      obj.castShadow = false;
    } else if (name.includes('mat_water')) {
      mat.transparent = true;
      mat.opacity = 0.28;
      mat.roughness = 0.08;
      mat.depthWrite = false;
      obj.castShadow = false;
    } else if (name.includes('mat_bubble')) {
      mat.transparent = true;
      mat.opacity = 0.58;
      mat.depthWrite = false;
      obj.castShadow = false;
    } else if (name.includes('mat_glow')) {
      mat.emissive = new THREE.Color(isLit ? 0xffe6aa : 0x000000);
      mat.emissiveIntensity = isLit ? 2.2 : 0;
    }

    obj.material = mat;
    obj.userData.selectType = 'item';
    obj.userData.itemId = item.id;
  });
}

function indexParts(root) {
  const map = new Map();
  root.traverse((obj) => {
    if (obj.name) map.set(obj.name, obj);
  });
  return map;
}

export function createPetManager(parentGroup) {
  const container = new THREE.Group();
  container.name = 'pets_root';
  parentGroup.add(container);

  // Persistent per-item runtime records (preserved across unrelated scene rebuilds!)
  const instances = new Map(); // itemId -> record
  let petsPaused = false;

  function disposeRecord(rec) {
    container.remove(rec.wrapper);
    rec.wrapper.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }

  function findContainingRoom(xMm, yMm, level) {
    const nm = buildNodeMap(level);
    for (const r of level.rooms || []) {
      const poly = getRoomPolygon(r, nm);
      if (poly.length >= 3 && pointInPolygon(xMm, yMm, poly)) return { room: r, poly };
    }
    return null;
  }

  function pickWaypoint(rec, level) {
    // Smart pet AI: dogs, cats, bunnies & hamsters occasionally visit bowls or pet beds!
    if (['dog', 'cat', 'bunny', 'hamster'].includes(rec.def.petSpecies) && Math.random() < 0.28) {
      const poi = (level.items || []).filter((it) => {
        const d = getCatalogItem(it.catalogId);
        return d?.isPetBowl || it.catalogId === 'pet_bed' || it.catalogId === 'cat_tree';
      });
      if (poi.length > 0) {
        const pick = poi[Math.floor(Math.random() * poi.length)];
        return { x: pick.xMm / 1000, z: pick.yMm / 1000, isPoi: true };
      }
    }

    const nm = buildNodeMap(level);
    const rooms = level.rooms || [];
    if (!rooms.length) {
      return {
        x: rec.homeX + (Math.random() - 0.5) * 3.0,
        z: rec.homeZ + (Math.random() - 0.5) * 3.0
      };
    }

    let candidateRooms = rooms;
    if (rec.roamMode === 'room') {
      const homeRoom = findContainingRoom(rec.homeX * 1000, rec.homeZ * 1000, level);
      if (homeRoom) candidateRooms = [homeRoom.room];
    }

    for (let attempt = 0; attempt < 24; attempt++) {
      const room = candidateRooms[Math.floor(Math.random() * candidateRooms.length)];
      const poly = getRoomPolygon(room, nm);
      const b = room.boundsMm;
      if (!b || poly.length < 3) continue;
      const pad = 420;
      const rx = b.minX + pad + Math.random() * Math.max(200, b.maxX - b.minX - pad * 2);
      const ry = b.minY + pad + Math.random() * Math.max(200, b.maxY - b.minY - pad * 2);
      if (pointInPolygon(rx, ry, poly) && !hitsSolidWall(rx, ry, level, 260)) {
        return { x: rx / 1000, z: ry / 1000 };
      }
    }
    return { x: rec.homeX, z: rec.homeZ };
  }

  function hitsSolidWall(xMm, yMm, level, radiusMm = 240) {
    const nm = buildNodeMap(level);
    for (const w of level.walls || []) {
      const ep = wallEndpoints(w, nm);
      if (!ep) continue;
      const proj = pointToSegmentProjection(xMm, yMm, ep.a.x, ep.a.y, ep.b.x, ep.b.y);
      if (proj.dist < w.thicknessMm / 2 + radiusMm) {
        const len = Math.hypot(ep.b.x - ep.a.x, ep.b.y - ep.a.y);
        const along = proj.t * len;
        const inDoor = (w.openings || []).some(
          (op) => op.sillHeightMm === 0 && along >= op.offsetMm + 60 && along <= op.offsetMm + op.widthMm - 60
        );
        if (!inDoor) return true;
      }
    }
    return false;
  }

  function isInsideAnyRoom(xMm, yMm, level) {
    const rooms = level.rooms || [];
    if (!rooms.length) return true;
    const nm = buildNodeMap(level);
    for (const r of rooms) {
      const poly = getRoomPolygon(r, nm);
      if (poly.length >= 3 && pointInPolygon(xMm, yMm, poly)) return true;
    }
    return false;
  }

  function createSelectionRing(def, item) {
    const rad = Math.max(0.24, Math.hypot(item.dimensionsMm.w, item.dimensionsMm.d) / 2000);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(rad, rad + 0.04, 32),
      new THREE.MeshBasicMaterial({ color: 0xf0b265, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    ring.name = '__sel_ring__';
    return ring;
  }

  function syncWithProject(project, activeLevelIndex, ui) {
    const desiredIds = new Set();
    const hour = project.environment?.sunHour ?? 16.5;
    const autoLights = ui.lightsOn || hour < 7.0 || hour > 18.2;

    for (let li = 0; li <= activeLevelIndex; li++) {
      const lvl = project.levels[li];
      if (!lvl) continue;
      const elevM = (lvl.elevationMm || 0) / 1000;

      for (const item of lvl.items || []) {
        const def = getCatalogItem(item.catalogId);
        if (!def || def.meshType !== 'glb_pet' || !def.glb) continue;
        desiredIds.add(item.id);

        const isSel = li === activeLevelIndex && ui.selection?.type === 'item' && ui.selection.id === item.id;
        const sig = JSON.stringify({
          cat: item.catalogId,
          colors: item.colors,
          dims: item.dimensionsMm,
          flipX: item.flipX,
          lightOn: item.lightOn,
          autoLights,
          elevM,
          zMm: item.zMm,
          roamMode: item.roamMode
        });

        const existing = instances.get(item.id);
        const homeX = item.xMm / 1000;
        const homeZ = item.yMm / 1000;
        const homeYaw = -((item.rotationDeg || 0) * Math.PI) / 180;

        if (existing) {
          existing.levelIndex = li;
          existing.roamMode = item.roamMode || (def.petBehavior === 'roam' ? 'house' : 'stay');
          existing.elevM = elevM;
          existing.zOffM = (item.zMm || 0) / 1000;

          // If user dragged pet in 2D/3D (home changed), relocate pet cleanly!
          if (Math.hypot(existing.homeX - homeX, existing.homeZ - homeZ) > 0.05) {
            existing.homeX = homeX;
            existing.homeZ = homeZ;
            existing.x = homeX;
            existing.z = homeZ;
            existing.yaw = homeYaw;
            existing.target = null;
            existing.wrapper.position.set(homeX, elevM + existing.zOffM, homeZ);
            existing.wrapper.rotation.y = homeYaw;
          } else if (def.petBehavior !== 'roam' || existing.roamMode === 'stay') {
            existing.yaw = homeYaw;
            existing.wrapper.rotation.y = homeYaw;
          }

          // Update selection ring
          const oldRing = existing.wrapper.getObjectByName('__sel_ring__');
          if (oldRing) existing.wrapper.remove(oldRing);
          if (isSel) existing.wrapper.add(createSelectionRing(def, item));

          // Reapply colors/scale/lights if customized
          if (existing.sig !== sig && existing.model) {
            existing.sig = sig;
            applyPetMaterials(existing.model, item, def, autoLights);
            const sx = (item.dimensionsMm.w / def.w) * (item.flipX ? -1 : 1);
            const sy = item.dimensionsMm.h / def.h;
            const sz = item.dimensionsMm.d / def.d;
            existing.model.scale.set(sx, sy, sz);
            if (existing.tankLight) {
              existing.tankLight.intensity = autoLights && item.lightOn !== false ? existing.tankLightIntensity : 0;
            }
          }
          continue;
        }

        // Create new wrapper & load Blender GLB asynchronously
        const wrapper = new THREE.Group();
        wrapper.position.set(homeX, elevM + (item.zMm || 0) / 1000, homeZ);
        wrapper.rotation.y = homeYaw;
        if (isSel) wrapper.add(createSelectionRing(def, item));
        container.add(wrapper);

        const rec = {
          id: item.id,
          def,
          levelIndex: li,
          wrapper,
          model: null,
          parts: new Map(),
          homeX,
          homeZ,
          x: homeX,
          z: homeZ,
          yaw: homeYaw,
          elevM,
          zOffM: (item.zMm || 0) / 1000,
          roamMode: item.roamMode || (def.petBehavior === 'roam' ? 'house' : 'stay'),
          state: 'idle',
          stateTimer: 0.6 + Math.random() * 2.2,
          happyTimer: 0,
          target: null,
          phase: Math.random() * Math.PI * 2,
          fishAnchors: [],
          bubbleAnchors: [],
          tankLight: null,
          tankLightIntensity: 0,
          sig
        };
        instances.set(item.id, rec);

        loadGLBTemplate(def.glb).then((template) => {
          if (!instances.has(item.id)) return;
          const model = template.clone(true);
          applyPetMaterials(model, item, def, autoLights);
          const sx = (item.dimensionsMm.w / def.w) * (item.flipX ? -1 : 1);
          const sy = item.dimensionsMm.h / def.h;
          const sz = item.dimensionsMm.d / def.d;
          model.scale.set(sx, sy, sz);
          wrapper.add(model);
          rec.model = model;
          rec.parts = indexParts(model);

          // Record fish & bubble base positions inside aquariums for smooth swimming curves
          for (let i = 1; i <= 5; i++) {
            const f = rec.parts.get(`Fish_${i}`);
            if (f) {
              rec.fishAnchors.push({
                node: f,
                tail: rec.parts.get(`Fish_${i}_Tail`),
                baseY: f.position.y,
                phase: i * 1.35 + Math.random(),
                speed: 0.55 + (i % 3) * 0.22
              });
            }
          }
          for (let i = 1; i <= 6; i++) {
            const b = rec.parts.get(`Bubble_${i}`);
            if (b) {
              rec.bubbleAnchors.push({
                node: b,
                baseX: b.position.x,
                baseZ: b.position.z,
                offset: i * 0.17
              });
            }
          }

          // Add cozy warm aquatic / basking point light for lit enclosures
          if (def.id === 'pet_aquarium') {
            const tl = new THREE.PointLight(0x9ee8ff, autoLights && item.lightOn !== false ? 1.35 : 0, 5.0, 1.7);
            tl.position.set(0, 1.25, 0);
            wrapper.add(tl);
            rec.tankLight = tl;
            rec.tankLightIntensity = 1.35;
          } else if (def.id === 'pet_turtle_terrarium') {
            const tl = new THREE.PointLight(0xffcb78, autoLights && item.lightOn !== false ? 1.4 : 0, 4.5, 1.7);
            tl.position.set(0.28, 1.0, 0);
            wrapper.add(tl);
            rec.tankLight = tl;
            rec.tankLightIntensity = 1.4;
          }
        });
      }
    }

    // Remove deleted pets
    for (const [id, rec] of [...instances.entries()]) {
      if (!desiredIds.has(id)) {
        disposeRecord(rec);
        instances.delete(id);
      }
    }
  }

  function triggerHappy(itemId) {
    const rec = instances.get(itemId);
    if (rec) rec.happyTimer = 2.6;
  }

  function update(dt, elapsed, project) {
    if (petsPaused) return;

    for (const rec of instances.values()) {
      if (!rec.model) continue;
      const lvl = project.levels[rec.levelIndex];
      if (!lvl) continue;

      const sp = rec.def.petSpecies;
      const p = rec.parts;
      rec.phase += dt;

      // === 1. HABITAT ANIMATIONS (Fish, Hamster Wheel, Birds, Water Turtles) ===
      if (rec.def.petBehavior === 'habitat') {
        if (sp === 'fish' || sp === 'koi') {
          const isBowl = rec.def.id === 'pet_fishbowl';
          const isKoi = sp === 'koi';
          const rx = isBowl ? 0.085 : isKoi ? 0.52 : 0.41;
          const rz = isBowl ? 0.085 : isKoi ? 0.52 : 0.11;
          const ry = isBowl ? 0.032 : isKoi ? 0.01 : 0.085;
          const midY = isBowl ? 0.175 : isKoi ? 0.11 : 1.04;

          for (const fa of rec.fishAnchors) {
            const t = elapsed * fa.speed + fa.phase;
            const nx = Math.sin(t) * rx;
            const nz = isBowl || isKoi ? Math.cos(t) * rz : Math.sin(t * 2.0) * rz;
            const ny = midY + Math.sin(t * 1.4 + fa.phase) * ry;
            const dx = nx - fa.node.position.x;
            const dz = nz - fa.node.position.z;
            fa.node.position.set(nx, ny, nz);
            if (Math.hypot(dx, dz) > 0.0001) {
              fa.node.rotation.y = Math.atan2(dx, dz);
            }
            if (fa.tail) fa.tail.rotation.y = Math.sin(elapsed * 9.5 + fa.phase) * 0.42;
          }
          for (const ba of rec.bubbleAnchors) {
            const cyc = (elapsed * 0.45 + ba.offset) % 1;
            ba.node.position.y = 0.86 + cyc * 0.36;
            ba.node.position.x = ba.baseX + Math.sin(elapsed * 3.5 + ba.offset * 10) * 0.012;
          }
        } else if (sp === 'hamster') {
          const wheel = p.get('Wheel');
          const ham1 = p.get('Hamster_1');
          const ham2 = p.get('Hamster_2');
          const running = Math.sin(elapsed * 0.42) > -0.35;
          if (wheel && running) {
            wheel.rotation.z -= dt * 5.8;
          }
          if (ham1) {
            ham1.position.y = 0.765 + (running ? Math.abs(Math.sin(elapsed * 14)) * 0.014 : 0);
            ham1.rotation.y = Math.PI / 2;
          }
          if (ham2) {
            ham2.rotation.y = Math.sin(elapsed * 1.3) * 0.7;
            const h2Head = p.get('Hamster_2_Head');
            if (h2Head) h2Head.rotation.x = Math.sin(elapsed * 6.0) * 0.14;
          }
        } else if (sp === 'bird') {
          for (const idx of [1, 2]) {
            const b = p.get(`Bird_${idx}`);
            const bh = p.get(`Bird_${idx}_Head`);
            const wl = p.get(`Bird_${idx}_Wing_L`);
            const wr = p.get(`Bird_${idx}_Wing_R`);
            const bt = p.get(`Bird_${idx}_Tail`);
            const off = idx * 2.1;
            if (bh) {
              bh.rotation.y = Math.sin(elapsed * 1.4 + off) * 0.45;
              bh.rotation.z = Math.sin(elapsed * 2.1 + off) * 0.18;
            }
            if (bt) bt.rotation.x = Math.sin(elapsed * 2.4 + off) * 0.12;
            const flutter = rec.happyTimer > 0 || Math.sin(elapsed * 0.65 + off) > 0.82;
            const flap = flutter ? Math.abs(Math.sin(elapsed * 18 + off)) * 0.85 : 0.04;
            if (wl) wl.rotation.z = flap;
            if (wr) wr.rotation.z = -flap;
            if (b && rec.happyTimer > 0) {
              b.rotation.y = Math.sin(elapsed * 8) * 0.25;
            }
          }
        } else if (sp === 'turtle') {
          const t1Head = p.get('Turtle_1_Head');
          if (t1Head) t1Head.rotation.y = Math.sin(elapsed * 0.9) * 0.35;
          const t2 = p.get('Turtle_2');
          if (t2) {
            const a = elapsed * 0.55;
            const nx = -0.22 + Math.cos(a) * 0.14;
            const nz = Math.sin(a) * 0.12;
            const dx = nx - t2.position.x;
            const dz = nz - t2.position.z;
            t2.position.set(nx, 0.645 + Math.sin(elapsed * 2) * 0.006, nz);
            t2.rotation.y = Math.atan2(dx, dz);
          }
        }
        if (rec.happyTimer > 0) rec.happyTimer = Math.max(0, rec.happyTimer - dt);
        continue;
      }

      // === 2. AUTONOMOUS ROAMING PETS (Dogs, Cats, Turtles, Bunnies, Hamsters, Guinea Pigs) ===
      const isHappy = rec.happyTimer > 0;
      if (isHappy) rec.happyTimer = Math.max(0, rec.happyTimer - dt);

      const speedBySpecies = {
        dog: 0.62,
        cat: 0.48,
        bunny: 0.54,
        guinea_pig: 0.34,
        hamster: 0.32,
        turtle: 0.13,
        resident: 0.72
      };
      const moveSpeed = speedBySpecies[sp] || 0.4;
      let isMoving = false;

      if (rec.roamMode !== 'stay' && !isHappy) {
        rec.stateTimer -= dt;
        if (rec.state === 'idle' && rec.stateTimer <= 0) {
          rec.target = pickWaypoint(rec, lvl);
          rec.state = 'walk';
          rec.stateTimer = 4 + Math.random() * 6;
        } else if (rec.state === 'walk') {
          if (!rec.target || rec.stateTimer <= 0) {
            rec.state = 'idle';
            rec.stateTimer = 2 + Math.random() * 3.5;
          } else {
            const dx = rec.target.x - rec.x;
            const dz = rec.target.z - rec.z;
            const d = Math.hypot(dx, dz);
            if (d < 0.22) {
              rec.state = 'idle';
              rec.stateTimer = 2.2 + Math.random() * 4.0;
            } else {
              const targetYaw = Math.atan2(dx, dz);
              let diff = targetYaw - rec.yaw;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              rec.yaw += diff * Math.min(1, dt * 4.5);

              const step = moveSpeed * dt;
              const candX = rec.x + Math.sin(rec.yaw) * step;
              const candZ = rec.z + Math.cos(rec.yaw) * step;
              const rMm = sp === 'dog' ? 250 : 180;

              if (!hitsSolidWall(candX * 1000, candZ * 1000, lvl, rMm) && isInsideAnyRoom(candX * 1000, candZ * 1000, lvl)) {
                rec.x = candX;
                rec.z = candZ;
                isMoving = true;
              } else {
                // Reached a wall or room edge — smoothly pick a fresh reachable waypoint
                rec.target = pickWaypoint(rec, lvl);
              }
            }
          }
        }
      }

      // Species-specific stride, hop & limb/tail/head/ear animation
      let bounceY = 0;
      const gaitFreq = sp === 'dog' ? 8.5 : sp === 'cat' ? 6.8 : sp === 'bunny' ? 6.2 : sp === 'turtle' ? 3.5 : 10;
      const swingAmp = isMoving ? (sp === 'turtle' ? 0.26 : 0.45) : 0;

      if (isHappy) {
        bounceY = Math.abs(Math.sin(elapsed * 11)) * 0.14;
      } else if (isMoving && sp === 'bunny') {
        bounceY = Math.abs(Math.sin(elapsed * gaitFreq)) * 0.11;
      } else if (isMoving) {
        bounceY = Math.abs(Math.sin(elapsed * gaitFreq)) * 0.018;
      }

      rec.wrapper.position.set(rec.x, rec.elevM + rec.zOffM + bounceY, rec.z);
      rec.wrapper.rotation.y = rec.yaw;

      const legFL = p.get('Leg_FL') || p.get('Turtle_Leg_FL');
      const legFR = p.get('Leg_FR') || p.get('Turtle_Leg_FR');
      const legBL = p.get('Leg_BL') || p.get('Turtle_Leg_BL');
      const legBR = p.get('Leg_BR') || p.get('Turtle_Leg_BR');
      const s1 = Math.sin(elapsed * gaitFreq) * swingAmp;
      if (legFL) legFL.rotation.x = s1;
      if (legBR) legBR.rotation.x = s1;
      if (legFR) legFR.rotation.x = -s1;
      if (legBL) legBL.rotation.x = -s1;

      const tail = p.get('Tail') || p.get('Turtle_Tail');
      if (tail) {
        const wagFreq = isHappy ? 15 : sp === 'dog' ? 7.5 : 2.6;
        const wagAmp = isHappy ? 0.65 : sp === 'dog' ? 0.42 : 0.28;
        tail.rotation.y = Math.sin(elapsed * wagFreq + rec.phase) * wagAmp;
      }

      const head = p.get('Head') || p.get('Turtle_Head') || p.get('Hamster_Head');
      if (head) {
        head.rotation.y = isMoving ? Math.sin(elapsed * 2.5) * 0.1 : Math.sin(elapsed * 1.1 + rec.phase) * 0.34;
        head.rotation.z = isHappy ? Math.sin(elapsed * 7) * 0.22 : Math.sin(elapsed * 0.8 + rec.phase) * 0.08;
      }

      const earL = p.get('Ear_L');
      const earR = p.get('Ear_R');
      if (sp === 'bunny' && earL && earR) {
        const w = Math.sin(elapsed * 5 + rec.phase) * 0.12;
        earL.rotation.x = w;
        earR.rotation.x = -w * 0.7;
      }

      if (sp === 'resident') {
        const armL = p.get('Arm_L');
        const armR = p.get('Arm_R');
        const legL = p.get('Leg_L');
        const legR = p.get('Leg_R');
        const sRes = isMoving ? Math.sin(elapsed * 6.2) * 0.38 : Math.sin(elapsed * 1.4) * 0.03;
        if (legL) legL.rotation.x = sRes;
        if (legR) legR.rotation.x = -sRes;
        if (armL) armL.rotation.x = -sRes * 0.7;
        if (armR) armR.rotation.x = isHappy ? -1.8 + Math.sin(elapsed * 9) * 0.35 : sRes * 0.7;
      }
    }
  }

  return {
    syncWithProject,
    update,
    triggerHappy,
    setPaused(val) {
      petsPaused = Boolean(val);
    },
    isPaused() {
      return petsPaused;
    },
    getLivePositions() {
      const out = new Map();
      for (const [id, rec] of instances.entries()) {
        out.set(id, { xMm: Math.round(rec.x * 1000), yMm: Math.round(rec.z * 1000), yaw: rec.yaw });
      }
      return out;
    },
    destroy() {
      for (const rec of instances.values()) disposeRecord(rec);
      instances.clear();
      parentGroup.remove(container);
    }
  };
}
