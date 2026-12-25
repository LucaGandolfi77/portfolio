#!/usr/bin/env node
/** Draws the app icons (192, 512, maskable) with the game's own renderer.  node scripts/appicon.mjs [page url] */
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const PW = process.env.PW || new URL('../../../tools/quality/package.json', import.meta.url).pathname;
const { chromium } = createRequire(PW)('@playwright/test');
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 640, height: 640 } });
await p.goto(process.argv[2] || 'http://127.0.0.1:4391/projects/pocket-wild/?nosw');
await p.waitForSelector('body.ready', { timeout: 90000 });
const out = await p.evaluate(async () => {
  const v = window.__pw.view; await v.lib.rig('truciolo');
  const draw = (S, inset) => {
    const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), k = S / 512;
    g.fillStyle = '#f6ecd6'; g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(120,150,190,.35)'; g.lineWidth = 3 * k; for (let y = 60; y < 512; y += 58) { g.beginPath(); g.moveTo(0, y * k); g.lineTo(S, y * k); g.stroke(); }
    // the coloured half of the page: a brush stroke behind the creature
    const cols = ['#8fd36a', '#ffd23f', '#ff8f5a', '#6ec8ee'];
    g.lineCap = 'round'; cols.forEach((q, i) => { g.strokeStyle = q; g.lineWidth = 74 * k; g.beginPath(); g.moveTo(-20 * k, (420 + i * 62 - 60) * k); g.bezierCurveTo(140 * k, (330 + i * 62) * k, 330 * k, (450 + i * 58) * k, 540 * k, (330 + i * 62) * k); g.stroke(); });
    const s = S * inset, im = v.icon('truciolo', 512, { yaw: 0.72, creature: 1 });
    g.drawImage(im, (S - s) / 2, (S - s) / 2 - 6 * k, s, s);
    return c.toDataURL('image/png').split(',')[1];
  };
  return { 'icon-192.png': draw(192, 0.94), 'icon-512.png': draw(512, 0.94), 'icon-maskable.png': draw(512, 0.72) };
});
for (const [f, d] of Object.entries(out)) writeFileSync(new URL('../' + f, import.meta.url), Buffer.from(d, 'base64'));
await b.close();
