/** node scripts/thumbs.mjs: draws icons/things.webp from the models. */
import fs from 'node:fs'; import { serve, launch } from '../test/serve.mjs';
const s = await serve(), b = await launch('chromium'), p = await b.newPage(); p.on('pageerror', (e) => console.log(e.message)); await p.goto(`http://127.0.0.1:${s.address().port}/games/candide/scripts/thumbs.html`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 40000 });
const u = await p.evaluate(() => window.png); fs.writeFileSync(new URL('../icons/things.webp', import.meta.url), Buffer.from(u.split(',')[1], 'base64')); await p.setViewportSize({ width: 1040, height: 790 }); await p.screenshot({ path: 'tmp/things.png' }); await b.close(); s.close();
