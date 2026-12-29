import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toGrayscale, otsuThreshold, binarizeImageData, sharpenImageData,
  estimateDeskew, detectDocumentBounds, clampRect,
  searchReplace, transformText, textStatsExtended,
  extractWords, parseTsvWords, findWordAtPoint, wordConfidenceBand,
  exportMarkdown, exportJson, exportWordsCsv, filterHistory, sortHistory,
  preprocessPreset, combineBatchResults
} from '../js/ocr-tools.js';

function makeImage(width, height, painter) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = painter(x, y);
      const p = (y * width + x) * 4;
      data[p] = r; data[p + 1] = g; data[p + 2] = b; data[p + 3] = 255;
    }
  }
  return { width, height, data };
}

test('grayscale, Otsu, binarize and sharpen work on RGBA buffers', () => {
  const white = makeImage(20, 20, () => [255, 255, 255]);
  const mixed = makeImage(20, 20, (x, y) => (x < 10 ? [20, 20, 20] : [235, 235, 235]));
  assert.equal(toGrayscale(white)[0], 255);
  const cut = otsuThreshold(toGrayscale(mixed));
  assert.ok(cut >= 20 && cut < 235, `unexpected threshold ${cut}`);
  const bin = binarizeImageData(mixed);
  assert.deepEqual([...bin.data.slice(0, 4)], [0, 0, 0, 255]);
  assert.deepEqual([...bin.data.slice(19 * 4, 19 * 4 + 4)], [255, 255, 255, 255]);
  const sharp = sharpenImageData(mixed);
  assert.equal(sharp.width, 20);
  assert.equal(sharp.data.length, mixed.data.length);
});

test('estimateDeskew finds the rotation of skewed text rows', () => {
  const angle = 4;
  const a = (angle * Math.PI) / 180;
  const sin = Math.sin(a), cos = Math.cos(a);
  const rows = [30, 44, 58, 72, 86, 100];
  const img = makeImage(260, 140, (x, y) => {
    const yr = x * sin + y * cos;
    for (const row of rows) {
      if (Math.abs(yr - row) < 2.2 && x > 30 && x < 230) return [20, 20, 20];
    }
    return [248, 248, 248];
  });
  const result = estimateDeskew(img, { maxAngle: 8, step: 1 });
  assert.ok(Math.abs(result.angle - angle) <= 1, `expected ~${angle}, got ${result.angle}`);
  assert.ok(result.scores.length >= 10);
});

test('detectDocumentBounds finds the dark content rectangle', () => {
  const img = makeImage(200, 120, (x, y) => {
    if (x > 40 && x < 160 && y > 25 && y < 95) return [18, 22, 30];
    return [250, 250, 250];
  });
  const bounds = detectDocumentBounds(img);
  assert.ok(bounds);
  assert.ok(bounds.x >= 0.12 && bounds.x <= 0.24, `x ${bounds.x}`);
  assert.ok(bounds.y >= 0.10 && bounds.y <= 0.28, `y ${bounds.y}`);
  assert.ok(bounds.x + bounds.w >= 0.76 && bounds.x + bounds.w <= 0.9);
  assert.ok(bounds.h > 0.5);
  assert.equal(detectDocumentBounds(makeImage(50, 50, () => [240, 240, 240])), null);
  const clamped = clampRect({ x: -1, y: 0.9, w: 3, h: 3 });
  assert.deepEqual(clamped, { x: 0, y: 0.9, w: 1, h: 0.1 });
});

test('searchReplace supports plain, case-insensitive and regex modes', () => {
  assert.equal(searchReplace('Ciao mondo', 'mondo', 'lab').text, 'Ciao lab');
  assert.equal(searchReplace('a A', 'a', 'x').count, 2);
  assert.equal(searchReplace('a A', 'a', 'x', { caseSensitive: true }).text, 'x A');
  const regex = searchReplace('abc 123 def 456', '(\\d+)', '[${1}]', { regex: true });
  assert.equal(regex.count, 2);
  assert.equal(regex.text, 'abc [123] def [456]');
  assert.equal(searchReplace('abc', '(', '', { regex: true }).error, 'regex');
});

test('transformText formats and joins lines', () => {
  assert.equal(transformText('ciao mondo', 'title'), 'Ciao Mondo');
  assert.equal(transformText('Ciao', 'upper'), 'CIAO');
  assert.equal(transformText('CIAO', 'lower'), 'ciao');
  assert.equal(transformText('riga uno\nriga due\n\nnuovo paragrafo', 'join-lines'), 'riga uno riga due\n\nnuovo paragrafo');
  assert.equal(transformText('paro-\nla', 'dehyphenate'), 'parola');
  assert.equal(transformText('a   b  \n c', 'collapse-spaces'), 'a b\n c');
});

test('textStatsExtended returns sentences, paragraphs and top words', () => {
  const stats = textStatsExtended('Ciao mondo. Ciao lab! Secondo paragrafo qui.\n\nAltra riga.');
  assert.equal(stats.sentences, 4);
  assert.equal(stats.paragraphs, 2);
  assert.ok(stats.words >= 8);
  assert.equal(stats.topWords[0].word, 'ciao');
  assert.equal(stats.avgWordsPerSentence > 0, true);
});

test('extractWords reads blocks, words and TSV', () => {
  const fromWords = extractWords({ words: [{ text: 'Ciao', confidence: 91.4, bbox: { x0: 1, y0: 2, x1: 30, y1: 18 } }] });
  assert.equal(fromWords.length, 1);
  assert.equal(fromWords[0].confidence, 91);
  const fromBlocks = extractWords({
    blocks: [{ paragraphs: [{ lines: [{ words: [
      { text: 'uno', confidence: 88, bbox: { x0: 0, y0: 0, x1: 10, y1: 10 } },
      { text: 'due', confidence: 40, bbox: { x0: 12, y0: 0, x1: 22, y1: 10 } }
    ] }] }] }]
  });
  assert.deepEqual(fromBlocks.map((w) => w.text), ['uno', 'due']);
  const tsv = 'level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext\n5\t1\t1\t1\t1\t1\t10\t20\t30\t12\t92.5\tCiao\n5\t1\t1\t1\t1\t2\t45\t20\t20\t12\t-1\t\n';
  const fromTsv = parseTsvWords(tsv);
  assert.equal(fromTsv.length, 1);
  assert.deepEqual(fromTsv[0].bbox, { x0: 10, y0: 20, x1: 40, y1: 32 });
  assert.equal(findWordAtPoint(fromBlocks, 5, 5), 0);
  assert.equal(findWordAtPoint(fromBlocks, 100, 5), -1);
  assert.equal(wordConfidenceBand(90), 'high');
  assert.equal(wordConfidenceBand(60), 'medium');
  assert.equal(wordConfidenceBand(10), 'low');
});

test('exports produce Markdown, JSON and CSV', () => {
  const result = { text: 'Ciao mondo', language: 'ita', confidence: 88.6, duration: 12, words: [{ text: 'Ciao, "tu"', confidence: 90, bbox: { x0: 1, y0: 2, x1: 11, y1: 7 } }] };
  assert.match(exportMarkdown(result), /^# Text Lab OCR/);
  assert.match(exportMarkdown(result), /Ciao mondo/);
  const parsed = JSON.parse(exportJson(result));
  assert.equal(parsed.text, 'Ciao mondo');
  assert.equal(parsed.confidence, 89);
  assert.equal(parsed.words.length, 1);
  const csv = exportWordsCsv(result.words);
  assert.match(csv, /^text,confidence,left,top,width,height/);
  assert.match(csv, /"Ciao, ""tu""",90,1,2,10,5/);
});

test('history filtering, sorting, presets and batch combine', () => {
  const items = [
    { id: 'a', text: 'Alfa', language: 'ita', createdAt: 1, pinned: false },
    { id: 'b', text: 'Beta', language: 'eng', createdAt: 2, pinned: true },
    { id: 'c', text: 'Alfa bis', language: 'eng', createdAt: 3, pinned: false }
  ];
  assert.equal(filterHistory(items, 'alfa').length, 2);
  assert.equal(filterHistory(items, '', true).length, 1);
  assert.equal(filterHistory(items, 'eng').length, 2);
  assert.deepEqual(sortHistory(items).map((i) => i.id), ['b', 'c', 'a']);
  assert.deepEqual(preprocessPreset('document'), { grayscale: true, contrast: true, binarize: true, sharpen: false, invert: false });
  assert.equal(preprocessPreset('photo').sharpen, true);
  assert.equal(combineBatchResults([{ name: 'A', text: 'uno', confidence: 90 }, { name: 'B', text: 'due', confidence: 80 }]), '=== A (90%) ===\nuno\n\n=== B (80%) ===\ndue');
  assert.equal(combineBatchResults([{ name: 'A', text: 'solo', confidence: 90 }]), 'solo');
});
