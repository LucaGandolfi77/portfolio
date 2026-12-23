/**
 * Domus Studio — Bill of Materials (BOM), Surface & Budget Calculator.
 * Computes floor m² (+ configurable waste), paintable wall m² (net of openings),
 * baseboard linear meters, itemized furniture budget and CSV export.
 */

import { getCatalogItem, getMaterial } from './catalog.js';
import { buildNodeMap, wallLength } from './geometry.js';

export function computeBOM(project, options = {}) {
  const wastePct = Number.isFinite(options.wastePct) ? options.wastePct : 10;
  const wasteFactor = 1 + wastePct / 100;

  let totalFloorNetSqm = 0;
  let totalWallPaintSqm = 0;
  let totalBaseboardM = 0;
  let furnitureCostEur = 0;
  let materialsEstimateEur = 0;

  const roomsSummary = [];
  const floorByMaterial = new Map();
  const wallByMaterial = new Map();
  const itemsGrouped = new Map();

  for (const level of project.levels || []) {
    const nodeMap = buildNodeMap(level);

    // Rooms & flooring
    for (const room of level.rooms || []) {
      const area = Number(room.areaSqm) || 0;
      const areaWithWaste = area * wasteFactor;
      totalFloorNetSqm += area;
      const mat = getMaterial(room.floorMaterial);
      const cost = areaWithWaste * (mat.priceSqm || 0);
      materialsEstimateEur += cost;

      roomsSummary.push({
        levelName: level.name,
        roomId: room.id,
        name: room.name,
        category: room.category,
        areaSqm: Number(area.toFixed(2)),
        perimeterM: Number((room.perimeterM || 0).toFixed(2)),
        floorMaterial: mat.id,
        floorMaterialNameIt: mat.nameIt,
        floorMaterialNameEn: mat.nameEn
      });

      const prev = floorByMaterial.get(mat.id) || {
        id: mat.id,
        nameIt: mat.nameIt,
        nameEn: mat.nameEn,
        netSqm: 0,
        orderSqm: 0,
        costEur: 0
      };
      prev.netSqm += area;
      prev.orderSqm += areaWithWaste;
      prev.costEur += cost;
      floorByMaterial.set(mat.id, prev);
    }

    // Walls (both faces minus openings) & openings cost
    for (const wall of level.walls || []) {
      const lenM = wallLength(wall, nodeMap) / 1000;
      const heightM = (wall.heightMm || 2700) / 1000;
      let openingsSqm = 0;
      let doorFloorGapM = 0;

      for (const op of wall.openings || []) {
        openingsSqm += (op.widthMm * op.heightMm) / 1_000_000;
        if (op.sillHeightMm === 0) doorFloorGapM += op.widthMm / 1000;

        const opDef = getCatalogItem(op.type);
        if (opDef) {
          const g = itemsGrouped.get(opDef.id) || {
            catalogId: opDef.id,
            nameIt: opDef.nameIt,
            nameEn: opDef.nameEn,
            category: opDef.category,
            qty: 0,
            unitPriceEur: opDef.price,
            subtotalEur: 0
          };
          g.qty += 1;
          g.subtotalEur += opDef.price;
          itemsGrouped.set(opDef.id, g);
          furnitureCostEur += opDef.price;
        }
      }

      const faceNetSqm = Math.max(0, lenM * heightM - openingsSqm);
      totalWallPaintSqm += faceNetSqm * 2;
      totalBaseboardM += Math.max(0, lenM - doorFloorGapM) * 2;

      for (const matId of [wall.materialLeft, wall.materialRight]) {
        const mat = getMaterial(matId);
        const orderSqm = faceNetSqm * wasteFactor;
        const cost = orderSqm * (mat.priceSqm || 0);
        materialsEstimateEur += cost;
        const prev = wallByMaterial.get(mat.id) || {
          id: mat.id,
          nameIt: mat.nameIt,
          nameEn: mat.nameEn,
          netSqm: 0,
          orderSqm: 0,
          costEur: 0
        };
        prev.netSqm += faceNetSqm;
        prev.orderSqm += orderSqm;
        prev.costEur += cost;
        wallByMaterial.set(mat.id, prev);
      }
    }

    // Furniture & fixtures
    for (const item of level.items || []) {
      const def = getCatalogItem(item.catalogId);
      const price = Number.isFinite(item.priceEur) ? item.priceEur : def?.price || 0;
      furnitureCostEur += price;
      const key = `${item.catalogId}::${price}`;
      const g = itemsGrouped.get(key) || {
        catalogId: item.catalogId,
        nameIt: def?.nameIt || item.catalogId,
        nameEn: def?.nameEn || item.catalogId,
        category: def?.category || 'decor',
        qty: 0,
        unitPriceEur: price,
        subtotalEur: 0
      };
      g.qty += 1;
      g.subtotalEur += price;
      itemsGrouped.set(key, g);
    }
  }

  const budgetTargetEur = Number(project.meta?.budgetTargetEur) || 0;
  const grandTotalEur = Math.round(furnitureCostEur + materialsEstimateEur);

  return {
    wastePct,
    totals: {
      floorNetSqm: Number(totalFloorNetSqm.toFixed(2)),
      floorOrderSqm: Number((totalFloorNetSqm * wasteFactor).toFixed(2)),
      wallPaintSqm: Number(totalWallPaintSqm.toFixed(2)),
      paintLitersEst: Math.ceil((totalWallPaintSqm * 2) / 10), // 2 coats, ~10 m²/L
      baseboardM: Number(totalBaseboardM.toFixed(1)),
      furnitureCostEur: Math.round(furnitureCostEur),
      materialsEstimateEur: Math.round(materialsEstimateEur),
      grandTotalEur,
      budgetTargetEur,
      budgetRatio: budgetTargetEur > 0 ? grandTotalEur / budgetTargetEur : 0
    },
    rooms: roomsSummary,
    floors: [...floorByMaterial.values()].map((f) => ({
      ...f,
      netSqm: Number(f.netSqm.toFixed(2)),
      orderSqm: Number(f.orderSqm.toFixed(2)),
      costEur: Math.round(f.costEur)
    })),
    walls: [...wallByMaterial.values()].map((w) => ({
      ...w,
      netSqm: Number(w.netSqm.toFixed(2)),
      orderSqm: Number(w.orderSqm.toFixed(2)),
      costEur: Math.round(w.costEur)
    })),
    items: [...itemsGrouped.values()].sort((a, b) => b.subtotalEur - a.subtotalEur)
  };
}

export function bomToCSV(bom, lang = 'it') {
  const isIt = lang !== 'en';
  const rows = [
    isIt
      ? ['Sezione', 'Voce', 'Quantità / Unità', 'Costo Unitario (€)', 'Subtotale (€)']
      : ['Section', 'Item', 'Quantity / Unit', 'Unit Price (€)', 'Subtotal (€)']
  ];

  for (const f of bom.floors) {
    rows.push([
      isIt ? 'Pavimenti' : 'Flooring',
      isIt ? f.nameIt : f.nameEn,
      `${f.orderSqm} m² (+${bom.wastePct}%)`,
      '',
      String(f.costEur)
    ]);
  }
  for (const w of bom.walls) {
    rows.push([
      isIt ? 'Pareti' : 'Walls',
      isIt ? w.nameIt : w.nameEn,
      `${w.orderSqm} m² (+${bom.wastePct}%)`,
      '',
      String(w.costEur)
    ]);
  }
  for (const it of bom.items) {
    rows.push([
      isIt ? 'Arredi & Aperture' : 'Furniture & Openings',
      isIt ? it.nameIt : it.nameEn,
      String(it.qty),
      String(it.unitPriceEur),
      String(it.subtotalEur)
    ]);
  }
  rows.push([
    isIt ? 'TOTALE STIMATO' : 'ESTIMATED TOTAL',
    '',
    `${bom.totals.floorNetSqm} m²`,
    '',
    String(bom.totals.grandTotalEur)
  ]);

  return rows
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
}
