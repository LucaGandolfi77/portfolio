#!/usr/bin/env node
// Renders the PNG icons and og-cover.png from the 3D models (scripts/art.html) in headless Chrome.
//   python -m http.server 8099      (from the repository root, in another terminal)
//   npm run art
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, sleep } from '../tools/cdp.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const url = `${process.argv[2] || 'http://localhost:8099/games/king-shot-pwa/'}scripts/art.html`;
const jobs = [
  ['icons/icon-192.png', 'icon', 192, 192],
  ['icons/icon-512.png', 'icon', 512, 512],
  ['icons/icon-maskable-512.png', 'maskable', 512, 512],
  ['icons/apple-touch-icon.png', 'icon', 180, 180],
  ['og-cover.png', 'cover', 1200, 630]
];

const browser = await launch();
if (!browser) throw new Error('No Chromium found: set CHROMIUM_PATH.');
const { cdp, sessionId } = browser;
await cdp.send('Page.enable', {}, sessionId);
for (const [file, kind, width, height] of jobs) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, sessionId);
  await cdp.send('Page.navigate', { url: `${url}?kind=${kind}` }, sessionId);
  let done = false;
  for (let i = 0; i < 200 && !done; i += 1) {
    await sleep(100);
    done = (await cdp.send('Runtime.evaluate', { expression: `location.search === '?kind=${kind}' && innerWidth === ${width} && document.body?.dataset.done === '1'`, returnByValue: true }, sessionId)).result?.value;
  }
  if (!done) throw new Error(`${file}: the scene did not finish`);
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' }, sessionId);
  const bytes = Buffer.from(data, 'base64');
  writeFileSync(join(root, file), bytes);
  console.log(`${file}  ${width}x${height}  ${Math.round(bytes.length / 1024)} KB`);
}
browser.close();
process.exit(0);
