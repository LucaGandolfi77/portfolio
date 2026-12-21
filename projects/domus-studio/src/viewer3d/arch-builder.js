/**
 * Domus Studio — 3D Cozy Architectural Mesh Builder.
 * Supports dual-face walls with custom color tinting, real opening cutouts,
 * customizable baseboards, warm walnut top caps, and smooth auto-cutaway.
 */

import * as THREE from '../../../../games/_vendor/three.module.js';
import { buildNodeMap, dist, wallEndpoints } from '../core/geometry.js';
import { getRoomPolygon } from '../core/rooms.js';
import { createGlassMaterial, getThreeMaterial } from './materials.js';

const BASEBOARD_H = 0.095;
const BASEBOARD_D = 0.016;

export function buildArchitectureGroup(project, activeLevelIndex, { showAllLevels = true } = {}) {
  const root = new THREE.Group();
  root.name = 'architecture_root';
  const cutawayWalls = [];

  const baseboardMatId = project.meta?.baseboardMaterial || 'wood_honey';
  const bbMat = getThreeMaterial(baseboardMatId);

  const levelsToRender = showAllLevels
    ? project.levels.slice(0, activeLevelIndex + 1)
    : [project.levels[activeLevelIndex]];

  for (let li = 0; li < levelsToRender.length; li++) {
    const level = levelsToRender[li];
    if (!level) continue;
    const isTopActive = li === levelsToRender.length - 1;
    const elevY = (level.elevationMm || 0) / 1000;
    const nodeMap = buildNodeMap(level);

    const levelGroup = new THREE.Group();
    levelGroup.position.y = elevY;

    // 1. Rooms -> Floor slabs
    for (const room of level.rooms || []) {
      const poly = getRoomPolygon(room, nodeMap);
      if (poly.length < 3) continue;

      const shape = new THREE.Shape();
      poly.forEach((p, idx) => {
        const sx = p.x / 1000;
        const sy = -p.y / 1000;
        if (idx === 0) shape.moveTo(sx, sy);
        else shape.lineTo(sx, sy);
      });
      shape.closePath();

      const floorGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false });
      floorGeo.rotateX(-Math.PI / 2);
      const floorMat = getThreeMaterial(room.floorMaterial || 'parquet_honey', {
        worldMetricUV: true,
        customHex: room.floorColor || null
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.position.y = -0.048;
      floorMesh.receiveShadow = true;
      floorMesh.userData = { selectType: 'room', roomId: room.id, levelId: level.id };
      levelGroup.add(floorMesh);

      if (!isTopActive) {
        const ceilGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: false });
        ceilGeo.rotateX(-Math.PI / 2);
        const ceilMesh = new THREE.Mesh(
          ceilGeo,
          getThreeMaterial(room.ceilingMaterial || 'plaster_cream', { worldMetricUV: true })
        );
        ceilMesh.position.y = (level.defaultCeilingMm || 2700) / 1000;
        ceilMesh.receiveShadow = true;
        ceilMesh.castShadow = true;
        levelGroup.add(ceilMesh);
      } else if (project.meta?.exposedBeams) {
        // Exposed warm timber ceiling beams (only on interior non-balcony rooms)
        if (room.category !== 'balcony' && room.category !== 'garden') {
          const b = room.boundsMm;
          const beamMat = getThreeMaterial('wood_walnut');
          const spanXM = (b.maxX - b.minX) / 1000;
          const spanZM = (b.maxY - b.minY) / 1000;
          const beamY = (level.defaultCeilingMm || 2700) / 1000 - 0.14;
          const count = Math.max(2, Math.floor(spanZM / 1.4));
          for (let bi = 1; bi < count; bi++) {
            const bz = (b.minY / 1000) + (spanZM * bi) / count;
            const beam = new THREE.Mesh(new THREE.BoxGeometry(spanXM - 0.12, 0.14, 0.13), beamMat);
            beam.position.set((b.minX + b.maxX) / 2000, beamY, bz);
            beam.castShadow = true;
            levelGroup.add(beam);
          }
        }
      }
    }

    let avgX = 0, avgZ = 0, nCount = 0;
    for (const n of level.nodes || []) {
      avgX += n.x / 1000;
      avgZ += n.y / 1000;
      nCount++;
    }
    if (nCount > 0) {
      avgX /= nCount;
      avgZ /= nCount;
    }

    const wallRoomCount = new Map();
    for (const r of level.rooms || []) {
      for (const wid of r.wallIds || []) {
        wallRoomCount.set(wid, (wallRoomCount.get(wid) || 0) + 1);
      }
    }

    // 2. Walls with real opening cutouts & independent faces + custom hex tint
    const topCapMat = new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.8 });

    for (const wall of level.walls || []) {
      const ep = wallEndpoints(wall, nodeMap);
      if (!ep) continue;
      const lenM = dist(ep.a, ep.b) / 1000;
      if (lenM < 0.05) continue;

      const hM = (wall.heightMm || level.defaultCeilingMm || 2700) / 1000;
      const thM = (wall.thicknessMm || 180) / 1000;
      const ang = Math.atan2(ep.b.y - ep.a.y, ep.b.x - ep.a.x);

      const wallGroup = new THREE.Group();
      wallGroup.position.set(ep.a.x / 1000, 0, ep.a.y / 1000);
      wallGroup.rotation.y = -ang;

      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(lenM, 0);
      shape.lineTo(lenM, hM);
      shape.lineTo(0, hM);
      shape.closePath();

      const validOpenings = [];
      for (const op of wall.openings || []) {
        const ox = Math.max(0.02, op.offsetMm / 1000);
        const ow = Math.min(lenM - ox - 0.02, op.widthMm / 1000);
        const oy = Math.max(0, (op.sillHeightMm || 0) / 1000);
        const oh = Math.min(hM - oy - 0.04, op.heightMm / 1000);
        if (ow < 0.25 || oh < 0.25) continue;

        const hole = new THREE.Path();
        const bot = oy === 0 ? 0.002 : oy;
        hole.moveTo(ox, bot);
        hole.lineTo(ox + ow, bot);
        hole.lineTo(ox + ow, oy + oh);
        hole.lineTo(ox, oy + oh);
        hole.closePath();
        shape.holes.push(hole);
        validOpenings.push({ op, ox, ow, oy, oh });
      }

      const halfGeoLeft = new THREE.ExtrudeGeometry(shape, { depth: thM / 2, bevelEnabled: false });
      const leftMesh = new THREE.Mesh(
        halfGeoLeft,
        getThreeMaterial(wall.materialLeft || 'plaster_cream', {
          worldMetricUV: true,
          customHex: wall.colorLeft || null
        })
      );
      leftMesh.castShadow = true;
      leftMesh.receiveShadow = true;
      leftMesh.userData = { selectType: 'wall', wallId: wall.id, levelId: level.id };
      wallGroup.add(leftMesh);

      const halfGeoRight = new THREE.ExtrudeGeometry(shape, { depth: thM / 2, bevelEnabled: false });
      halfGeoRight.translate(0, 0, -thM / 2);
      const rightMesh = new THREE.Mesh(
        halfGeoRight,
        getThreeMaterial(wall.materialRight || 'plaster_warm_white', {
          worldMetricUV: true,
          customHex: wall.colorRight || null
        })
      );
      rightMesh.castShadow = true;
      rightMesh.receiveShadow = true;
      rightMesh.userData = { selectType: 'wall', wallId: wall.id, levelId: level.id };
      wallGroup.add(rightMesh);

      // Warm walnut architectural top cap
      const topCap = new THREE.Mesh(
        new THREE.BoxGeometry(lenM + thM * 0.5, 0.016, thM + 0.008),
        topCapMat
      );
      topCap.position.set(lenM / 2, hM + 0.005, 0);
      wallGroup.add(topCap);

      // Baseboards along solid segments
      const floorGaps = validOpenings.filter((v) => v.oy < 0.1).sort((a, b) => a.ox - b.ox);
      let cursor = 0;
      const addBaseboardSeg = (s, e) => {
        const wSeg = e - s;
        if (wSeg < 0.1) return;
        const geo = new THREE.BoxGeometry(wSeg, BASEBOARD_H, BASEBOARD_D);
        const bbL = new THREE.Mesh(geo, bbMat);
        bbL.position.set(s + wSeg / 2, BASEBOARD_H / 2, thM / 2 + BASEBOARD_D / 2);
        const bbR = new THREE.Mesh(geo, bbMat);
        bbR.position.set(s + wSeg / 2, BASEBOARD_H / 2, -(thM / 2 + BASEBOARD_D / 2));
        wallGroup.add(bbL, bbR);
      };
      for (const fg of floorGaps) {
        addBaseboardSeg(cursor, fg.ox);
        cursor = Math.max(cursor, fg.ox + fg.ow);
      }
      addBaseboardSeg(cursor, lenM);

      const openingGroup = new THREE.Group();
      for (const v of validOpenings) {
        buildOpening3D(openingGroup, v, thM, wall.id);
      }
      wallGroup.add(openingGroup);

      if (isTopActive && hM > 1.3) {
        const midX = (ep.a.x + ep.b.x) / 2000;
        const midZ = (ep.a.y + ep.b.y) / 2000;
        let nx = -(ep.b.y - ep.a.y) / (lenM * 1000);
        let nz = (ep.b.x - ep.a.x) / (lenM * 1000);
        if ((midX - avgX) * nx + (midZ - avgZ) * nz < 0) {
          nx = -nx;
          nz = -nz;
        }
        const isExterior = (wallRoomCount.get(wall.id) || 0) <= 1;
        cutawayWalls.push({
          group: wallGroup,
          openingGroup,
          heightM: hM,
          isExterior,
          normal: new THREE.Vector3(nx, 0, nz),
          mid: new THREE.Vector3(midX, elevY + hM * 0.5, midZ)
        });
      }

      levelGroup.add(wallGroup);
    }

    root.add(levelGroup);
  }

  // Optional auto-generated Roof with skylights on top of the active house footprint
  const roofStyle = project.meta?.roofStyle || 'none';
  if (roofStyle !== 'none') {
    const topLvl = levelsToRender[levelsToRender.length - 1];
    if (topLvl && topLvl.nodes?.length) {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const n of topLvl.nodes) {
        const x = n.x / 1000;
        const z = n.y / 1000;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      const elevY = (topLvl.elevationMm || 0) / 1000;
      const roofY = elevY + (topLvl.defaultCeilingMm || 2700) / 1000 + 0.04;
      const wM = maxX - minX + 0.7;
      const dM = maxZ - minZ + 0.7;
      const cx = (minX + maxX) / 2;
      const cz = (minZ + maxZ) / 2;

      const roofGroup = new THREE.Group();
      roofGroup.name = 'roof_group';
      if (roofStyle === 'flat_skylight') {
        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(wM, 0.16, dM),
          getThreeMaterial('concrete_wall')
        );
        slab.position.set(cx, roofY + 0.08, cz);
        slab.castShadow = true;
        slab.receiveShadow = true;
        const skyGlass = new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(2.6, wM * 0.4), 0.22, Math.min(2.0, dM * 0.36)),
          createGlassMaterial()
        );
        skyGlass.position.set(cx, roofY + 0.09, cz);
        roofGroup.add(slab, skyGlass);
      } else {
        const isChalet = roofStyle === 'chalet';
        const mat = getThreeMaterial(isChalet ? 'wood_rustic_floor' : 'cotto_toscano', { worldMetricUV: true });
        const rise = isChalet ? 2.45 : 1.75;
        const slopeLen = Math.hypot(dM / 2 + 0.25, rise);
        const slopeAng = Math.atan2(rise, dM / 2 + 0.25);

        const panelF = new THREE.Mesh(new THREE.BoxGeometry(wM + 0.3, 0.14, slopeLen), mat);
        panelF.position.set(cx, roofY + rise / 2, cz + dM / 4 + 0.06);
        panelF.rotation.x = slopeAng;
        panelF.castShadow = true;
        panelF.receiveShadow = true;

        const panelB = new THREE.Mesh(new THREE.BoxGeometry(wM + 0.3, 0.14, slopeLen), mat);
        panelB.position.set(cx, roofY + rise / 2, cz - dM / 4 - 0.06);
        panelB.rotation.x = -slopeAng;
        panelB.castShadow = true;
        panelB.receiveShadow = true;

        const ridge = new THREE.Mesh(
          new THREE.BoxGeometry(wM + 0.35, 0.22, 0.24),
          getThreeMaterial('wood_walnut')
        );
        ridge.position.set(cx, roofY + rise, cz);
        roofGroup.add(panelF, panelB, ridge);

        // Skylight dormer window accent
        const skyFrame = new THREE.Mesh(
          new THREE.BoxGeometry(1.3, 0.18, 1.0),
          getThreeMaterial('metal_anthracite')
        );
        skyFrame.position.set(cx - wM * 0.18, roofY + rise * 0.56, cz + dM * 0.22);
        skyFrame.rotation.x = slopeAng;
        const skyPane = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.2, 0.86), createGlassMaterial());
        skyPane.position.copy(skyFrame.position);
        skyPane.rotation.x = slopeAng;
        roofGroup.add(skyFrame, skyPane);
      }
      root.add(roofGroup);
    }
  }

  return { root, cutawayWalls };
}

function buildOpening3D(parent, { op, ox, ow, oy, oh }, thM, wallId) {
  const frameMat = getThreeMaterial(op.frameMaterial || 'wood_honey', {
    customHex: op.frameColor || null
  });
  const handleMat = getThreeMaterial('metal_brass');
  const frameT = 0.048;
  const frameDepth = thM + 0.024;

  const g = new THREE.Group();
  g.userData = { selectType: 'opening', openingId: op.id, wallId };

  const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(frameT, oh, frameDepth), frameMat);
  leftJamb.position.set(ox + frameT / 2, oy + oh / 2, 0);
  const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(frameT, oh, frameDepth), frameMat);
  rightJamb.position.set(ox + ow - frameT / 2, oy + oh / 2, 0);
  const topJamb = new THREE.Mesh(new THREE.BoxGeometry(ow, frameT, frameDepth), frameMat);
  topJamb.position.set(ox + ow / 2, oy + oh - frameT / 2, 0);
  g.add(leftJamb, rightJamb, topJamb);

  if (op.type === 'arch') {
    parent.add(g);
    return;
  }

  if (op.type === 'door_hinged') {
    const leafW = Math.max(0.2, ow - frameT * 2);
    const leafH = Math.max(0.4, oh - frameT);
    const dir = op.swing?.startsWith('outward') ? -1 : 1;
    const hingeRight = op.swing?.endsWith('right');

    const pivot = new THREE.Group();
    pivot.position.set(hingeRight ? ox + ow - frameT : ox + frameT, oy, dir * (thM * 0.35));
    const openAngle = op.isOpen === false ? 0 : 1.15; // interactive open / closed toggle!
    pivot.rotation.y = (hingeRight ? 1 : -1) * dir * openAngle;

    const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.044), frameMat);
    leaf.position.set(hingeRight ? -leafW / 2 : leafW / 2, leafH / 2, 0);
    leaf.castShadow = true;
    leaf.userData = { selectType: 'opening', openingId: op.id, wallId };
    pivot.add(leaf);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.095), handleMat);
    handle.position.set(hingeRight ? -leafW + 0.09 : leafW - 0.09, 1.0, 0);
    pivot.add(handle);

    g.add(pivot);
  } else if (op.type === 'door_double') {
    const leafW = Math.max(0.2, (ow - frameT * 2) / 2 - 0.005);
    const leafH = Math.max(0.4, oh - frameT);
    const dir = op.swing?.startsWith('outward') ? -1 : 1;

    for (const side of ['left', 'right']) {
      const pivot = new THREE.Group();
      pivot.position.set(side === 'left' ? ox + frameT : ox + ow - frameT, oy, dir * (thM * 0.35));
      pivot.rotation.y = (side === 'left' ? -1 : 1) * dir * 0.38;
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.044), frameMat);
      leaf.position.set(side === 'left' ? leafW / 2 : -leafW / 2, leafH / 2, 0);
      leaf.castShadow = true;
      pivot.add(leaf);
      g.add(pivot);
    }
  } else if (op.type === 'door_sliding') {
    const leafW = ow * 0.56;
    const leafH = oh - frameT;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.04), frameMat);
    leaf.position.set(ox + frameT + leafW / 2, oy + leafH / 2, 0);
    const track = new THREE.Mesh(new THREE.BoxGeometry(ow, 0.035, 0.06), getThreeMaterial('metal_anthracite'));
    track.position.set(ox + ow / 2, oy + oh - 0.02, 0);
    g.add(leaf, track);
  } else {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(ow + 0.08, 0.048, frameDepth + 0.06), frameMat);
    sill.position.set(ox + ow / 2, oy + 0.02, 0);
    g.add(sill);

    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(ow - frameT * 2, oh - frameT * 2),
      createGlassMaterial()
    );
    glass.position.set(ox + ow / 2, oy + oh / 2, 0);
    g.add(glass);

    if (op.type === 'window_double' || op.type === 'french_window') {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.035, oh - frameT, 0.055), frameMat);
      mullion.position.set(ox + ow / 2, oy + oh / 2, 0);
      g.add(mullion);
    }
  }

  parent.add(g);
}
