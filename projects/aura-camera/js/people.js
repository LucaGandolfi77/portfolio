/** Funzioni pure per comporre la maschera di più persone. Coordinate in pixel del video. */

export const MAX_PEOPLE = 5;

/** Il riquadro allargato (clip) e il quadrato che lo contiene (da dare al segmentatore). */
export function cropFor(box, videoW, videoH, pad = 0.12) {
  const x0 = Math.max(0, box.originX - box.width * pad);
  const y0 = Math.max(0, box.originY - box.height * pad);
  const x1 = Math.min(videoW, box.originX + box.width * (1 + pad));
  const y1 = Math.min(videoH, box.originY + box.height * (1 + pad));
  const side = Math.max(x1 - x0, y1 - y0);
  return {
    clip: { x0, y0, x1, y1 },
    square: { x: (x0 + x1 - side) / 2, y: (y0 + y1 - side) / 2, side }
  };
}

/** Le persone più grandi per prime, al massimo `max`. */
export function largestBoxes(detections, max = MAX_PEOPLE) {
  return detections.map((d) => d.boundingBox)
    .filter((b) => b && b.width > 0 && b.height > 0)
    .sort((a, b) => b.width * b.height - a.width * a.height)
    .slice(0, max);
}

/**
 * Riporta la maschera di un ritaglio dentro la maschera dell'intero frame,
 * solo entro `clip`, tenendo il valore più alto dove le persone si toccano.
 */
export function mergeMask(target, targetW, targetH, mask, maskW, maskH, { clip, square }, videoW, videoH) {
  const sx = targetW / videoW;
  const sy = targetH / videoH;
  const endX = Math.min(targetW, Math.ceil(clip.x1 * sx));
  const endY = Math.min(targetH, Math.ceil(clip.y1 * sy));
  for (let y = Math.floor(clip.y0 * sy); y < endY; y++) {
    const v = (((y + 0.5) / sy - square.y) / square.side) * maskH - 0.5;
    const top = Math.max(0, Math.min(maskH - 1, Math.floor(v)));
    const bottom = Math.min(maskH - 1, top + 1);
    const fy = Math.max(0, Math.min(1, v - top));
    for (let x = Math.floor(clip.x0 * sx); x < endX; x++) {
      const u = (((x + 0.5) / sx - square.x) / square.side) * maskW - 0.5;
      const left = Math.max(0, Math.min(maskW - 1, Math.floor(u)));
      const right = Math.min(maskW - 1, left + 1);
      const fx = Math.max(0, Math.min(1, u - left));
      const a = mask[top * maskW + left] * (1 - fx) + mask[top * maskW + right] * fx;
      const b = mask[bottom * maskW + left] * (1 - fx) + mask[bottom * maskW + right] * fx;
      const value = a * (1 - fy) + b * fy;
      const i = y * targetW + x;
      if (value > target[i]) target[i] = value;
    }
  }
}
