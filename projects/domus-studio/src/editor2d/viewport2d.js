/**
 * Domus Studio — High-DPI Interactive 2D Architectural Floorplan Editor.
 * Features: pan/zoom, pinch-zoom, metric grid, magnetic/angle snapping,
 * wall/room/opening/furniture tools, touch magnifying loupe, CAD symbols,
 * live dimension quotes, ghosting of floor below, and blueprint tracing.
 */

import { getCatalogItem, getMaterial } from '../core/catalog.js';
import {
  buildNodeMap,
  dist,
  itemFootprintPolygon,
  pointInPolygon,
  pointToSegmentProjection,
  snapItemToWall,
  snapPoint,
  wallEndpoints,
  wallLength
} from '../core/geometry.js';
import { getRoomPolygon } from '../core/rooms.js';
import { analyzeErgonomics } from '../core/ergonomics.js';

export function createViewport2D(canvas, store, callbacks = {}) {
  const ctx = canvas.getContext('2d');

  // Camera state: screenX = panX + worldX * scale
  const cam = {
    panX: 120,
    panY: 120,
    scale: 0.065, // px per mm (65 px per meter)
    minScale: 0.015,
    maxScale: 0.35
  };

  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let width = 800;
  let height = 600;
  let rafPending = false;

  // Blueprint loaded HTMLImageElement cache
  const blueprintImages = new Map();

  // Interaction state
  const pointer = {
    activePointers: new Map(),
    pinchStartDist: 0,
    pinchStartScale: 0,
    pinchWorldMid: null,
    isDown: false,
    pointerType: 'mouse',
    screenX: 0,
    screenY: 0,
    worldX: 0,
    worldY: 0,
    snapped: null,
    dragMode: null, // 'pan'|'item'|'rotate'|'node'|'opening'|'wall'|'room'|'measure'|'calibrate'
    dragTarget: null,
    dragOffset: { x: 0, y: 0 },
    dragStartWorld: null,
    wallAnchor: null, // for chained wall drawing
    measureEnd: null,
    calibrateStart: null,
    placeRotationDeg: 0,
    spacePressed: false,
    hoveredWall: null
  };

  function worldToScreen(wx, wy) {
    return { x: cam.panX + wx * cam.scale, y: cam.panY + wy * cam.scale };
  }

  function screenToWorld(sx, sy) {
    return { x: (sx - cam.panX) / cam.scale, y: (sy - cam.panY) / cam.scale };
  }

  function requestRender() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      render();
    });
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    requestRender();
  }

  function fitToContent() {
    const { level } = store.getState();
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const n of level.nodes || []) {
      if (n.x < minX) minX = n.x;
      if (n.x > maxX) maxX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.y > maxY) maxY = n.y;
    }
    if (!Number.isFinite(minX)) {
      minX = -500; maxX = 10000; minY = -500; maxY = 7000;
    }
    const padMm = 1400;
    const topSafe = 58;
    const bottomSafe = 74;
    const usableW = Math.max(120, width - 32);
    const usableH = Math.max(120, height - topSafe - bottomSafe);
    const spanX = Math.max(2500, maxX - minX + padMm * 2);
    const spanY = Math.max(2500, maxY - minY + padMm * 2);
    const scaleX = usableW / spanX;
    const scaleY = usableH / spanY;
    cam.scale = Math.max(cam.minScale, Math.min(cam.maxScale, Math.min(scaleX, scaleY)));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    cam.panX = width / 2 - cx * cam.scale;
    cam.panY = topSafe + usableH / 2 - cy * cam.scale;
    requestRender();
  }

  function focusWorldPoint(wx, wy, targetScale = null) {
    if (targetScale) cam.scale = Math.max(cam.minScale, Math.min(cam.maxScale, targetScale));
    cam.panX = width / 2 - wx * cam.scale;
    cam.panY = height / 2 - wy * cam.scale;
    requestRender();
  }

  function setBlueprintImage(assetId, dataUrl) {
    if (!assetId || !dataUrl) return;
    const img = new Image();
    img.onload = () => {
      blueprintImages.set(assetId, img);
      requestRender();
    };
    img.src = dataUrl;
  }

  function getThemeColors() {
    const isLight = document.documentElement.dataset.theme === 'light';
    return isLight
      ? {
          bg: '#faf4ea',
          gridMinor: 'rgba(110, 78, 52, 0.06)',
          gridMajor: 'rgba(110, 78, 52, 0.14)',
          wallFill: '#4d3a2c',
          wallStroke: '#2a1d14',
          wallSelected: '#c8773c',
          nodeFill: '#fffaf2',
          nodeStroke: '#c8773c',
          dimText: '#5e4532',
          dimLine: 'rgba(110, 76, 48, 0.42)',
          roomText: '#2c1e14',
          roomSub: 'rgba(60, 40, 26, 0.72)',
          ghostWall: 'rgba(120, 86, 56, 0.2)',
          accent: '#c8773c',
          accentSoft: 'rgba(200, 119, 60, 0.2)',
          warn: '#d98600',
          err: '#d94848',
          itemStroke: '#38261a'
        }
      : {
          bg: '#17120e',
          gridMinor: 'rgba(232, 184, 130, 0.055)',
          gridMajor: 'rgba(232, 184, 130, 0.12)',
          wallFill: '#e8dccb',
          wallStroke: '#1a120d',
          wallSelected: '#f0b265',
          nodeFill: '#241a13',
          nodeStroke: '#f0b265',
          dimText: '#decab4',
          dimLine: 'rgba(232, 184, 130, 0.36)',
          roomText: '#fbf3e8',
          roomSub: 'rgba(245, 228, 206, 0.78)',
          ghostWall: 'rgba(232, 184, 130, 0.18)',
          accent: '#f0b265',
          accentSoft: 'rgba(240, 178, 101, 0.24)',
          warn: '#ffb648',
          err: '#ff7070',
          itemStroke: '#241810'
        };
  }

  // --- Hit Testing ---
  function hitTestRotateHandle(wx, wy, level, selection) {
    if (selection?.type !== 'item') return false;
    const item = level.items.find((i) => i.id === selection.id);
    if (!item || item.locked) return false;
    const rad = ((item.rotationDeg || 0) * Math.PI) / 180;
    const distMm = item.dimensionsMm.d / 2 + 260 / (cam.scale * 15);
    const hx = item.xMm + Math.sin(rad) * distMm;
    const hy = item.yMm - Math.cos(rad) * distMm;
    const hs = worldToScreen(hx, hy);
    const ps = worldToScreen(wx, wy);
    return Math.hypot(hs.x - ps.x, hs.y - ps.y) <= 18;
  }

  function hitTestNode(wx, wy, level) {
    const tolMm = Math.max(140, 16 / cam.scale);
    for (const n of level.nodes) {
      if (Math.hypot(n.x - wx, n.y - wy) <= tolMm) return n;
    }
    return null;
  }

  function hitTestItem(wx, wy, level) {
    // Reverse order so top-most (non-rug first) wins
    const ordered = [...level.items].sort((a, b) => {
      const da = getCatalogItem(a.catalogId)?.isRug ? 0 : 1;
      const db = getCatalogItem(b.catalogId)?.isRug ? 0 : 1;
      return db - da;
    });
    for (const item of ordered) {
      const poly = itemFootprintPolygon(item, -Math.max(40, 6 / cam.scale));
      if (pointInPolygon(wx, wy, poly)) return item;
    }
    return null;
  }

  function hitTestWallAndOpening(wx, wy, level) {
    const nm = buildNodeMap(level);
    let bestWall = null;
    let bestDist = Math.max(180, 14 / cam.scale);
    let bestProj = null;

    for (const w of level.walls) {
      const ep = wallEndpoints(w, nm);
      if (!ep) continue;
      const proj = pointToSegmentProjection(wx, wy, ep.a.x, ep.a.y, ep.b.x, ep.b.y);
      const hitTol = Math.max(w.thicknessMm / 2 + 80, 14 / cam.scale);
      if (proj.dist < hitTol && proj.dist < bestDist) {
        bestDist = proj.dist;
        bestWall = w;
        bestProj = proj;
      }
    }
    if (!bestWall) return null;

    const len = wallLength(bestWall, nm);
    const distAlong = bestProj.t * len;
    for (const op of bestWall.openings || []) {
      if (distAlong >= op.offsetMm - 60 && distAlong <= op.offsetMm + op.widthMm + 60) {
        return { type: 'opening', wall: bestWall, opening: op, distAlong };
      }
    }
    return { type: 'wall', wall: bestWall, distAlong };
  }

  function hitTestRoom(wx, wy, level) {
    const nm = buildNodeMap(level);
    for (const r of level.rooms || []) {
      const poly = getRoomPolygon(r, nm);
      if (poly.length >= 3 && pointInPolygon(wx, wy, poly)) return r;
    }
    return null;
  }

  // --- Drawing Helpers ---
  function drawGrid(theme) {
    const minorStep = cam.scale > 0.04 ? 200 : 500;
    const majorStep = 1000;
    const topLeft = screenToWorld(0, 0);
    const botRight = screenToWorld(width, height);

    const drawLines = (step, color, lw) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.beginPath();
      const startX = Math.floor(topLeft.x / step) * step;
      for (let x = startX; x <= botRight.x; x += step) {
        const sx = Math.round(cam.panX + x * cam.scale) + 0.5;
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, height);
      }
      const startY = Math.floor(topLeft.y / step) * step;
      for (let y = startY; y <= botRight.y; y += step) {
        const sy = Math.round(cam.panY + y * cam.scale) + 0.5;
        ctx.moveTo(0, sy);
        ctx.lineTo(width, sy);
      }
      ctx.stroke();
    };

    drawLines(minorStep, theme.gridMinor, 1);
    drawLines(majorStep, theme.gridMajor, 1);
  }

  function drawBlueprint(level) {
    const bp = level.blueprint;
    if (!bp || !bp.assetId) return;
    const img = blueprintImages.get(bp.assetId);
    if (!img) return;
    const mmW = img.naturalWidth * (bp.mmPerPx || 15);
    const mmH = img.naturalHeight * (bp.mmPerPx || 15);
    const pos = worldToScreen(bp.offsetMm?.[0] || 0, bp.offsetMm?.[1] || 0);

    ctx.save();
    ctx.globalAlpha = bp.opacity ?? 0.45;
    ctx.translate(pos.x, pos.y);
    ctx.rotate(((bp.rotationDeg || 0) * Math.PI) / 180);
    ctx.drawImage(img, 0, 0, mmW * cam.scale, mmH * cam.scale);
    ctx.restore();
  }

  function drawRooms(level, nodeMap, selection, theme) {
    for (const room of level.rooms || []) {
      const poly = getRoomPolygon(room, nodeMap);
      if (poly.length < 3) continue;
      const mat = getMaterial(room.floorMaterial);
      const isSelected = selection?.type === 'room' && selection.id === room.id;

      ctx.save();
      ctx.beginPath();
      poly.forEach((p, idx) => {
        const sp = worldToScreen(p.x, p.y);
        if (idx === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      });
      ctx.closePath();

      ctx.fillStyle = room.floorColor || mat.color;
      ctx.globalAlpha = document.documentElement.dataset.theme === 'light' ? 0.44 : 0.24;
      ctx.fill();

      if (isSelected) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = theme.accentSoft;
        ctx.fill();
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawRoomLabels(level, theme) {
    for (const room of level.rooms || []) {
      if (!room.centroidMm) continue;
      const sp = worldToScreen(room.centroidMm.x, room.centroidMm.y);
      const name = room.name || 'Stanza';
      const sqm = `${room.areaSqm.toFixed(1)} m²`;

      ctx.save();
      ctx.font = '600 12px Inter, system-ui, sans-serif';
      const w1 = ctx.measureText(name).width;
      ctx.font = '700 11px ui-monospace, monospace';
      const w2 = ctx.measureText(sqm).width;
      const boxW = Math.max(w1, w2) + 18;
      const boxH = 34;

      ctx.fillStyle =
        document.documentElement.dataset.theme === 'light'
          ? 'rgba(255,255,255,0.82)'
          : 'rgba(11,18,16,0.78)';
      ctx.strokeStyle = theme.dimLine;
      ctx.lineWidth = 1;
      roundRect(ctx, sp.x - boxW / 2, sp.y - boxH / 2, boxW, boxH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = theme.roomText;
      ctx.font = '600 11.5px Inter, system-ui, sans-serif';
      ctx.fillText(name, sp.x, sp.y - 6);
      ctx.fillStyle = theme.accent;
      ctx.font = '700 10.5px ui-monospace, monospace';
      ctx.fillText(sqm, sp.x, sp.y + 8);
      ctx.restore();
    }
  }

  function drawWalls(level, nodeMap, selection, theme, isGhost = false) {
    for (const w of level.walls || []) {
      const ep = wallEndpoints(w, nodeMap);
      if (!ep) continue;
      const len = dist(ep.a, ep.b);
      if (len < 10) continue;

      const isSelected = !isGhost && selection?.type === 'wall' && selection.id === w.id;
      const isHovered = !isGhost && pointer.hoveredWall === w.id;
      const sa = worldToScreen(ep.a.x, ep.a.y);
      const sb = worldToScreen(ep.b.x, ep.b.y);
      const ang = Math.atan2(sb.y - sa.y, sb.x - sa.x);
      const lenPx = Math.hypot(sb.x - sa.x, sb.y - sa.y);
      const thickPx = Math.max(4, w.thicknessMm * cam.scale);

      ctx.save();
      ctx.translate(sa.x, sa.y);
      ctx.rotate(ang);

      if (isGhost) {
        ctx.fillStyle = theme.ghostWall;
        ctx.fillRect(0, -thickPx / 2, lenPx, thickPx);
        ctx.restore();
        continue;
      }

      // Draw solid wall segments broken around openings
      const ops = [...(w.openings || [])].sort((a, b) => a.offsetMm - b.offsetMm);
      let cursorPx = 0;
      const segments = [];
      for (const op of ops) {
        const sPx = op.offsetMm * cam.scale;
        const ePx = (op.offsetMm + op.widthMm) * cam.scale;
        if (sPx > cursorPx) segments.push([cursorPx, sPx]);
        cursorPx = Math.max(cursorPx, ePx);
      }
      if (cursorPx < lenPx) segments.push([cursorPx, lenPx]);

      ctx.fillStyle = isSelected ? theme.wallSelected : isHovered ? theme.accent : theme.wallFill;
      ctx.strokeStyle = theme.wallStroke;
      ctx.lineWidth = 1.2;

      for (const [s, e] of segments) {
        ctx.fillRect(s, -thickPx / 2, e - s, thickPx);
        ctx.strokeRect(s, -thickPx / 2, e - s, thickPx);
      }

      // Draw openings CAD symbols
      for (const op of ops) {
        const opSelected = selection?.type === 'opening' && selection.id === op.id;
        drawOpeningSymbol(ctx, op, thickPx, cam.scale, opSelected, theme);
      }

      // Live wall length dimension label
      if (store.getState().ui.showDimensions && lenPx > 46) {
        const label = `${(len / 1000).toFixed(2)} m`;
        ctx.save();
        // Keep text upright
        const flip = Math.abs(ang) > Math.PI / 2;
        ctx.translate(lenPx / 2, -(thickPx / 2 + 12));
        if (flip) ctx.rotate(Math.PI);
        ctx.font = '600 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isSelected ? theme.accent : theme.dimText;
        ctx.fillText(label, 0, 0);
        ctx.restore();
      }

      ctx.restore();
    }

    // Draw corner wall joints cleanly & editable node dots when wall/select tool is active
    if (!isGhost) {
      const ui = store.getState().ui;
      for (const n of level.nodes || []) {
        const sp = worldToScreen(n.x, n.y);
        const isSel = selection?.type === 'node' && selection.id === n.id;
        if (ui.tool === 'wall' || ui.tool === 'select' || isSel) {
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, isSel ? 6 : 4, 0, Math.PI * 2);
          ctx.fillStyle = isSel ? theme.accent : theme.nodeFill;
          ctx.fill();
          ctx.strokeStyle = theme.nodeStroke;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    }
  }

  function drawOpeningSymbol(c, op, thickPx, scale, isSelected, theme) {
    const x = op.offsetMm * scale;
    const w = op.widthMm * scale;
    const stroke = isSelected ? theme.accent : theme.dimText;
    const dir = op.swing && op.swing.startsWith('outward') ? -1 : 1;
    const hingeRight = op.swing && op.swing.endsWith('right');

    c.save();
    c.strokeStyle = stroke;
    c.lineWidth = isSelected ? 2.2 : 1.5;

    if (op.type === 'door_hinged') {
      const hingeX = hingeRight ? x + w : x;
      const leafX = hingeRight ? hingeX : hingeX;
      // Door leaf open at 90°
      c.beginPath();
      c.moveTo(hingeX, (dir * thickPx) / 2);
      c.lineTo(leafX, (dir * thickPx) / 2 + dir * w);
      c.stroke();
      // 90° quarter arc
      c.setLineDash([3, 3]);
      c.beginPath();
      if (!hingeRight && dir === 1) c.arc(hingeX, thickPx / 2, w, 0, Math.PI / 2, false);
      else if (!hingeRight && dir === -1) c.arc(hingeX, -thickPx / 2, w, -Math.PI / 2, 0, false);
      else if (hingeRight && dir === 1) c.arc(hingeX, thickPx / 2, w, Math.PI / 2, Math.PI, false);
      else c.arc(hingeX, -thickPx / 2, w, Math.PI, Math.PI * 1.5, false);
      c.stroke();
    } else if (op.type === 'door_double') {
      const half = w / 2;
      c.beginPath();
      c.moveTo(x, (dir * thickPx) / 2);
      c.lineTo(x, (dir * thickPx) / 2 + dir * half);
      c.moveTo(x + w, (dir * thickPx) / 2);
      c.lineTo(x + w, (dir * thickPx) / 2 + dir * half);
      c.stroke();
      c.setLineDash([3, 3]);
      c.beginPath();
      if (dir === 1) {
        c.arc(x, thickPx / 2, half, 0, Math.PI / 2);
        c.moveTo(x + half, thickPx / 2);
        c.arc(x + w, thickPx / 2, half, Math.PI / 2, Math.PI);
      } else {
        c.arc(x, -thickPx / 2, half, -Math.PI / 2, 0);
        c.moveTo(x + half, -thickPx / 2);
        c.arc(x + w, -thickPx / 2, half, Math.PI, Math.PI * 1.5);
      }
      c.stroke();
    } else if (op.type === 'door_sliding') {
      c.fillStyle = theme.accentSoft;
      c.fillRect(x, -thickPx * 0.25, w * 0.55, thickPx * 0.5);
      c.strokeRect(x, -thickPx * 0.25, w * 0.55, thickPx * 0.5);
      c.beginPath();
      c.moveTo(x + w * 0.45, 0);
      c.lineTo(x + w, 0);
      c.stroke();
    } else if (op.type === 'arch') {
      c.setLineDash([4, 4]);
      c.beginPath();
      c.moveTo(x, -thickPx / 2);
      c.lineTo(x + w, -thickPx / 2);
      c.moveTo(x, thickPx / 2);
      c.lineTo(x + w, thickPx / 2);
      c.stroke();
    } else {
      // Window / French window: sill + double glass lines
      c.fillStyle = isSelected ? 'rgba(127,224,176,0.35)' : 'rgba(120, 200, 240, 0.28)';
      c.fillRect(x, -thickPx * 0.42, w, thickPx * 0.84);
      c.strokeStyle = isSelected ? theme.accent : '#6cc6eb';
      c.strokeRect(x, -thickPx * 0.42, w, thickPx * 0.84);
      c.beginPath();
      c.moveTo(x, -1.5);
      c.lineTo(x + w, -1.5);
      c.moveTo(x, 1.5);
      c.lineTo(x + w, 1.5);
      c.stroke();
    }
    c.restore();
  }

  function drawFurnitureItem(item, isSelected, theme, ghostAlpha = 1) {
    const def = getCatalogItem(item.catalogId);
    const sp = worldToScreen(item.xMm, item.yMm);
    const w = item.dimensionsMm.w * cam.scale;
    const d = item.dimensionsMm.d * cam.scale;
    const primary = item.colors?.primary || getMaterial(item.materials?.primary || def?.materials?.primary).color;
    const secondary = item.colors?.secondary || getMaterial(item.materials?.secondary || def?.materials?.secondary).color;
    const accent = item.colors?.accent || getMaterial(item.materials?.accent || def?.materials?.accent || 'fabric_terracotta').color;
    const mt = def?.meshType || 'box';

    ctx.save();
    ctx.globalAlpha = ghostAlpha;
    ctx.translate(sp.x, sp.y);
    ctx.rotate(((item.rotationDeg || 0) * Math.PI) / 180);
    if (item.flipX) ctx.scale(-1, 1);

    const hw = w / 2;
    const hd = d / 2;
    ctx.strokeStyle = isSelected ? theme.accent : theme.itemStroke;
    ctx.lineWidth = isSelected ? 2.2 : 1.1;

    if (mt === 'glb_pet') {
      const spType = def?.petSpecies || 'dog';
      if (spType === 'fish' || def?.id === 'pet_turtle_terrarium') {
        // Aquarium / Fishbowl / Aqua-terrarium top-down
        if (def?.id === 'pet_fishbowl') {
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(8, hw), 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(110, 200, 225, 0.72)';
          ctx.fill();
          ctx.stroke();
        } else {
          roundRect(ctx, -hw, -hd, w, d, 4);
          ctx.fillStyle = 'rgba(105, 198, 222, 0.72)';
          ctx.fill();
          ctx.stroke();
        }
        // Cute mini fish/turtle dot inside
        ctx.fillStyle = primary;
        ctx.beginPath();
        ctx.ellipse(-hw * 0.25, 0, Math.max(3, hw * 0.2), Math.max(2, hd * 0.22), 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = secondary;
        ctx.beginPath();
        ctx.ellipse(hw * 0.25, -hd * 0.15, Math.max(2.5, hw * 0.16), Math.max(2, hd * 0.18), -0.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (def?.id === 'pet_hamster_habitat') {
        roundRect(ctx, -hw, -hd, w, d, 4);
        ctx.fillStyle = '#e5d3b0';
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(hw * 0.42, 0, Math.max(4, hd * 0.52), 0, Math.PI * 2);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = primary;
        ctx.beginPath();
        ctx.arc(-hw * 0.2, 0, Math.max(3, hd * 0.28), 0, Math.PI * 2);
        ctx.fill();
      } else if (spType === 'bird') {
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(9, hw), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(235, 195, 110, 0.28)';
        ctx.fill();
        ctx.strokeStyle = isSelected ? theme.accent : '#d6ae60';
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(4, hw * 0.45), Math.max(5, hd * 0.55), 0, 0, Math.PI * 2);
        ctx.fillStyle = primary;
        ctx.fill();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(0, Math.max(4, hd * 0.48), 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Roaming Dog, Cat, Turtle, Bunny, Hamster, Guinea Pig
        const rx = Math.max(7, hw * 0.85);
        const ry = Math.max(9, hd * 0.82);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = primary;
        ctx.fill();
        ctx.stroke();
        // Cute head & ears facing +Y (front)
        ctx.beginPath();
        ctx.arc(0, ry * 0.55, Math.max(4, rx * 0.65), 0, Math.PI * 2);
        ctx.fillStyle = secondary;
        ctx.fill();
        ctx.stroke();
        // Collar / accent dot
        ctx.fillStyle = accent;
        ctx.fillRect(-rx * 0.55, ry * 0.16, rx * 1.1, 3);
      }
    } else if (mt === 'table_round' || mt === 'pouf' || mt === 'rug_round' || mt === 'stool' || mt === 'floor_cushion' || mt === 'basket' || mt === 'bath_stool') {
      ctx.beginPath();
      ctx.ellipse(0, 0, hw, hd, 0, 0, Math.PI * 2);
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.stroke();
      if (mt === 'basket' || mt === 'bath_stool') {
        ctx.beginPath();
        ctx.ellipse(0, 0, hw * 0.56, hd * 0.56, 0, 0, Math.PI * 2);
        ctx.fillStyle = secondary;
        ctx.fill();
      }
    } else if (mt === 'fire_pit' || mt === 'wood_stove') {
      ctx.beginPath();
      if (mt === 'fire_pit') ctx.arc(0, 0, hw, 0, Math.PI * 2);
      else roundRect(ctx, -hw, -hd, w, d, 4);
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(hw, hd) * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = item.lightOn === false ? '#4a3d35' : '#ff9a3e';
      ctx.fill();
    } else if (mt === 'plant' || mt === 'hanging_plant') {
      ctx.beginPath();
      ctx.arc(0, 0, hw, 0, Math.PI * 2);
      ctx.fillStyle = '#4c8c56';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, hw * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = '#74b87c';
      ctx.fill();
    } else if (mt === 'paper_lantern' || mt === 'candles' || mt === 'lantern' || mt.startsWith('lamp_')) {
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(8, hw), 0, Math.PI * 2);
      ctx.fillStyle = item.lightOn === false ? 'rgba(180,170,155,0.22)' : 'rgba(255, 206, 118, 0.38)';
      ctx.fill();
      ctx.strokeStyle = isSelected ? theme.accent : '#e8b65a';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe58f';
      ctx.fill();
    } else if (mt === 'fairy_lights') {
      ctx.strokeStyle = '#e8b65a';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(-hw, 0);
      ctx.lineTo(hw, 0);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc((i * hw) / 2.4, 0, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#ffda7a';
        ctx.fill();
      }
    } else if (mt === 'sofa' || mt === 'sofa_cozy' || mt === 'armchair' || mt === 'rocking_chair') {
      roundRect(ctx, -hw, -hd, w, d, Math.min(9, d * 0.16));
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = secondary;
      ctx.globalAlpha = ghostAlpha * 0.34;
      ctx.fillRect(-hw, -hd, w, d * 0.28);
      ctx.fillRect(-hw, -hd, w * 0.14, d);
      ctx.fillRect(hw - w * 0.14, -hd, w * 0.14, d);
      ctx.globalAlpha = ghostAlpha;
      ctx.strokeRect(-hw + w * 0.14, -hd + d * 0.28, w * 0.72, d * 0.72);
      // Throw pillow dots
      if (mt === 'sofa_cozy' || mt === 'rocking_chair') {
        ctx.fillStyle = accent;
        ctx.fillRect(-hw + w * 0.18, -hd + d * 0.32, Math.max(4, w * 0.12), Math.max(4, d * 0.2));
        if (mt === 'sofa_cozy') ctx.fillRect(hw - w * 0.3, -hd + d * 0.32, Math.max(4, w * 0.12), Math.max(4, d * 0.2));
      }
    } else if (mt === 'sofa_corner') {
      ctx.beginPath();
      ctx.moveTo(-hw, -hd);
      ctx.lineTo(hw, -hd);
      ctx.lineTo(hw, -hd + d * 0.52);
      ctx.lineTo(-hw + w * 0.38, -hd + d * 0.52);
      ctx.lineTo(-hw + w * 0.38, hd);
      ctx.lineTo(-hw, hd);
      ctx.closePath();
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.stroke();
    } else if (mt === 'bed' || mt === 'bed_canopy' || mt === 'crib') {
      roundRect(ctx, -hw, -hd, w, d, 4);
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = secondary;
      ctx.fillRect(-hw, -hd, w, d * 0.08);
      ctx.fillStyle = '#fffaf2';
      const pCount = item.dimensionsMm.w >= 1350 ? 2 : 1;
      const pw = (w * 0.78) / pCount - 4;
      for (let i = 0; i < pCount; i++) {
        const px = -w * 0.39 + i * (pw + 8);
        roundRect(ctx, px, -hd + d * 0.12, pw, d * 0.18, 3);
        ctx.fill();
        ctx.stroke();
      }
      // Throw blanket band
      ctx.fillStyle = accent;
      ctx.fillRect(-hw + 1, hd - d * 0.24, w - 2, d * 0.18);
      if (mt === 'bed_canopy') {
        ctx.fillStyle = secondary;
        for (const cx of [-hw + 3, hw - 3]) {
          for (const cy of [-hd + 3, hd - 3]) {
            ctx.beginPath();
            ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    } else if (mt === 'piano') {
      ctx.fillStyle = primary;
      ctx.fillRect(-hw, -hd, w, d);
      ctx.strokeRect(-hw, -hd, w, d);
      ctx.fillStyle = '#fffaf2';
      ctx.fillRect(-hw * 0.88, hd * 0.15, w * 0.88, d * 0.32);
      ctx.strokeRect(-hw * 0.88, hd * 0.15, w * 0.88, d * 0.32);
    } else if (mt === 'record_player') {
      ctx.fillStyle = primary;
      ctx.fillRect(-hw, -hd, w, d);
      ctx.strokeRect(-hw, -hd, w, d);
      ctx.beginPath();
      ctx.arc(-hw * 0.32, 0, Math.min(hw, hd) * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = '#222222';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-hw * 0.32, 0, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
    } else if (mt === 'pet_bed') {
      ctx.beginPath();
      ctx.ellipse(0, 0, hw, hd, 0, 0, Math.PI * 2);
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, hw * 0.72, hd * 0.72, 0, 0, Math.PI * 2);
      ctx.fillStyle = secondary;
      ctx.fill();
    } else if (mt === 'pergola') {
      ctx.strokeStyle = primary;
      ctx.lineWidth = 2;
      ctx.strokeRect(-hw, -hd, w, d);
      ctx.setLineDash([4, 4]);
      for (let i = 1; i < 5; i++) {
        const y = -hd + (d * i) / 5;
        ctx.beginPath();
        ctx.moveTo(-hw, y);
        ctx.lineTo(hw, y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    } else if (mt === 'kitchen_stove') {
      ctx.fillStyle = primary;
      ctx.fillRect(-hw, -hd, w, d);
      ctx.strokeRect(-hw, -hd, w, d);
      ctx.fillStyle = '#262b30';
      ctx.fillRect(-hw * 0.78, -hd * 0.75, w * 0.78, d * 0.75);
      ctx.strokeStyle = '#cfd6dc';
      const r = Math.min(w, d) * 0.14;
      for (const bx of [-hw * 0.38, hw * 0.38]) {
        for (const by of [-hd * 0.35, hd * 0.35]) {
          ctx.beginPath();
          ctx.arc(bx, by, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    } else if (mt === 'kitchen_sink' || mt === 'vanity') {
      ctx.fillStyle = primary;
      ctx.fillRect(-hw, -hd, w, d);
      ctx.strokeRect(-hw, -hd, w, d);
      ctx.fillStyle = '#d4e2ea';
      roundRect(ctx, -hw * 0.65, -hd * 0.58, w * 0.65, d * 0.58, 4);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -hd * 0.68, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#707a82';
      ctx.fill();
    } else if (mt === 'shower') {
      ctx.fillStyle = 'rgba(210, 236, 245, 0.72)';
      ctx.fillRect(-hw, -hd, w, d);
      ctx.strokeRect(-hw, -hd, w, d);
      ctx.beginPath();
      ctx.moveTo(-hw, -hd);
      ctx.lineTo(hw, hd);
      ctx.moveTo(hw, -hd);
      ctx.lineTo(-hw, hd);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (mt === 'bathtub' || mt === 'bathtub_spa') {
      roundRect(ctx, -hw, -hd, w, d, 8);
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.stroke();
      roundRect(ctx, -hw * 0.82, -hd * 0.72, w * 0.82, d * 0.72, 10);
      ctx.fillStyle = 'rgba(180, 224, 240, 0.5)';
      ctx.fill();
      ctx.stroke();
      if (mt === 'bathtub_spa') {
        ctx.fillStyle = secondary;
        ctx.fillRect(-w * 0.08, -hd, w * 0.16, d);
      }
    } else if (mt === 'toilet' || mt === 'bidet') {
      ctx.fillStyle = '#f5f6f7';
      ctx.fillRect(-hw, -hd, w, d * 0.3);
      ctx.strokeRect(-hw, -hd, w, d * 0.3);
      ctx.beginPath();
      ctx.ellipse(0, hd * 0.18, hw * 0.88, hd * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (mt === 'stair') {
      ctx.fillStyle = primary;
      ctx.fillRect(-hw, -hd, w, d);
      ctx.strokeRect(-hw, -hd, w, d);
      const steps = 12;
      for (let i = 1; i < steps; i++) {
        const sy = -hd + (d * i) / steps;
        ctx.beginPath();
        ctx.moveTo(-hw, sy);
        ctx.lineTo(hw, sy);
        ctx.stroke();
      }
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, hd * 0.78);
      ctx.lineTo(0, -hd * 0.78);
      ctx.lineTo(-6, -hd * 0.65);
      ctx.moveTo(0, -hd * 0.78);
      ctx.lineTo(6, -hd * 0.65);
      ctx.stroke();
    } else if (mt === 'rug') {
      ctx.fillStyle = primary;
      ctx.fillRect(-hw, -hd, w, d);
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(-hw + 3, -hd + 3, w - 6, d - 6);
      ctx.setLineDash([]);
    } else {
      roundRect(ctx, -hw, -hd, w, d, 3);
      ctx.fillStyle = primary;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-hw * 0.5, hd - 2);
      ctx.lineTo(hw * 0.5, hd - 2);
      ctx.strokeStyle = secondary;
      ctx.stroke();
    }

    if (isSelected && ghostAlpha === 1) {
      if (item.flipX) ctx.scale(-1, 1);
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(-hw - 4, -hd - 4, w + 8, d + 8);
      ctx.setLineDash([]);

      if (!item.locked) {
        const handleY = -hd - 20;
        ctx.beginPath();
        ctx.moveTo(0, -hd - 4);
        ctx.lineTo(0, handleY);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, handleY, 7, 0, Math.PI * 2);
        ctx.fillStyle = theme.accent;
        ctx.fill();
        ctx.strokeStyle = '#24160b';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function drawErgonomicsBadges(level, theme) {
    const report = analyzeErgonomics(level);
    for (const iss of report.issues) {
      if (!iss.posMm) continue;
      const sp = worldToScreen(iss.posMm.x, iss.posMm.y);
      const badgeY = iss.roomId && !iss.itemId ? sp.y - 28 : sp.y;
      ctx.save();
      ctx.beginPath();
      ctx.arc(sp.x, badgeY, 10, 0, Math.PI * 2);
      ctx.fillStyle = iss.severity === 'error' ? theme.err : theme.warn;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', sp.x, badgeY + 0.5);
      ctx.restore();
    }
  }

  function drawToolOverlays(theme) {
    const { ui, level } = store.getState();

    // Snap guide
    if (pointer.snapped?.guide && ['wall', 'room', 'select'].includes(ui.tool)) {
      const g = pointer.snapped.guide;
      ctx.save();
      ctx.strokeStyle = theme.accent;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.2;
      if (g.type === 'align-x') {
        const sx = worldToScreen(g.x, 0).x;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, height);
        ctx.stroke();
      } else if (g.type === 'align-y') {
        const sy = worldToScreen(0, g.y).y;
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(width, sy);
        ctx.stroke();
      } else if (g.type === 'node' || g.type === 'wall') {
        const sp = worldToScreen(g.x, g.y);
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 9, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Active wall preview
    if (ui.tool === 'wall' && pointer.wallAnchor && pointer.snapped) {
      const a = worldToScreen(pointer.wallAnchor.x, pointer.wallAnchor.y);
      const b = worldToScreen(pointer.snapped.x, pointer.snapped.y);
      const lenM = (dist(pointer.wallAnchor, pointer.snapped) / 1000).toFixed(2);
      ctx.save();
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = Math.max(5, 180 * cam.scale);
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      drawPillBadge(ctx, (a.x + b.x) / 2, (a.y + b.y) / 2 - 18, `${lenM} m`, theme);
      ctx.restore();
    }

    // Active room rectangle preview
    if (pointer.dragMode === 'room' && pointer.dragStartWorld && pointer.snapped) {
      const a = worldToScreen(pointer.dragStartWorld.x, pointer.dragStartWorld.y);
      const b = worldToScreen(pointer.snapped.x, pointer.snapped.y);
      const wM = Math.abs(pointer.snapped.x - pointer.dragStartWorld.x) / 1000;
      const hM = Math.abs(pointer.snapped.y - pointer.dragStartWorld.y) / 1000;
      ctx.save();
      ctx.fillStyle = theme.accentSoft;
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 2;
      ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      ctx.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      drawPillBadge(
        ctx,
        (a.x + b.x) / 2,
        (a.y + b.y) / 2,
        `${wM.toFixed(2)} × ${hM.toFixed(2)} m · ${(wM * hM).toFixed(1)} m²`,
        theme
      );
      ctx.restore();
    }

    // Measure or Calibrate line
    const lineA = pointer.dragMode === 'measure' ? pointer.dragStartWorld : pointer.calibrateStart;
    const lineB = pointer.dragMode === 'measure' ? pointer.measureEnd : ui.tool === 'calibrate' ? pointer.snapped : null;
    if (lineA && lineB) {
      const a = worldToScreen(lineA.x, lineA.y);
      const b = worldToScreen(lineB.x, lineB.y);
      const lenM = (dist(lineA, lineB) / 1000).toFixed(2);
      ctx.save();
      ctx.strokeStyle = '#ffb020';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffb020';
      ctx.beginPath();
      ctx.arc(a.x, a.y, 4.5, 0, Math.PI * 2);
      ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      drawPillBadge(ctx, (a.x + b.x) / 2, (a.y + b.y) / 2 - 18, `${lenM} m`, theme);
      ctx.restore();
    }

    // Furniture ghost placement preview
    if (ui.tool === 'place' && ui.placeCatalogId) {
      const def = getCatalogItem(ui.placeCatalogId);
      if (def && def.kind !== 'opening') {
        let px = pointer.worldX;
        let py = pointer.worldY;
        let rot = pointer.placeRotationDeg;
        if (ui.snapEnabled && def.wallSnap) {
          const snappedW = snapItemToWall(px, py, def.d, level);
          if (snappedW) {
            px = snappedW.xMm;
            py = snappedW.yMm;
            rot = snappedW.rotationDeg;
          }
        }
        drawFurnitureItem(
          {
            catalogId: def.id,
            xMm: px,
            yMm: py,
            rotationDeg: rot,
            dimensionsMm: { w: def.w, d: def.d, h: def.h },
            materials: def.materials
          },
          true,
          theme,
          0.6
        );
      }
    }

    // Mobile touch magnifying loupe when drawing/moving nodes
    if (
      pointer.pointerType === 'touch' &&
      pointer.isDown &&
      ['wall', 'room', 'measure', 'calibrate'].includes(ui.tool)
    ) {
      drawTouchLoupe(theme);
    }
  }

  function drawTouchLoupe(theme) {
    const r = 46;
    const lx = Math.max(r + 12, Math.min(width - r - 12, pointer.screenX));
    const ly = Math.max(r + 12, pointer.screenY - 94);
    ctx.save();
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fillStyle = theme.bg;
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Crosshair
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(lx - 14, ly);
    ctx.lineTo(lx + 14, ly);
    ctx.moveTo(lx, ly - 14);
    ctx.lineTo(lx, ly + 14);
    ctx.stroke();

    if (pointer.snapped) {
      ctx.fillStyle = theme.dimText;
      ctx.font = '700 10px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `${(pointer.snapped.x / 1000).toFixed(2)}, ${(pointer.snapped.y / 1000).toFixed(2)} m`,
        lx,
        ly + r - 12
      );
    }
    ctx.restore();
  }

  function render() {
    if (width < 10 || height < 10) return;
    const { project, level, ui } = store.getState();
    const theme = getThemeColors();
    const nodeMap = buildNodeMap(level);

    ctx.save();
    ctx.scale(dpr, dpr);

    // Background & grid
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, width, height);
    drawGrid(theme);

    // Blueprint image underlay
    drawBlueprint(level);

    // Ghosting of level below on multi-floor projects
    if (ui.showGhostBelow && ui.levelIndex > 0) {
      const below = project.levels[ui.levelIndex - 1];
      if (below) drawWalls(below, buildNodeMap(below), null, theme, true);
    }

    // Rooms
    drawRooms(level, nodeMap, ui.selection, theme);

    // Furniture (rugs first, then normal, then lights)
    const sortedItems = [...(level.items || [])].sort((a, b) => {
      const da = getCatalogItem(a.catalogId);
      const db = getCatalogItem(b.catalogId);
      const rank = (d) => (d?.isRug ? 0 : d?.kind === 'light' ? 2 : 1);
      return rank(da) - rank(db);
    });
    for (const item of sortedItems) {
      const isSel = ui.selection?.type === 'item' && ui.selection.id === item.id;
      drawFurnitureItem(item, isSel, theme, 1);
    }

    // Walls & openings
    drawWalls(level, nodeMap, ui.selection, theme, false);

    // Room name & m² badges on top of rugs/floors
    drawRoomLabels(level, theme);

    // Ergonomic indicators
    if (ui.showErgonomics) {
      drawErgonomicsBadges(level, theme);
    }

    // Active tool overlays
    drawToolOverlays(theme);

    ctx.restore();
  }

  // --- Pointer & Keyboard Events ---
  function getCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function onPointerDown(e) {
    canvas.setPointerCapture?.(e.pointerId);
    const pt = getCanvasCoords(e);
    pointer.activePointers.set(e.pointerId, pt);
    pointer.pointerType = e.pointerType || 'mouse';
    pointer.screenX = pt.x;
    pointer.screenY = pt.y;

    // 2-finger pinch zoom & pan on touch
    if (pointer.activePointers.size === 2) {
      const pts = [...pointer.activePointers.values()];
      pointer.pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      pointer.pinchStartScale = cam.scale;
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      pointer.pinchWorldMid = screenToWorld(midX, midY);
      pointer.dragMode = 'pinch';
      return;
    }

    // Right click cancels active wall chain or placement tool
    if (e.button === 2) {
      pointer.wallAnchor = null;
      pointer.calibrateStart = null;
      store.setUI({ tool: 'select', placeCatalogId: null });
      requestRender();
      return;
    }

    const world = screenToWorld(pt.x, pt.y);
    pointer.worldX = world.x;
    pointer.worldY = world.y;
    pointer.isDown = true;

    const { level, ui } = store.getState();

    // Middle mouse, Space+drag, or Pan tool
    if (e.button === 1 || pointer.spacePressed || ui.tool === 'pan') {
      pointer.dragMode = 'pan';
      pointer.dragStartWorld = { x: pt.x - cam.panX, y: pt.y - cam.panY };
      return;
    }

    const snapped = snapPoint(world.x, world.y, level, {
      snapEnabled: ui.snapEnabled,
      gridMm: ui.gridMm,
      anchor: pointer.wallAnchor
    });
    pointer.snapped = snapped;

    // Tool: Wall drawing (chained click-click or drag)
    if (ui.tool === 'wall') {
      if (!pointer.wallAnchor) {
        pointer.wallAnchor = { x: snapped.x, y: snapped.y };
        pointer.dragMode = 'wall';
      } else {
        if (dist(pointer.wallAnchor, snapped) >= 120) {
          store.addWall(pointer.wallAnchor.x, pointer.wallAnchor.y, snapped.x, snapped.y);
          pointer.wallAnchor = { x: snapped.x, y: snapped.y };
          // If clicked on existing node to close room, stop chain cleanly
          if (snapped.snappedNodeId) pointer.wallAnchor = null;
        }
      }
      requestRender();
      return;
    }

    // Tool: Rectangle room
    if (ui.tool === 'room') {
      pointer.dragMode = 'room';
      pointer.dragStartWorld = { x: snapped.x, y: snapped.y };
      requestRender();
      return;
    }

    // Tool: Measure
    if (ui.tool === 'measure') {
      pointer.dragMode = 'measure';
      pointer.dragStartWorld = { x: snapped.x, y: snapped.y };
      pointer.measureEnd = { x: snapped.x, y: snapped.y };
      requestRender();
      return;
    }

    // Tool: Blueprint 2-point scale calibration
    if (ui.tool === 'calibrate') {
      if (!pointer.calibrateStart) {
        pointer.calibrateStart = { x: world.x, y: world.y };
      } else {
        const measuredMm = dist(pointer.calibrateStart, world);
        pointer.calibrateStart = null;
        store.setUI({ tool: 'select' });
        if (measuredMm > 50 && callbacks.onCalibrateMeasured) {
          callbacks.onCalibrateMeasured(measuredMm);
        }
      }
      requestRender();
      return;
    }

    // Tool: Door / Window / Place catalog item
    if (ui.tool === 'door' || ui.tool === 'window' || ui.tool === 'place') {
      const catId =
        ui.tool === 'door'
          ? 'door_hinged'
          : ui.tool === 'window'
            ? 'window_double'
            : ui.placeCatalogId;
      const def = getCatalogItem(catId);
      if (def?.kind === 'opening') {
        const hit = hitTestWallAndOpening(world.x, world.y, level);
        if (hit?.wall) {
          store.addOpening(hit.wall.id, catId, hit.distAlong);
          if (ui.tool === 'place') store.setUI({ tool: 'select', placeCatalogId: null });
        }
        return;
      }
      if (def) {
        let px = world.x;
        let py = world.y;
        let rot = pointer.placeRotationDeg;
        let hostWallId = null;
        if (ui.snapEnabled && def.wallSnap) {
          const ws = snapItemToWall(px, py, def.d, level);
          if (ws) {
            px = ws.xMm;
            py = ws.yMm;
            rot = ws.rotationDeg;
            hostWallId = ws.hostWallId;
          }
        }
        store.addItem(catId, px, py, { rotationDeg: rot, hostWallId });
        store.setUI({ tool: 'select', placeCatalogId: null });
        return;
      }
    }

    // Tool: Select & Direct Manipulation
    // 1. Rotation handle of selected item
    if (hitTestRotateHandle(world.x, world.y, level, ui.selection)) {
      const item = level.items.find((i) => i.id === ui.selection.id);
      store.checkpointHistory();
      pointer.dragMode = 'rotate';
      pointer.dragTarget = item.id;
      return;
    }

    // 2. Furniture item
    const hitItem = hitTestItem(world.x, world.y, level);
    if (hitItem) {
      store.setUI({ selection: { type: 'item', id: hitItem.id } });
      if (!hitItem.locked) {
        store.checkpointHistory();
        pointer.dragMode = 'item';
        pointer.dragTarget = hitItem.id;
        pointer.dragOffset = { x: world.x - hitItem.xMm, y: world.y - hitItem.yMm };
      }
      return;
    }

    // 3. Wall vertex node
    const hitNode = hitTestNode(world.x, world.y, level);
    if (hitNode) {
      store.setUI({ selection: { type: 'node', id: hitNode.id } });
      store.checkpointHistory();
      pointer.dragMode = 'node';
      pointer.dragTarget = hitNode.id;
      return;
    }

    // 4. Opening or Wall
    const hitWO = hitTestWallAndOpening(world.x, world.y, level);
    if (hitWO) {
      if (hitWO.type === 'opening') {
        store.setUI({ selection: { type: 'opening', id: hitWO.opening.id, wallId: hitWO.wall.id } });
        store.checkpointHistory();
        pointer.dragMode = 'opening';
        pointer.dragTarget = { wallId: hitWO.wall.id, openingId: hitWO.opening.id };
      } else {
        store.setUI({ selection: { type: 'wall', id: hitWO.wall.id } });
      }
      return;
    }

    // 5. Room
    const hitRoom = hitTestRoom(world.x, world.y, level);
    if (hitRoom) {
      store.setUI({ selection: { type: 'room', id: hitRoom.id } });
      return;
    }

    // Empty background: deselect and pan smoothly
    store.setUI({ selection: null });
    pointer.dragMode = 'pan';
    pointer.dragStartWorld = { x: pt.x - cam.panX, y: pt.y - cam.panY };
  }

  function onPointerMove(e) {
    const pt = getCanvasCoords(e);
    if (pointer.activePointers.has(e.pointerId)) {
      pointer.activePointers.set(e.pointerId, pt);
    }
    pointer.screenX = pt.x;
    pointer.screenY = pt.y;

    // 2-finger pinch zoom & pan
    if (pointer.dragMode === 'pinch' && pointer.activePointers.size === 2) {
      const pts = [...pointer.activePointers.values()];
      const curDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      const ratio = curDist / pointer.pinchStartDist;
      cam.scale = Math.max(cam.minScale, Math.min(cam.maxScale, pointer.pinchStartScale * ratio));
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      cam.panX = midX - pointer.pinchWorldMid.x * cam.scale;
      cam.panY = midY - pointer.pinchWorldMid.y * cam.scale;
      requestRender();
      return;
    }

    const world = screenToWorld(pt.x, pt.y);
    pointer.worldX = world.x;
    pointer.worldY = world.y;

    const { level, ui } = store.getState();

    // Update hovered wall for opening placement feedback
    if (ui.tool === 'door' || ui.tool === 'window' || (ui.tool === 'place' && getCatalogItem(ui.placeCatalogId)?.kind === 'opening')) {
      const hw = hitTestWallAndOpening(world.x, world.y, level);
      pointer.hoveredWall = hw?.wall?.id || null;
    } else {
      pointer.hoveredWall = null;
    }

    pointer.snapped = snapPoint(world.x, world.y, level, {
      snapEnabled: ui.snapEnabled,
      gridMm: ui.gridMm,
      anchor: pointer.wallAnchor || pointer.dragStartWorld,
      ignoreNodeId: pointer.dragMode === 'node' ? pointer.dragTarget : null
    });

    if (pointer.dragMode === 'pan' && pointer.dragStartWorld) {
      cam.panX = pt.x - pointer.dragStartWorld.x;
      cam.panY = pt.y - pointer.dragStartWorld.y;
      requestRender();
      return;
    }

    if (pointer.dragMode === 'item' && pointer.dragTarget) {
      const item = level.items.find((i) => i.id === pointer.dragTarget);
      if (item) {
        const def = getCatalogItem(item.catalogId);
        let nx = world.x - pointer.dragOffset.x;
        let ny = world.y - pointer.dragOffset.y;
        let rot = item.rotationDeg;
        let hostWallId = null;

        if (ui.snapEnabled && def?.wallSnap) {
          const ws = snapItemToWall(nx, ny, item.dimensionsMm.d, level);
          if (ws) {
            nx = ws.xMm;
            pySnap();
            ny = ws.yMm;
            rot = ws.rotationDeg;
            hostWallId = ws.hostWallId;
          } else {
            nx = Math.round(nx / 50) * 50;
            ny = Math.round(ny / 50) * 50;
          }
        } else if (ui.snapEnabled) {
          nx = Math.round(nx / 50) * 50;
          ny = Math.round(ny / 50) * 50;
        }
        store.updateItem(item.id, { xMm: Math.round(nx), yMm: Math.round(ny), rotationDeg: rot, hostWallId }, { recordHistory: false });
      }
      return;
    }

    if (pointer.dragMode === 'rotate' && pointer.dragTarget) {
      const item = level.items.find((i) => i.id === pointer.dragTarget);
      if (item) {
        let deg = (Math.atan2(world.y - item.yMm, world.x - item.xMm) * 180) / Math.PI + 90;
        deg = ((deg % 360) + 360) % 360;
        if (ui.snapEnabled) deg = Math.round(deg / 15) * 15;
        store.updateItem(item.id, { rotationDeg: Math.round(deg) % 360 }, { recordHistory: false });
      }
      return;
    }

    if (pointer.dragMode === 'node' && pointer.dragTarget) {
      store.moveNode(pointer.dragTarget, pointer.snapped.x, pointer.snapped.y, { recordHistory: false });
      return;
    }

    if (pointer.dragMode === 'opening' && pointer.dragTarget) {
      const wall = level.walls.find((w) => w.id === pointer.dragTarget.wallId);
      const op = wall?.openings.find((o) => o.id === pointer.dragTarget.openingId);
      if (wall && op) {
        const nm = buildNodeMap(level);
        const ep = wallEndpoints(wall, nm);
        if (ep) {
          const proj = pointToSegmentProjection(world.x, world.y, ep.a.x, ep.a.y, ep.b.x, ep.b.y);
          const len = wallLength(wall, nm);
          const offset = Math.round(proj.t * len - op.widthMm / 2);
          store.updateOpening(wall.id, op.id, { offsetMm: offset }, { recordHistory: false });
        }
      }
      return;
    }

    if (pointer.dragMode === 'measure') {
      pointer.measureEnd = { x: pointer.snapped.x, y: pointer.snapped.y };
    }

    requestRender();
  }

  function pySnap() {
    // placeholder no-op hook for readability
  }

  function onPointerUp(e) {
    pointer.activePointers.delete(e.pointerId);
    if (pointer.dragMode === 'pinch') {
      if (pointer.activePointers.size < 2) pointer.dragMode = null;
      return;
    }

    const { ui } = store.getState();

    // Finish drag-drawn wall if dragged more than 250 mm
    if (pointer.dragMode === 'wall' && pointer.wallAnchor && pointer.snapped) {
      if (dist(pointer.wallAnchor, pointer.snapped) >= 250) {
        store.addWall(pointer.wallAnchor.x, pointer.wallAnchor.y, pointer.snapped.x, pointer.snapped.y);
        pointer.wallAnchor = pointer.snapped.snappedNodeId ? null : { x: pointer.snapped.x, y: pointer.snapped.y };
      }
    }

    // Finish drag-drawn room rectangle
    if (pointer.dragMode === 'room' && pointer.dragStartWorld && pointer.snapped) {
      store.addRectRoom(
        pointer.dragStartWorld.x,
        pointer.dragStartWorld.y,
        pointer.snapped.x,
        pointer.snapped.y
      );
      store.setUI({ tool: 'select' });
    }

    pointer.isDown = false;
    pointer.dragMode = null;
    pointer.dragTarget = null;
    if (ui.tool !== 'measure') {
      pointer.dragStartWorld = null;
      pointer.measureEnd = null;
    }
    requestRender();
  }

  function onWheel(e) {
    e.preventDefault();
    const pt = getCanvasCoords(e);
    const before = screenToWorld(pt.x, pt.y);
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    cam.scale = Math.max(cam.minScale, Math.min(cam.maxScale, cam.scale * factor));
    cam.panX = pt.x - before.x * cam.scale;
    cam.panY = pt.y - before.y * cam.scale;
    requestRender();
  }

  function onDblClick() {
    pointer.wallAnchor = null;
    requestRender();
  }

  function onContextMenu(e) {
    e.preventDefault();
  }

  function onKeyDown(e) {
    if (e.code === 'Space' && !isTypingTarget(e.target)) {
      pointer.spacePressed = true;
    }
    if (e.key === 'Escape') {
      pointer.wallAnchor = null;
      pointer.calibrateStart = null;
      pointer.dragMode = null;
      pointer.measureEnd = null;
      store.setUI({ tool: 'select', placeCatalogId: null });
    }
    if ((e.key === 'r' || e.key === 'R') && !isTypingTarget(e.target)) {
      const { ui, level } = store.getState();
      if (ui.tool === 'place') {
        pointer.placeRotationDeg = (pointer.placeRotationDeg + 45) % 360;
        requestRender();
      } else if (ui.selection?.type === 'item') {
        const it = level.items.find((i) => i.id === ui.selection.id);
        if (it && !it.locked) {
          store.updateItem(it.id, { rotationDeg: (it.rotationDeg + 45) % 360 });
        }
      }
    }
  }

  function onKeyUp(e) {
    if (e.code === 'Space') pointer.spacePressed = false;
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('dblclick', onDblClick);
  canvas.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const ro = new ResizeObserver(() => resize());
  ro.observe(canvas);
  const unsub = store.subscribe(() => requestRender());

  // React to light/dark theme flips on <html>
  const mo = new MutationObserver(() => requestRender());
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  resize();

  return {
    resize,
    fitToContent,
    focusWorldPoint,
    setBlueprintImage,
    render: requestRender,
    zoomBy(factor) {
      const cx = width / 2;
      const cy = height / 2;
      const before = screenToWorld(cx, cy);
      cam.scale = Math.max(cam.minScale, Math.min(cam.maxScale, cam.scale * factor));
      cam.panX = cx - before.x * cam.scale;
      cam.panY = cy - before.y * cam.scale;
      requestRender();
    },
    captureThumbnail() {
      try {
        return canvas.toDataURL('image/jpeg', 0.65);
      } catch {
        return null;
      }
    },
    destroy() {
      unsub();
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    }
  };
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawPillBadge(ctx, x, y, text, theme) {
  ctx.save();
  ctx.font = '700 11px ui-monospace, monospace';
  const tw = ctx.measureText(text).width + 16;
  const th = 22;
  ctx.fillStyle = theme.accent;
  roundRect(ctx, x - tw / 2, y - th / 2, tw, th, 11);
  ctx.fill();
  ctx.fillStyle = '#061f16';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function isTypingTarget(el) {
  return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT');
}
