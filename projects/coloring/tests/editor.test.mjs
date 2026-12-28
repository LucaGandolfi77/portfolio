import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HistoryStack,
  MAX_IMAGE_BYTES,
  addRecent,
  clamp,
  colorDistanceSq,
  filterTemplates,
  floodFillPixels,
  formatExportName,
  grayscaleImageData,
  hexToRgb,
  hslToHex,
  normalizeHex,
  rgbToHex,
  rgbToHsl,
  slugify,
  sobelOutlineImageData,
  validateImageFile
} from '../js/editor.js';

function makeImage(width, height, painter) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b, a = 255] = painter(x, y);
      const p = (y * width + x) * 4;
      data[p] = r;
      data[p + 1] = g;
      data[p + 2] = b;
      data[p + 3] = a;
    }
  }
  return { width, height, data };
}

function pixel(image, x, y) {
  const p = (y * image.width + x) * 4;
  return [...image.data.slice(p, p + 4)];
}

test('colour parsing and conversions', () => {
  assert.equal(normalizeHex('#ABC'), '#aabbcc');
  assert.equal(normalizeHex('E63946'), null);
  assert.deepEqual(hexToRgb('#e63946'), [230, 57, 70]);
  assert.equal(rgbToHex(230, 57, 70), '#e63946');
  assert.equal(rgbToHex(300, -5, 128), '#ff0080');
  assert.equal(hslToHex(0, 100, 50), '#ff0000');
  assert.equal(hslToHex(120, 100, 50), '#00ff00');
  assert.equal(hslToHex(240, 100, 50), '#0000ff');
  assert.deepEqual(rgbToHsl(255, 0, 0), [0, 100, 50]);
  assert.equal(colorDistanceSq([1, 2, 3], [1, 2, 3]), 0);
  assert.equal(clamp('oops', 4, 80), 4);
  assert.equal(clamp(120, 4, 80), 80);
});

test('flood fill respects boundaries, tolerance and no-op fills', () => {
  const image = makeImage(5, 5, (x, y) => (x === 2 ? [255, 255, 255] : [255, 255, 255]));
  // Paint a vertical barrier so left/right regions stay separated.
  for (let y = 0; y < 5; y++) {
    const p = (y * 5 + 2) * 4;
    image.data[p] = 0;
    image.data[p + 1] = 0;
    image.data[p + 2] = 0;
  }
  const result = floodFillPixels(image.data, 5, 5, 0, 0, [230, 57, 70], 20);
  assert.equal(result.filled, true);
  assert.equal(result.count, 10);
  assert.deepEqual(pixel(image, 0, 0), [230, 57, 70, 255]);
  assert.deepEqual(pixel(image, 2, 0), [0, 0, 0, 255]);
  assert.deepEqual(pixel(image, 4, 0), [255, 255, 255, 255]);
  // Same fill colour is a no-op.
  assert.equal(floodFillPixels(image.data, 5, 5, 0, 0, [230, 57, 70], 20).filled, false);
  // Out of bounds and tolerance behaviour.
  assert.equal(floodFillPixels(image.data, 5, 5, -1, 0, [1, 2, 3], 20).filled, false);
  const near = makeImage(3, 1, (x) => (x === 0 ? [250, 250, 250] : [240, 242, 238]));
  const filled = floodFillPixels(near.data, 3, 1, 0, 0, [10, 20, 30], 40);
  assert.equal(filled.count, 3);
});

test('grayscale and Sobel outlines produce clean buffers', () => {
  const image = makeImage(5, 5, (x) => (x === 2 ? [0, 0, 0] : [255, 255, 255]));
  const gray = grayscaleImageData(image);
  assert.equal(gray.width, 5);
  assert.deepEqual([...gray.data.slice(0, 4)], [255, 255, 255, 255]);
  assert.deepEqual([...gray.data.slice(2 * 4, 2 * 4 + 4)], [0, 0, 0, 255]);

  const outline = sobelOutlineImageData(image, { threshold: 0.1, strength: 2.4 });
  assert.equal(outline.width, 5);
  assert.deepEqual(pixel(outline, 0, 0), [255, 255, 255, 255]);
  const edge = pixel(outline, 1, 2);
  assert.ok(edge[0] < 230, `expected dark edge near bar, got ${edge[0]}`);
  assert.equal(edge[3], 255);
  // Does not mutate the source buffer.
  assert.deepEqual(pixel(image, 2, 2), [0, 0, 0, 255]);
  const tiny = makeImage(2, 2, () => [0, 0, 0]);
  const tinyOutline = sobelOutlineImageData(tiny);
  assert.equal(tinyOutline.data.length, 16);
  assert.deepEqual(pixel(tinyOutline, 0, 0), [255, 255, 255, 255]);
});

test('file validation and export names', () => {
  assert.equal(validateImageFile(null).code, 'EMPTY');
  assert.equal(validateImageFile({ type: 'text/plain', size: 10 }).code, 'IMAGE_TYPE');
  assert.equal(validateImageFile({ type: 'image/png', size: MAX_IMAGE_BYTES + 1 }).code, 'IMAGE_SIZE');
  assert.equal(validateImageFile({ type: 'image/png', size: 100 }).ok, true);
  assert.equal(slugify('Caffè & Latte'), 'caffe-latte');
  assert.equal(slugify('!!!'), 'coloring-studio');
  assert.equal(slugify('!!!', ''), '');
  const name = formatExportName('Rainbow Cloud', new Date('2026-12-28T10:20:30Z'));
  assert.equal(name, 'coloring-studio-rainbow-cloud-2026-12-28_10-20-30.png');
  assert.match(formatExportName(''), /^coloring-studio-.*\.png$/);
});

test('template filtering, recents and history stack', () => {
  const templates = {
    cat: { name: 'Cat', category: 'Animals' },
    dog: { name: 'Dog', category: 'Animals' },
    moon: { name: 'Moon', category: 'Space' }
  };
  assert.deepEqual(filterTemplates(templates, { category: 'All' }), ['cat', 'dog', 'moon']);
  assert.deepEqual(filterTemplates(templates, { category: 'Animals' }), ['cat', 'dog']);
  assert.deepEqual(filterTemplates(templates, { category: 'All', query: 'do' }), ['dog']);
  assert.deepEqual(filterTemplates(templates, { category: 'Favorites', favorites: ['moon'] }), ['moon']);
  assert.deepEqual(filterTemplates(templates, { category: 'Recent', recent: ['moon', 'cat'] }), ['moon', 'cat']);
  assert.deepEqual(addRecent(['b', 'a'], 'c', 3), ['c', 'b', 'a']);
  assert.deepEqual(addRecent(['c', 'b', 'a'], 'b', 3), ['b', 'c', 'a']);

  const stack = new HistoryStack(3);
  assert.equal(stack.canUndo, false);
  stack.push('a');
  stack.push('b');
  stack.push('c');
  assert.equal(stack.canUndo, true);
  stack.push('d');
  assert.equal(stack.size, 3);
  assert.equal(stack.current(), 'd');
  assert.equal(stack.undo(), 'c');
  assert.equal(stack.canRedo, true);
  assert.equal(stack.undo(), 'b');
  assert.equal(stack.undo(), null);
  assert.equal(stack.redo(), 'c');
  stack.push('e');
  assert.equal(stack.current(), 'e');
  assert.equal(stack.canRedo, false);
  assert.equal(stack.undo(), 'c');
  stack.reset();
  assert.equal(stack.current(), null);
  assert.equal(stack.size, 0);
});
