import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeArtworkRecord } from '../js/autosave.js';

test('autosave: normalizza record validi, scarta dati corrotti', () => {
  const ok = normalizeArtworkRecord({
    dataUrl: 'data:image/png;base64,AAAA',
    isPhoto: true,
    template: 123,
    photoName: 'foto.png',
    photoMode: 'edges',
    photoBlob: new Blob(['x'], { type: 'image/png' }),
    updated: '42'
  });
  assert.ok(ok);
  assert.equal(ok.dataUrl, 'data:image/png;base64,AAAA');
  assert.equal(ok.isPhoto, true);
  assert.equal(ok.template, 'smiley');
  assert.equal(ok.photoName, 'foto.png');
  assert.equal(ok.photoMode, 'edges');
  assert.equal(ok.updated, 42);
  assert.ok(ok.photoBlob instanceof Blob);

  assert.equal(normalizeArtworkRecord(null), null);
  assert.equal(normalizeArtworkRecord({ dataUrl: 'https://evil.test/x.png' }), null);
  assert.equal(normalizeArtworkRecord({ dataUrl: 'data:text/html,hi' }), null);
  const fallback = normalizeArtworkRecord({ dataUrl: 'data:image/png;base64,AAAA', photoMode: 'bogus' });
  assert.equal(fallback.photoMode, 'original');
  assert.equal(fallback.photoBlob, null);
});
